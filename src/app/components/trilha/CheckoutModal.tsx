"use client";

import React, { useState, useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  CreditCard,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Check,
  Clock,
  Sparkles,
  ArrowRight,
  UserCheck,
  Receipt,
  Percent,
  Loader2,
  Lock,
} from "lucide-react";
import {
  calcularSplit,
  gerarChavePixCopiaECola,
  processarCompraTrilha,
  TransacaoPagamento,
} from "@/app/services/pagamentoService";
import { copyToClipboard } from "@/app/services/trilhaAcessoService";
import { getQrImageUrl } from "@/app/utils/qrCode";

export interface CheckoutModalProps {
  visible: boolean;
  onClose: () => void;
  trilha: {
    _id: string;
    titulo: string;
    materia?: string;
    preco?: number | string;
    criadoPor?: string | { _id?: string; id?: string; nome?: string };
    usuario?: { _id?: string; nome?: string };
  };
  comprador?: {
    id?: string;
    nome?: string;
    email?: string;
  } | null;
  onSuccess: (transacao: TransacaoPagamento) => void;
  initialMetodo?: "PIX" | "CARTAO";
}

export default function CheckoutModal({
  visible,
  onClose,
  trilha,
  comprador,
  onSuccess,
  initialMetodo = "PIX",
}: CheckoutModalProps) {
  const [metodo, setMetodo] = useState<"PIX" | "CARTAO">(initialMetodo);
  const [parcelas, setParcelas] = useState(1);
  const [loading, setLoading] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);
  const [pixTimer, setPixTimer] = useState(900);
  const [successTx, setSuccessTx] = useState<TransacaoPagamento | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [numeroCartao, setNumeroCartao] = useState("");
  const [nomeTitular, setNomeTitular] = useState("");
  const [validade, setValidade] = useState("");
  const [cvv, setCvv] = useState("");

  useEffect(() => {
    if (visible) {
      setMetodo(initialMetodo || "PIX");
      setErrorMessage(null);
      setSuccessTx(null);
      setPixTimer(900);
    }
  }, [visible, initialMetodo]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, loading, onClose]);

  const precoNumerico = Number(trilha?.preco) || 29.9;
  const split = useMemo(() => calcularSplit(precoNumerico), [precoNumerico]);

  const pixPayload = useMemo(() => {
    if (!trilha?._id) return "";
    return gerarChavePixCopiaECola(trilha._id, split.valorTotal, trilha.titulo);
  }, [trilha?._id, trilha?.titulo, split.valorTotal]);

  const pixQrImageUrl = useMemo(
    () => (pixPayload ? getQrImageUrl(pixPayload, 240) : ""),
    [pixPayload]
  );

  useEffect(() => {
    if (!visible || metodo !== "PIX" || successTx) return;
    const interval = setInterval(() => {
      setPixTimer((prev) => (prev > 0 ? prev - 1 : 900));
    }, 1000);
    return () => clearInterval(interval);
  }, [visible, metodo, successTx]);

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  const formatCardNumber = (text: string) => {
    const clean = text.replace(/\D/g, "").slice(0, 16);
    const parts = clean.match(/.{1,4}/g);
    return parts ? parts.join(" ") : clean;
  };

  const formatValidade = (text: string) => {
    const clean = text.replace(/\D/g, "").slice(0, 4);
    if (clean.length >= 3) return `${clean.slice(0, 2)}/${clean.slice(2, 4)}`;
    return clean;
  };

  const handleCopyPix = async () => {
    await copyToClipboard(pixPayload);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 2500);
  };

  const handleFinalizarCompra = async () => {
    setErrorMessage(null);

    if (metodo === "CARTAO") {
      const cleanNum = numeroCartao.replace(/\s/g, "");
      if (cleanNum.length < 16) {
        setErrorMessage(
          "Digite um número de cartão de crédito válido (16 dígitos)."
        );
        return;
      }
      if (!nomeTitular.trim()) {
        setErrorMessage("Digite o nome do titular como impresso no cartão.");
        return;
      }
      if (validade.length < 5) {
        setErrorMessage("Digite a data de validade no formato MM/AA.");
        return;
      }
      if (cvv.length < 3) {
        setErrorMessage("Digite o código CVV de segurança.");
        return;
      }
    }

    setLoading(true);
    setTimeout(async () => {
      try {
        const res = await processarCompraTrilha({
          trilha,
          comprador: {
            id: comprador?.id || "estudante_web",
            nome: comprador?.nome || "Estudante EstudeMy",
            email: comprador?.email,
          },
          metodo,
          parcelas,
          dadosCartao:
            metodo === "CARTAO"
              ? {
                  numero: numeroCartao,
                  titular: nomeTitular,
                  validade,
                  cvv,
                }
              : undefined,
        });

        if (res.success && res.transacao) {
          setSuccessTx(res.transacao);
        } else {
          setErrorMessage(res.error || "Erro ao processar transação.");
        }
      } catch {
        setErrorMessage("Falha ao comunicar com o servidor de pagamento.");
      } finally {
        setLoading(false);
      }
    }, 1200);
  };

  const handleConcluirAcesso = () => {
    if (successTx) onSuccess(successTx);
    onClose();
  };

  const autorNome =
    typeof trilha?.criadoPor === "object"
      ? trilha.criadoPor?.nome || "Professor EstudeMy"
      : trilha?.usuario?.nome || "Professor EstudeMy";

  return (
    <AnimatePresence>
      {visible && (
        <div
          className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Checkout Seguro EstudeMy"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !loading && onClose()}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 24 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 24 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="relative z-10 w-full max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border-2 border-b-0 sm:border-b-2 border-[var(--border-color)] shadow-2xl overflow-hidden"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-color)",
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-600/15 border border-indigo-500/30 flex items-center justify-center">
                  <Receipt className="w-5 h-5 text-indigo-500" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[var(--text-primary)] leading-tight">
                    Checkout Seguro
                  </h2>
                  <p className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                    <Lock className="w-3 h-3 text-emerald-500" />
                    Ambiente protegido EstudeMy Pay
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !loading && onClose()}
                className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-input)] transition cursor-pointer"
                aria-label="Fechar checkout"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scroll Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {successTx ? (
                /* TELA DE SUCESSO / COMPROVANTE */
                <div className="text-center py-2 space-y-4">
                  <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                    <CheckCircle2 className="w-10 h-10 text-white" />
                  </div>

                  <div>
                    <h3 className="text-2xl font-black text-[var(--text-primary)]">
                      Pagamento Confirmado!
                    </h3>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                      Sua trilha foi adquirida e liberada imediatamente para estudo.
                    </p>
                  </div>

                  {/* Card de Comprovante */}
                  <div
                    className="rounded-2xl p-4 border border-[var(--border-color)] text-left space-y-2.5"
                    style={{ backgroundColor: "var(--bg-input)" }}
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)] border-b border-[var(--border-color)] pb-2">
                      Comprovante de Compra
                    </p>

                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-[var(--text-secondary)]">Trilha:</span>
                      <span className="font-bold text-[var(--text-primary)] text-right truncate">
                        {successTx.trilhaTitulo}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-[var(--text-secondary)]">Valor Total:</span>
                      <span className="font-black text-emerald-500">
                        R$ {successTx.valorTotal.toFixed(2).replace(".", ",")}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-[var(--text-secondary)]">Método:</span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {successTx.metodo === "PIX"
                          ? "PIX Instantâneo"
                          : `Cartão (${successTx.parcelas}x sem juros)`}
                      </span>
                    </div>

                    <div className="flex justify-between gap-3 text-xs">
                      <span className="text-[var(--text-secondary)]">Transação:</span>
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {successTx.id}
                      </span>
                    </div>

                    <div className="pt-2.5 mt-1 border-t border-[var(--border-color)] space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <UserCheck className="w-3.5 h-3.5" />
                          Professor Autor (85%):
                        </span>
                        <span className="font-bold text-[var(--text-primary)]">
                          R$ {successTx.valorProfessor.toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs">
                        <span className="flex items-center gap-1.5 text-indigo-500 font-semibold">
                          <Percent className="w-3.5 h-3.5" />
                          EstudeMy Taxa (15%):
                        </span>
                        <span className="font-bold text-[var(--text-primary)]">
                          R$ {successTx.valorEstudeMy.toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleConcluirAcesso}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Acessar Trilha Agora</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                /* FLUXO DE CHECKOUT */
                <>
                  {/* Resumo da Trilha */}
                  <div
                    className="flex items-center justify-between gap-3 p-4 rounded-xl border border-[var(--border-color)]"
                    style={{ backgroundColor: "var(--bg-input)" }}
                  >
                    <div className="min-w-0">
                      {trilha.materia && (
                        <p className="text-[10px] font-black uppercase tracking-wider text-indigo-500">
                          {trilha.materia}
                        </p>
                      )}
                      <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)] line-clamp-2">
                        {trilha.titulo}
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Criado por: <span className="font-semibold">{autorNome}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right px-3.5 py-2 rounded-xl bg-emerald-600 text-white shadow">
                      <p className="text-[9px] font-black uppercase tracking-wider opacity-90">
                        Total
                      </p>
                      <p className="text-base font-black whitespace-nowrap">
                        R$ {split.valorTotal.toFixed(2).replace(".", ",")}
                      </p>
                    </div>
                  </div>

                  {/* Transparência de Valores: 85% Professor / 15% EstudeMy */}
                  <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Divisão Transparente de Valores</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold text-center">
                        85% (R$ {split.valorProfessor.toFixed(2).replace(".", ",")}) ao Professor
                      </div>
                      <div className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold text-center">
                        15% (R$ {split.valorEstudeMy.toFixed(2).replace(".", ",")}) EstudeMy
                      </div>
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300/90">
                      A maior parte da sua compra vai diretamente para remunerar o professor criador desta trilha.
                    </p>
                  </div>

                  {errorMessage && (
                    <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-500 text-xs font-bold text-center">
                      {errorMessage}
                    </div>
                  )}

                  {/* Seletor de Método */}
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                      Forma de Pagamento
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setMetodo("PIX")}
                        className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-extrabold text-xs sm:text-sm border-2 transition cursor-pointer ${
                          metodo === "PIX"
                            ? "bg-teal-600 border-teal-500 text-white shadow-md"
                            : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-teal-500/50"
                        }`}
                      >
                        <QrCode className="w-4 h-4" />
                        <span>PIX Instantâneo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMetodo("CARTAO")}
                        className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl font-extrabold text-xs sm:text-sm border-2 transition cursor-pointer ${
                          metodo === "CARTAO"
                            ? "bg-indigo-600 border-indigo-500 text-white shadow-md"
                            : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-indigo-500/50"
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Cartão de Crédito</span>
                      </button>
                    </div>
                  </div>

                  {/* Conteúdo PIX vs Cartão */}
                  {metodo === "PIX" ? (
                    <div
                      className="rounded-2xl p-4 border border-[var(--border-color)] flex flex-col items-center text-center space-y-3"
                      style={{ backgroundColor: "var(--bg-input)" }}
                    >
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-bold">
                        <Clock className="w-3.5 h-3.5" />
                        <span>
                          Código válido por: <strong>{formatTimer(pixTimer)}</strong>
                        </span>
                      </div>

                      <div className="w-48 h-48 rounded-2xl bg-white p-2.5 border-2 border-slate-900 shadow-md flex items-center justify-center">
                        {pixQrImageUrl && (
                          <img
                            src={pixQrImageUrl}
                            alt="QR Code PIX"
                            className="w-full h-full object-contain"
                          />
                        )}
                      </div>

                      <p className="text-xs text-[var(--text-secondary)] max-w-xs leading-relaxed">
                        Abra o app do seu banco, escolha <strong>PIX Copia e Cola</strong> ou aponte a câmera para o QR Code acima:
                      </p>

                      <button
                        type="button"
                        onClick={handleCopyPix}
                        className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-extrabold text-white transition cursor-pointer ${
                          pixCopied
                            ? "bg-emerald-600"
                            : "bg-slate-800 hover:bg-slate-700"
                        }`}
                      >
                        {pixCopied ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Chave PIX Copiada com Sucesso!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            <span>Copiar Chave PIX (Copia e Cola)</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleFinalizarCompra}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 disabled:opacity-60 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Confirmando pagamento...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Já Realizei o Pagamento PIX</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {/* Visualizador Virtual de Cartão */}
                      <div className="rounded-2xl p-5 bg-gradient-to-br from-indigo-600 via-violet-600 to-slate-900 text-white shadow-xl space-y-5">
                        <div className="flex items-center justify-between">
                          <CreditCard className="w-7 h-7 opacity-90" />
                          <span className="text-xs font-black tracking-[0.2em] opacity-90">
                            ESTUDEMY PAY
                          </span>
                        </div>
                        <p className="text-lg sm:text-xl font-mono font-bold tracking-[0.18em]">
                          {numeroCartao || "•••• •••• •••• ••••"}
                        </p>
                        <div className="flex items-end justify-between gap-4 text-xs">
                          <div className="min-w-0">
                            <p className="text-[9px] uppercase tracking-wider opacity-70">
                              Titular
                            </p>
                            <p className="font-bold truncate">
                              {nomeTitular.toUpperCase() || "NOME COMPLETO"}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-[9px] uppercase tracking-wider opacity-70">
                              Validade
                            </p>
                            <p className="font-bold font-mono">
                              {validade || "MM/AA"}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Inputs do Cartão */}
                      <div>
                        <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">
                          Número do Cartão
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="0000 0000 0000 0000"
                          value={numeroCartao}
                          onChange={(e) =>
                            setNumeroCartao(formatCardNumber(e.target.value))
                          }
                          maxLength={19}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">
                          Nome no Cartão
                        </label>
                        <input
                          type="text"
                          placeholder="Como impresso no cartão"
                          value={nomeTitular}
                          onChange={(e) => setNomeTitular(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">
                            Validade
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="MM/AA"
                            value={validade}
                            onChange={(e) =>
                              setValidade(formatValidade(e.target.value))
                            }
                            maxLength={5}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-[var(--text-primary)] mb-1">
                            CVV
                          </label>
                          <input
                            type="password"
                            inputMode="numeric"
                            placeholder="123"
                            value={cvv}
                            onChange={(e) =>
                              setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))
                            }
                            maxLength={4}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                          />
                        </div>
                      </div>

                      {/* Parcelas */}
                      <div>
                        <p className="text-xs font-bold text-[var(--text-primary)] mb-1.5">
                          Opções de Parcelamento
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          {[1, 2, 3].map((p) => {
                            const v = (split.valorTotal / p)
                              .toFixed(2)
                              .replace(".", ",");
                            const active = parcelas === p;
                            return (
                              <button
                                key={p}
                                type="button"
                                onClick={() => setParcelas(p)}
                                className={`py-2 px-2 rounded-xl border-2 text-center transition cursor-pointer ${
                                  active
                                    ? "bg-indigo-600 border-indigo-500 text-white shadow"
                                    : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-indigo-400"
                                }`}
                              >
                                <p className="text-xs font-extrabold">
                                  {p}x R$ {v}
                                </p>
                                <p
                                  className={`text-[10px] ${
                                    active
                                      ? "text-indigo-100"
                                      : "text-[var(--text-secondary)]"
                                  }`}
                                >
                                  sem juros
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleFinalizarCompra}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
                      >
                        {loading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Processando pagamento...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4" />
                            <span>
                              Pagar R$ {split.valorTotal.toFixed(2).replace(".", ",")}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
