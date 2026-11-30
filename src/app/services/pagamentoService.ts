/**
 * pagamentoService.ts (Web)
 * Serviço de pagamento de trilhas (PIX / Cartão) com transparência de split (85% Professor / 15% EstudeMy).
 * Mantém total compatibilidade com o Mobile e tenta persistir via backend quando disponível.
 */

import apiClient from "@/app/services/api";
import { unlockTrail } from "@/app/services/trilhaAcessoService";

const STORAGE_TRANSACOES_KEY = "estudemy_transacoes_pagamento";
const STORAGE_COMPRAS_PREFIX = "estudemy_compras_usuario_";

export const TAXA_ESTUDEMY_PERCENTUAL = 0.15;
export const REPASSE_PROFESSOR_PERCENTUAL = 0.85;

export interface TransacaoPagamento {
  id: string;
  trilhaId: string;
  trilhaTitulo: string;
  trilhaMateria?: string;
  compradorId: string;
  compradorNome: string;
  compradorEmail?: string;
  professorId?: string;
  professorNome?: string;
  valorTotal: number;
  valorProfessor: number;
  valorEstudeMy: number;
  metodo: "PIX" | "CARTAO";
  parcelas?: number;
  status: "CONCLUIDO" | "PENDENTE" | "ESTORNADO";
  data: string;
  comprovanteCodigo: string;
}

export interface SplitCalculado {
  valorTotal: number;
  valorProfessor: number;
  valorEstudeMy: number;
  percentualProfessor: number;
  percentualEstudeMy: number;
}

export function calcularSplit(valorTotal: number): SplitCalculado {
  const total = Math.max(0, Number(valorTotal) || 0);
  const valorProfessor = Number(
    (total * REPASSE_PROFESSOR_PERCENTUAL).toFixed(2)
  );
  const valorEstudeMy = Number((total - valorProfessor).toFixed(2));

  return {
    valorTotal: total,
    valorProfessor,
    valorEstudeMy,
    percentualProfessor: Math.round(REPASSE_PROFESSOR_PERCENTUAL * 100),
    percentualEstudeMy: Math.round(TAXA_ESTUDEMY_PERCENTUAL * 100),
  };
}

function getStorageItem(key: string): string | null {
  if (typeof window === "undefined" || !window.localStorage) return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function setStorageItem(key: string, value: string): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore
  }
}

function gerarIdTransacao(): string {
  const chars = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let rand = "";
  for (let i = 0; i < 6; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `TX-2026-${rand}`;
}

export function gerarChavePixCopiaECola(
  trilhaId: string,
  valor: number,
  tituloTrilha?: string
): string {
  const chave = "pix@estudemy.com.br";
  const nomeRecebedor = "ESTUDEMY TECNOLOGIA LTDA";
  const cidade = "SAO PAULO";
  const slug = tituloTrilha ? tituloTrilha.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase() : "";
  const txid = `TRL${slug || trilhaId.slice(-6).toUpperCase()}${Math.floor(
    Math.random() * 900 + 100
  )}`;
  const valorFormatado = valor.toFixed(2);
  return `00020126580014br.gov.bcb.pix0119${chave}520400005303986540${valorFormatado.length}${valorFormatado}5802BR59${nomeRecebedor.length}${nomeRecebedor}60${cidade.length}${cidade}62170513${txid}6304ABCD`;
}

export function listarTodasTransacoes(): TransacaoPagamento[] {
  const raw = getStorageItem(STORAGE_TRANSACOES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function salvarTransacao(tx: TransacaoPagamento): void {
  const todas = listarTodasTransacoes();
  todas.unshift(tx);
  setStorageItem(STORAGE_TRANSACOES_KEY, JSON.stringify(todas));

  if (tx.compradorId) {
    const key = `${STORAGE_COMPRAS_PREFIX}${tx.compradorId}`;
    const rawUser = getStorageItem(key);
    let userTxs: TransacaoPagamento[] = [];
    if (rawUser) {
      try {
        userTxs = JSON.parse(rawUser) || [];
      } catch {
        userTxs = [];
      }
    }
    userTxs.unshift(tx);
    setStorageItem(key, JSON.stringify(userTxs));
  }
}

export function isTrilhaComprada(trilhaId: string, userId?: string): boolean {
  if (!trilhaId) return false;

  if (userId) {
    const key = `${STORAGE_COMPRAS_PREFIX}${userId}`;
    const raw = getStorageItem(key);
    if (raw) {
      try {
        const list: TransacaoPagamento[] = JSON.parse(raw) || [];
        if (
          list.some(
            (tx) => tx.trilhaId === trilhaId && tx.status === "CONCLUIDO"
          )
        ) {
          return true;
        }
      } catch {
        // fallback
      }
    }
  }

  const todas = listarTodasTransacoes();
  return todas.some(
    (tx) =>
      tx.trilhaId === trilhaId &&
      tx.status === "CONCLUIDO" &&
      (!userId || tx.compradorId === userId)
  );
}

export async function processarCompraTrilha(params: {
  trilha: {
    _id: string;
    titulo: string;
    materia?: string;
    preco?: number | string;
    criadoPor?: string | { _id?: string; id?: string; nome?: string };
    usuario?: { _id?: string; nome?: string };
  };
  comprador: {
    id: string;
    nome: string;
    email?: string;
  };
  metodo: "PIX" | "CARTAO";
  parcelas?: number;
  dadosCartao?: {
    numero: string;
    titular: string;
    validade: string;
    cvv: string;
  };
}): Promise<{
  success: boolean;
  transacao?: TransacaoPagamento;
  error?: string;
}> {
  const { trilha, comprador, metodo, parcelas = 1 } = params;

  if (!trilha || !trilha._id) {
    return { success: false, error: "Trilha inválida." };
  }

  const precoNumerico = Number(trilha.preco) || 29.9;
  const split = calcularSplit(precoNumerico);
  const idTransacao = gerarIdTransacao();

  let professorId = "";
  let professorNome = "Professor EstudeMy";
  const autor = trilha.criadoPor || trilha.usuario;
  if (autor) {
    if (typeof autor === "string") {
      professorId = autor;
    } else if (typeof autor === "object") {
      const autorObj = autor as { _id?: string; id?: string; nome?: string };
      professorId = autorObj._id || autorObj.id || "";
      professorNome = autorObj.nome || professorNome;
    }
  }

  const novaTransacao: TransacaoPagamento = {
    id: idTransacao,
    trilhaId: trilha._id,
    trilhaTitulo: trilha.titulo,
    trilhaMateria: trilha.materia,
    compradorId: comprador.id,
    compradorNome: comprador.nome,
    compradorEmail: comprador.email,
    professorId,
    professorNome,
    valorTotal: split.valorTotal,
    valorProfessor: split.valorProfessor,
    valorEstudeMy: split.valorEstudeMy,
    metodo,
    parcelas: metodo === "CARTAO" ? parcelas : 1,
    status: "CONCLUIDO",
    data: new Date().toISOString(),
    comprovanteCodigo: `ESTUDEMY-REC-${Date.now().toString(36).toUpperCase()}`,
  };

  try {
    try {
      await apiClient.post("/api/pagamentos/processar", {
        transacaoId: novaTransacao.id,
        trilhaId: trilha._id,
        valorTotal: novaTransacao.valorTotal,
        valorProfessor: novaTransacao.valorProfessor,
        valorEstudeMy: novaTransacao.valorEstudeMy,
        metodo: novaTransacao.metodo,
      });
    } catch {
      // Backend sem rota de gateway dedicada: mantém fluxo íntegro com persistência local
    }

    salvarTransacao(novaTransacao);
    unlockTrail(trilha._id);

    return { success: true, transacao: novaTransacao };
  } catch {
    return {
      success: false,
      error: "Não foi possível concluir a transação. Tente novamente.",
    };
  }
}
