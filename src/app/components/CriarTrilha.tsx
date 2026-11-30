"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Lock,
  Globe,
  Gift,
  DollarSign,
  Key,
  Copy,
  Check,
  RefreshCw,
  QrCode,
  Sparkles,
  PlusCircle,
  BookOpen,
  Calendar,
  CalendarCheck,
  Edit3,
  Layers,
  Trash2,
  ArrowLeft,
  Search,
  Users,
  X,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import GerarTrilhaIaDialog, {
  type TrilhaSugestaoRespostaUi,
} from "@/app/components/GerarTrilhaIaDialog";
import QRCodeModal from "@/app/components/trilha/QRCodeModal";
import { useLanguage } from "@/app/contexts/LanguageContext";
import {
  copyToClipboard,
  generateAccessCode,
  getDeterministicTrailCode,
  getOrGenerateTrailAccessCode,
  isTrilhaPaga,
  isTrilhaPrivada,
  removeTrailAccessCode,
  saveTrailAccessCode,
} from "@/app/services/trilhaAcessoService";
import { calcularSplit } from "@/app/services/pagamentoService";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const fases = [
  { id: 1, nome: "Vila", img: "/img/fases/vila.jpg", subtitle: "Aldeia & Biblioteca" },
  { id: 2, nome: "Montanha", img: "/img/fases/montanha.jpg", subtitle: "Pico da Lógica" },
  { id: 3, nome: "Deserto", img: "/img/fases/deserto.jpg", subtitle: "Dunas & Ruínas" },
  { id: 4, nome: "Castelo", img: "/img/fases/castelo.jpg", subtitle: "Fortaleza Sombria" },
];

const MATERIAS_FALLBACK = [
  "Matemática",
  "Português",
  "Ciências",
  "História",
  "Geografia",
  "Banco de Dados",
  "Programação",
  "Inglês",
  "Física",
  "Química",
  "Biologia",
];

const idiomas = ["Português", "Inglês", "Espanhol"];

interface Trilha {
  idioma: string | number | readonly string[] | undefined;
  id?: string | number;
  _id?: string;
  titulo: string;
  descricao: string;
  dataCriacao: string;
  dataTermino: string;
  materia: string;
  dificuldade: string;
  disponibilidade: string;
  pagamento: string;
  preco?: number | string;
  codigoAcesso?: string;
  faseSelecionada: number | null;
  imagem?: string;
  usuario?: {
    _id: string;
    nome: string;
    username: string;
    email: string;
    tipoUsuario: string;
  };
}

interface UsuarioComTrilhas {
  _id: string;
  nome: string;
  username: string;
  email: string;
  tipoUsuario: string;
  trilhas: Trilha[];
}

export default function GerenciarTrilha() {
  const { t, language } = useLanguage();
  const router = useRouter();

  const todayStr = useMemo(() => new Date().toISOString().split("T")[0], []);

  const getIdiomaTranslated = (idioma: string) => {
    if (idioma === "Português") return t("manageTrails.portuguese") || "Português";
    if (idioma === "Inglês") return t("manageTrails.english") || "Inglês";
    if (idioma === "Espanhol") return t("manageTrails.spanish") || "Espanhol";
    return idioma;
  };

  const getDificuldadeTranslated = (dificuldade: string) => {
    const dLower = dificuldade?.toLowerCase();
    if (dLower === "facil" || dLower === "fácil") return t("common.easy") || "Fácil";
    if (dLower === "medio" || dLower === "médio") return t("common.medium") || "Médio";
    if (dLower === "dificil" || dLower === "difícil") return t("common.hard") || "Difícil";
    return dificuldade;
  };

  const getMateriaTranslated = (materia: string) => {
    if (!materia) return "";
    const mapping: Record<string, string> = {
      matemática: "math",
      português: "portuguese",
      história: "history",
      geografia: "geography",
      ciências: "science",
      biologia: "biology",
      física: "physics",
      química: "chemistry",
      inglês: "english",
      espanhol: "spanish",
      artes: "arts",
      "educação física": "physicalEducation",
      filosofia: "philosophy",
      sociologia: "sociology",
      literatura: "literature",
    };
    const key = mapping[materia.toLowerCase()];
    if (key) {
      const translated = t(`subjects.${key}`);
      if (translated && translated !== `subjects.${key}`) return translated;
    }
    return materia;
  };

  // Estados principais
  const [materias, setMaterias] = useState<string[]>(MATERIAS_FALLBACK);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [trilhas, setTrilhas] = useState<Trilha[]>([]);
  const [trilha, setTrilha] = useState<Trilha>({
    titulo: "",
    descricao: "",
    dataCriacao: todayStr,
    dataTermino: "",
    materia: MATERIAS_FALLBACK[0],
    idioma: "Português",
    dificuldade: "Facil",
    disponibilidade: "Aberto",
    pagamento: "Gratuita",
    preco: "29.90",
    codigoAcesso: "",
    faseSelecionada: 2,
    imagem: "/img/fases/montanha.jpg",
  });
  const [modoEdicao, setModoEdicao] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [sugestaoPendente, setSugestaoPendente] =
    useState<TrilhaSugestaoRespostaUi | null>(null);

  // Estados de código privado / QR / sucesso pós-criação
  const [codeCopied, setCodeCopied] = useState(false);
  const [qrModalInfo, setQrModalInfo] = useState<{
    id: string;
    titulo: string;
    codigo: string;
  } | null>(null);
  const [createdPrivateTrail, setCreatedPrivateTrail] = useState<{
    id: string;
    titulo: string;
    codigo: string;
  } | null>(null);

  // Estados para administrador
  const [tipoUsuario, setTipoUsuario] = useState<string | null>(null);
  const [usuariosComTrilhas, setUsuariosComTrilhas] = useState<
    UsuarioComTrilhas[]
  >([]);
  const [usuarioSelecionado, setUsuarioSelecionado] = useState<string | null>(
    null
  );
  const [filtroBusca, setFiltroBusca] = useState<string>("");
  const [filtroMateria, setFiltroMateria] = useState<string>("");
  const [filtroDificuldade, setFiltroDificuldade] = useState<string>("");
  const [gerarIaAberto, setGerarIaAberto] = useState(false);

  const precoNumericoPreview = useMemo(() => {
    const raw = String(trilha.preco ?? "29.90").replace(",", ".");
    const parsed = parseFloat(raw);
    return isNaN(parsed) || parsed < 0 ? 0 : parsed;
  }, [trilha.preco]);

  const splitPreview = useMemo(
    () => calcularSplit(precoNumericoPreview),
    [precoNumericoPreview]
  );

  const preencherTrilhaComSugestaoIa = useCallback(
    (s: TrilhaSugestaoRespostaUi) => {
      const matAi = s.trilha.materia?.trim() || "";
      const materiaMatched =
        materias.find((m) => m.toLowerCase() === matAi.toLowerCase()) ??
        materias.find((m) => matAi.toLowerCase().includes(m.toLowerCase())) ??
        matAi;
      setTrilha((prev) => ({
        ...prev,
        titulo: s.trilha.titulo || prev.titulo,
        descricao: s.trilha.descricao || prev.descricao,
        materia: materiaMatched || prev.materia,
        dificuldade: s.trilha.dificuldade || prev.dificuldade,
      }));
      setSugestaoPendente(s);
      setMostrarFormulario(true);
    },
    [materias]
  );

  const aplicarSugestao = async (
    sugestao: TrilhaSugestaoRespostaUi,
    trilhaId: string
  ) => {
    try {
      const { criarSecao } = await import("@/app/services/secaoService");
      const { criarFase } = await import("@/app/services/faseService");

      for (let si = 0; si < sugestao.secoes.length; si++) {
        const sec = sugestao.secoes[si];
        const secaoCriada = await criarSecao({
          trilhaId,
          titulo: sec.titulo || `Seção ${si + 1}`,
          descricao: sec.descricao || "",
          ordem: si + 1,
        });

        const sid = secaoCriada._id;
        if (!sid) continue;

        for (let fi = 0; fi < sec.fases.length; fi++) {
          const f = sec.fases[fi];
          const perguntas = (f.perguntas || []).map((p) => {
            const alts = (
              p.alternativas?.length
                ? p.alternativas
                : ["Opção A", "Opção B", "Opção C", "Opção D"]
            )
              .map((a) => String(a).trim() || "Opção")
              .slice(0, 4);
            while (alts.length < 2) alts.push("Opção");
            return {
              enunciado:
                String(p.enunciado || "").trim() || "Pergunta sem enunciado",
              alternativas: alts,
              respostaCorreta: String(p.respostaCorreta || "").trim() || alts[0],
            };
          });

          await criarFase({
            trilhaId,
            secaoId: sid,
            titulo: f.titulo || `Fase ${fi + 1}`,
            descricao: f.descricao || "",
            conteudo: (f.conteudo || f.descricao || "").trim(),
            ordem: f.ordem ?? fi + 1,
            perguntas,
          });
        }
      }
    } catch (e) {
      console.error("Erro ao salvar seções e fases da sugestão IA", e);
    }
  };

  const agruparTrilhasPorUsuario = (trilhasData: Trilha[]) => {
    const agrupamento: Record<string, UsuarioComTrilhas> = {};
    trilhasData.forEach((tr) => {
      if (tr.usuario) {
        const userId = tr.usuario._id;
        if (!agrupamento[userId]) {
          agrupamento[userId] = {
            _id: tr.usuario._id,
            nome: tr.usuario.nome,
            username: tr.usuario.username,
            email: tr.usuario.email,
            tipoUsuario: tr.usuario.tipoUsuario,
            trilhas: [],
          };
        }
        agrupamento[userId].trilhas.push(tr);
      }
    });

    const usuariosArray = Object.values(agrupamento).sort(
      (a, b) => b.trilhas.length - a.trilhas.length
    );
    setUsuariosComTrilhas(usuariosArray);
  };

  useEffect(() => {
    const buscarTipoUsuario = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const response = await fetch(`${API_URL}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const userData = await response.json();
          setTipoUsuario(userData.tipoUsuario || null);
        }
      } catch (error) {
        console.error("Erro ao buscar tipo de usuário:", error);
      }
    };
    void buscarTipoUsuario();
  }, []);

  useEffect(() => {
    const fetchMateriasDoBackend = async () => {
      const token = localStorage.getItem("token");
      if (!token) return;
      try {
        const response = await fetch(`${API_URL}/api/materias`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            setMaterias(data);
          }
        }
      } catch (error) {
        console.error("Erro ao buscar matérias do backend:", error);
      }
    };
    void fetchMateriasDoBackend();
  }, []);

  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();

    const fetchTrilhas = async () => {
      if (typeof window === "undefined") return;
      const token = localStorage.getItem("token");
      if (!token || !isMounted) return;

      try {
        const response = await fetch(`${API_URL}/api/trilhas`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: abortController.signal,
        });
        if (!isMounted || !response.ok) return;
        const data = await response.json();
        if (isMounted && Array.isArray(data)) {
          setTrilhas(data);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (isMounted) console.error("Erro ao carregar trilhas:", error);
      }
    };

    if (tipoUsuario) {
      void fetchTrilhas();
    }
    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, [tipoUsuario]);

  useEffect(() => {
    if (
      (tipoUsuario === "ADMINISTRADOR" || tipoUsuario === "OWNER") &&
      trilhas.length > 0
    ) {
      agruparTrilhasPorUsuario(trilhas);
    }
  }, [trilhas, tipoUsuario]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setTrilha((prev) => ({ ...prev, [name]: value }));
    if (erros[name]) {
      setErros((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const handleFaseClick = (id: number) => {
    const faseEscolhida = fases.find((f) => f.id === id);
    if (faseEscolhida) {
      setTrilha((prev) => ({
        ...prev,
        faseSelecionada: id,
        imagem: faseEscolhida.img,
      }));
      if (erros.faseSelecionada) {
        setErros((prev) => {
          const copy = { ...prev };
          delete copy.faseSelecionada;
          return copy;
        });
      }
    }
  };

  const handleCopyCode = async (code: string) => {
    if (!code) return;
    await copyToClipboard(code);
    setCodeCopied(true);
    setTimeout(() => setCodeCopied(false), 2400);
  };

  const validarTrilha = () => {
    const newErros: Record<string, string> = {};
    if (!trilha.titulo.trim())
      newErros.titulo =
        t("manageTrails.titleRequired") || "Título da trilha é obrigatório.";
    if (!trilha.descricao.trim())
      newErros.descricao =
        t("manageTrails.descriptionRequired") ||
        "Descrição da trilha é obrigatória.";
    if (!trilha.materia)
      newErros.materia =
        t("manageTrails.subjectRequired") || "Selecione uma matéria.";
    if (trilha.faseSelecionada === null)
      newErros.faseSelecionada =
        t("manageTrails.selectPhase") || "Selecione um cenário de capa.";
    if (
      trilha.dataCriacao &&
      trilha.dataTermino &&
      trilha.dataTermino < trilha.dataCriacao
    ) {
      newErros.dataTermino =
        "A data de término não pode ser anterior à data de início.";
    }
    if (trilha.pagamento === "Paga" && precoNumericoPreview <= 0) {
      newErros.preco = "Informe um preço válido maior que R$ 0,00.";
    }

    setErros(newErros);
    return Object.keys(newErros).length === 0;
  };

  const resetForm = () => {
    setSugestaoPendente(null);
    setTrilha({
      titulo: "",
      descricao: "",
      dataCriacao: todayStr,
      dataTermino: "",
      materia: materias[0] || MATERIAS_FALLBACK[0],
      idioma: "Português",
      dificuldade: "Facil",
      disponibilidade: "Aberto",
      pagamento: "Gratuita",
      preco: "29.90",
      codigoAcesso: "",
      faseSelecionada: 2,
      imagem: "/img/fases/montanha.jpg",
    });
    setErros({});
    setModoEdicao(false);
    setCodeCopied(false);
  };

  const salvarTrilha = async () => {
    if (!validarTrilha()) return;

    const token = localStorage.getItem("token");
    if (!token) {
      setFeedbackBanner({
        type: "error",
        text: t("manageTrails.notAuthenticated") || "Você precisa estar logado.",
      });
      return;
    }

    setSalvando(true);
    setFeedbackBanner(null);

    let imagemFinal = trilha.imagem;
    if (!imagemFinal && trilha.faseSelecionada !== null) {
      const fase = fases.find((f) => f.id === trilha.faseSelecionada);
      imagemFinal = fase ? fase.img : "/img/fases/vila.jpg";
    }

    const isPrivado = trilha.disponibilidade === "Privado";
    const finalCodigo = isPrivado
      ? trilha.codigoAcesso?.trim().toUpperCase() || generateAccessCode()
      : undefined;
    const precoFinal =
      trilha.pagamento === "Paga" ? precoNumericoPreview : 0;

    const trilhaParaEnviar = {
      ...trilha,
      idioma: trilha.idioma || "Português",
      preco: precoFinal,
      codigoAcesso: finalCodigo,
      imagem: imagemFinal || "/img/fases/vila.jpg",
    };

    const targetId = trilha.id ?? trilha._id;
    const url = modoEdicao
      ? `${API_URL}/api/trilhas/${targetId}`
      : `${API_URL}/api/trilhas`;
    const method = modoEdicao ? "PUT" : "POST";

    try {
      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(trilhaParaEnviar),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        setFeedbackBanner({
          type: "error",
          text:
            errData.message ||
            t("manageTrails.errorSaving") ||
            "Erro ao salvar trilha.",
        });
        return;
      }

      const novaTrilha = await response.json();
      const savedId = String(novaTrilha._id || novaTrilha.id || "");

      // Persiste/limpa o código de acesso no storage local para espelhar o Mobile
      if (savedId) {
        if (isPrivado && finalCodigo) {
          saveTrailAccessCode(savedId, finalCodigo);
        } else if (!isPrivado) {
          removeTrailAccessCode(savedId);
        }
      }

      if (!modoEdicao && sugestaoPendente && savedId) {
        await aplicarSugestao(sugestaoPendente, savedId);
        setSugestaoPendente(null);
      }

      const enrichedTrail: Trilha = {
        ...novaTrilha,
        preco: novaTrilha.preco ?? precoFinal,
        codigoAcesso: novaTrilha.codigoAcesso ?? finalCodigo,
      };

      if (modoEdicao) {
        setTrilhas((prev) => {
          const updated = prev.map((item) =>
            String(item.id ?? item._id) === savedId ? enrichedTrail : item
          );
          if (tipoUsuario === "ADMINISTRADOR" || tipoUsuario === "OWNER") {
            agruparTrilhasPorUsuario(updated);
          }
          return updated;
        });
        setFeedbackBanner({
          type: "success",
          text: "Trilha atualizada com sucesso!",
        });
      } else {
        setTrilhas((prev) => {
          const updated = [...prev, enrichedTrail];
          if (tipoUsuario === "ADMINISTRADOR" || tipoUsuario === "OWNER") {
            agruparTrilhasPorUsuario(updated);
          }
          return updated;
        });
        if (isPrivado && finalCodigo && savedId) {
          setCreatedPrivateTrail({
            id: savedId,
            titulo: enrichedTrail.titulo || trilha.titulo,
            codigo: finalCodigo,
          });
        } else {
          setFeedbackBanner({
            type: "success",
            text: "Trilha criada com sucesso!",
          });
        }
      }

      resetForm();
      setMostrarFormulario(false);
    } catch (err) {
      console.error("Erro de rede ao salvar trilha:", err);
      setFeedbackBanner({
        type: "error",
        text: "Erro de conexão ao salvar a trilha. Tente novamente.",
      });
    } finally {
      setSalvando(false);
    }
  };

  const editarTrilha = (item: Trilha) => {
    let imagemTrilha = item.imagem;
    if (
      !imagemTrilha &&
      item.faseSelecionada !== null &&
      item.faseSelecionada !== undefined
    ) {
      const fase = fases.find((f) => f.id === item.faseSelecionada);
      imagemTrilha = fase ? fase.img : "/img/fases/vila.jpg";
    }
    const tid = String(item._id || item.id || "");
    const existingCode =
      item.disponibilidade === "Privado" && tid
        ? getOrGenerateTrailAccessCode(tid, item.codigoAcesso, item.disponibilidade) || ""
        : "";

    setTrilha({
      ...item,
      id: item.id ?? item._id,
      idioma: item.idioma || "Português",
      dataCriacao: item.dataCriacao
        ? String(item.dataCriacao).slice(0, 10)
        : todayStr,
      dataTermino: item.dataTermino
        ? String(item.dataTermino).slice(0, 10)
        : "",
      preco: item.preco !== undefined ? String(item.preco) : "29.90",
      codigoAcesso: existingCode,
      imagem: imagemTrilha || "/img/fases/vila.jpg",
    });
    setModoEdicao(true);
    setMostrarFormulario(true);
    setFeedbackBanner(null);
  };

  const deletarTrilha = async (id?: string | number) => {
    if (!id) return;
    const confirm = window.confirm(
      t("manageTrails.confirmDelete") ||
        "Tem certeza que deseja excluir esta trilha?"
    );
    if (!confirm) return;

    const token = localStorage.getItem("token");
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/api/trilhas/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const strId = String(id);
        removeTrailAccessCode(strId);
        setTrilhas((prev) => {
          const updated = prev.filter(
            (item) => String(item.id ?? item._id) !== strId
          );
          if (tipoUsuario === "ADMINISTRADOR" || tipoUsuario === "OWNER") {
            agruparTrilhasPorUsuario(updated);
          }
          return updated;
        });

        if (tipoUsuario === "ADMINISTRADOR" || tipoUsuario === "OWNER") {
          setUsuariosComTrilhas((prev) =>
            prev
              .map((u) => ({
                ...u,
                trilhas: u.trilhas.filter(
                  (item) => String(item.id ?? item._id) !== strId
                ),
              }))
              .filter((u) => u.trilhas.length > 0)
          );
        }
        setFeedbackBanner({
          type: "success",
          text: "Trilha removida com sucesso.",
        });
      } else {
        const erro = await response.json().catch(() => ({}));
        setFeedbackBanner({
          type: "error",
          text: erro.message || "Erro ao deletar trilha.",
        });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const abrirQrTrilha = (item: Trilha) => {
    const tid = String(item._id || item.id || "");
    const code =
      getOrGenerateTrailAccessCode(tid, item.codigoAcesso, item.disponibilidade) ||
      getDeterministicTrailCode(tid);
    setQrModalInfo({
      id: tid,
      titulo: item.titulo,
      codigo: code,
    });
  };

  // Filtros (Admin)
  const isAdmin = tipoUsuario === "ADMINISTRADOR" || tipoUsuario === "OWNER";

  const trilhasFiltradas = usuarioSelecionado
    ? usuariosComTrilhas
        .find((u) => u._id === usuarioSelecionado)
        ?.trilhas.filter((item) => {
          const matchBusca =
            filtroBusca === "" ||
            item.titulo.toLowerCase().includes(filtroBusca.toLowerCase()) ||
            item.descricao.toLowerCase().includes(filtroBusca.toLowerCase()) ||
            (item.usuario &&
              item.usuario.nome
                .toLowerCase()
                .includes(filtroBusca.toLowerCase()));
          const matchMateria =
            filtroMateria === "" || item.materia === filtroMateria;
          const matchDificuldade =
            filtroDificuldade === "" || item.dificuldade === filtroDificuldade;
          return matchBusca && matchMateria && matchDificuldade;
        }) || []
    : [];

  const usuariosFiltrados = usuariosComTrilhas.filter((u) => {
    if (!filtroBusca) return true;
    const q = filtroBusca.toLowerCase();
    return (
      u.nome.toLowerCase().includes(q) ||
      u.username.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  // Renderização reutilizável de card de trilha na lista de gerenciamento
  const renderTrailCard = (trilhaItem: Trilha) => {
    const tid = String(trilhaItem._id || trilhaItem.id || "");
    const isPriv = isTrilhaPrivada(trilhaItem);
    const isPaid = isTrilhaPaga(trilhaItem);
    const precoVal = isPaid
      ? Number(trilhaItem.preco) > 0
        ? Number(trilhaItem.preco)
        : 29.9
      : 0;

    return (
      <div
        key={tid}
        className="group flex flex-col rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-md hover:shadow-xl transition-all duration-200 overflow-hidden w-full"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-color)",
        }}
      >
        {/* Capa + Badges */}
        <div className="relative h-40 w-full overflow-hidden bg-slate-900">
          <img
            src={trilhaItem.imagem || "/img/fases/montanha.jpg"}
            alt={trilhaItem.titulo}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            onError={(e) => {
              (e.target as HTMLImageElement).src = "/img/fases/montanha.jpg";
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/30 pointer-events-none" />

          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white shadow ${
                isPaid ? "bg-amber-500 text-slate-950" : "bg-emerald-600"
              }`}
            >
              {isPaid ? (
                <>
                  <DollarSign className="w-3 h-3" />
                  R$ {precoVal.toFixed(2).replace(".", ",")}
                </>
              ) : (
                <>
                  <Gift className="w-3 h-3" />
                  Gratuita
                </>
              )}
            </span>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white shadow ${
                isPriv ? "bg-violet-600" : "bg-sky-600"
              }`}
            >
              {isPriv ? (
                <>
                  <Lock className="w-3 h-3" />
                  Privada
                </>
              ) : (
                <>
                  <Globe className="w-3 h-3" />
                  Aberta
                </>
              )}
            </span>
          </div>

          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-md bg-black/65 text-white text-[11px] font-bold backdrop-blur-sm">
              {getMateriaTranslated(trilhaItem.materia)}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-black/65 text-amber-300 text-[11px] font-bold backdrop-blur-sm">
              {getDificuldadeTranslated(trilhaItem.dificuldade)}
            </span>
          </div>
        </div>

        {/* Corpo */}
        <div className="flex-1 flex flex-col justify-between p-4 gap-3">
          <div>
            <h3 className="font-extrabold text-base text-[var(--text-primary)] line-clamp-2">
              {trilhaItem.titulo}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1 leading-relaxed">
              {trilhaItem.descricao}
            </p>
          </div>

          {/* Botão rápido de Código / QR se privada */}
          {isPriv && (
            <button
              type="button"
              onClick={() => abrirQrTrilha(trilhaItem)}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-xs font-extrabold transition cursor-pointer"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Ver Código de Acesso &amp; QR Code</span>
            </button>
          )}

          {/* Ações */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={() =>
                router.push(
                  `/gerenciarFases?trilhaId=${tid}&titulo=${encodeURIComponent(
                    trilhaItem.titulo
                  )}`
                )
              }
              className="col-span-2 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow transition cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{t("manageTrails.managePhases") || "Gerenciar Fases"}</span>
            </button>

            <button
              type="button"
              onClick={() => editarTrilha(trilhaItem)}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-600 dark:text-amber-300 text-xs font-bold transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{t("manageTrails.edit") || "Editar"}</span>
            </button>

            <button
              type="button"
              onClick={() => deletarTrilha(tid)}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-600 dark:text-rose-400 text-xs font-bold transition cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t("manageTrails.delete") || "Excluir"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Formulário moderno unificado (espelhando o Mobile em seções claras)
  const renderFormulario = () => (
    <AnimatePresence>
      {mostrarFormulario && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="w-full max-w-4xl mx-auto mb-10 rounded-2xl border-2 border-[var(--border-color)] bg-[var(--bg-card)] shadow-2xl overflow-hidden"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-color)",
          }}
        >
          {/* Header do Formulário */}
          <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-5 border-b border-[var(--border-color)] bg-gradient-to-r from-indigo-600/10 via-violet-600/10 to-transparent">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/25 shrink-0">
                <BookOpen className="w-6 h-6 text-white" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)]">
                  {modoEdicao
                    ? t("manageTrails.editTitle") || "Editar"
                    : t("manageTrails.createNew") || "Criar Nova"}{" "}
                  <span className="text-indigo-500">
                    {t("manageTrails.trail") || "Trilha"}
                  </span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Monte uma jornada personalizada com cenário, visibilidade, preço e conteúdo pedagógico.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                resetForm();
                setMostrarFormulario(false);
              }}
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-input)] transition cursor-pointer"
              aria-label={t("common.cancel") || "Cancelar"}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {sugestaoPendente && (
            <div className="mx-5 sm:mx-7 mt-5 p-3.5 rounded-xl bg-violet-500/15 border border-violet-500/40 flex items-center gap-2.5 text-xs font-bold text-violet-600 dark:text-violet-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>
                Sugestão gerada por IA carregada! Ao salvar, {sugestaoPendente.secoes.length} seção(ões) e suas fases serão criadas automaticamente.
              </span>
            </div>
          )}

          <div className="p-5 sm:p-7 space-y-7">
            {/* ETAPA 1: Informações Básicas */}
            <section className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
                  1
                </span>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Informações Básicas
                </h3>
              </div>

              <div className="grid grid-cols-1 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-primary)] mb-1.5">
                    {t("manageTrails.trailName") || "Título da Trilha"} *
                  </label>
                  <input
                    type="text"
                    name="titulo"
                    value={trilha.titulo}
                    onChange={handleChange}
                    placeholder="Ex: Introdução à Trigonometria"
                    className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-color)",
                    }}
                  />
                  {erros.titulo && (
                    <p className="text-rose-500 text-xs font-semibold mt-1">
                      {erros.titulo}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-primary)] mb-1.5">
                    {t("manageTrails.description") || "Descrição da Trilha"} *
                  </label>
                  <textarea
                    name="descricao"
                    value={trilha.descricao}
                    onChange={handleChange}
                    placeholder="Descreva os principais tópicos e objetivos que os alunos irão aprender..."
                    rows={3}
                    className="w-full px-4 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-color)",
                    }}
                  />
                  {erros.descricao && (
                    <p className="text-rose-500 text-xs font-semibold mt-1">
                      {erros.descricao}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* ETAPA 2: Matéria, Dificuldade, Idioma e Período */}
            <section className="space-y-4 pt-5 border-t border-[var(--border-color)]">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
                  2
                </span>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Classificação &amp; Período
                </h3>
              </div>

              {/* Chips de Matéria (padrão Mobile) */}
              <div>
                <label className="block text-xs font-bold text-[var(--text-primary)] mb-2">
                  {t("manageTrails.subject") || "Matéria / Disciplina"} *
                </label>
                <div className="flex flex-wrap gap-2">
                  {materias.map((m) => {
                    const selected = trilha.materia === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setTrilha((prev) => ({ ...prev, materia: m }));
                          if (erros.materia) {
                            setErros((prev) => {
                              const copy = { ...prev };
                              delete copy.materia;
                              return copy;
                            });
                          }
                        }}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                          selected
                            ? "bg-indigo-600 border-indigo-500 text-white shadow"
                            : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-indigo-400"
                        }`}
                      >
                        {getMateriaTranslated(m)}
                      </button>
                    );
                  })}
                </div>
                {erros.materia && (
                  <p className="text-rose-500 text-xs font-semibold mt-1">
                    {erros.materia}
                  </p>
                )}
              </div>

              {/* Dificuldade e Idioma em botões segmentados */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[var(--text-primary)] mb-2">
                    {t("manageTrails.difficulty") || "Nível de Dificuldade"}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: "Facil", label: t("common.easy") || "Fácil", activeCls: "bg-emerald-600 border-emerald-500 text-white" },
                        { id: "Medio", label: t("common.medium") || "Médio", activeCls: "bg-amber-500 border-amber-400 text-slate-950" },
                        { id: "Dificil", label: t("common.hard") || "Difícil", activeCls: "bg-rose-600 border-rose-500 text-white" },
                      ] as const
                    ).map((d) => {
                      const active = trilha.dificuldade === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() =>
                            setTrilha((prev) => ({ ...prev, dificuldade: d.id }))
                          }
                          className={`py-2.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                            active
                              ? `${d.activeCls} shadow`
                              : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-indigo-400"
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[var(--text-primary)] mb-2">
                    {t("manageTrails.language") || "Idioma da Trilha"}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {idiomas.map((lang) => {
                      const active = (trilha.idioma || "Português") === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() =>
                            setTrilha((prev) => ({ ...prev, idioma: lang }))
                          }
                          className={`py-2.5 rounded-xl text-xs font-extrabold border-2 transition cursor-pointer ${
                            active
                              ? "bg-indigo-600 border-indigo-500 text-white shadow"
                              : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-indigo-400"
                          }`}
                        >
                          {getIdiomaTranslated(lang)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Período (Datas) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] mb-1.5">
                    <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                    <span>{t("manageTrails.startDate") || "Data de Início"}</span>
                  </label>
                  <input
                    type="date"
                    name="dataCriacao"
                    value={trilha.dataCriacao}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-color)",
                    }}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                      <CalendarCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>
                        {t("manageTrails.endDate") || "Data Fim"} (
                        {language === "en-US" ? "optional" : "opcional"})
                      </span>
                    </label>
                    {trilha.dataTermino && (
                      <button
                        type="button"
                        onClick={() =>
                          setTrilha((prev) => ({ ...prev, dataTermino: "" }))
                        }
                        className="text-[11px] font-bold text-rose-500 hover:underline cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    name="dataTermino"
                    value={trilha.dataTermino}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-color)",
                    }}
                  />
                  {erros.dataTermino && (
                    <p className="text-rose-500 text-xs font-semibold mt-1">
                      {erros.dataTermino}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* ETAPA 3: Cenário / Imagem de Capa */}
            <section className="space-y-3 pt-5 border-t border-[var(--border-color)]">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
                  3
                </span>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  {t("manageTrails.phasesTitle") || "Cenário / Imagem de Capa"} *
                </h3>
              </div>

              {erros.faseSelecionada && (
                <p className="text-rose-500 text-xs font-semibold">
                  {erros.faseSelecionada}
                </p>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {fases.map((fase) => {
                  const isSelected = trilha.faseSelecionada === fase.id;
                  return (
                    <button
                      key={fase.id}
                      type="button"
                      onClick={() => handleFaseClick(fase.id)}
                      className={`group relative h-32 sm:h-36 rounded-2xl overflow-hidden border-2 text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-indigo-500 ring-4 ring-indigo-500/25 scale-[1.02] shadow-lg"
                          : "border-[var(--border-color)] hover:border-indigo-400"
                      }`}
                    >
                      <img
                        src={fase.img}
                        alt={fase.nome}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      {isSelected && (
                        <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow">
                          <Check className="w-3.5 h-3.5" strokeWidth={3} />
                        </span>
                      )}
                      <div className="absolute bottom-2 left-2.5 right-2.5">
                        <p className="text-sm font-extrabold text-white leading-tight">
                          {fase.nome}
                        </p>
                        <p className="text-[10px] text-slate-300">
                          {fase.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ETAPA 4: Modelo de Acesso (Gratuita ou Paga + Split 85/15) */}
            <section className="space-y-3 pt-5 border-t border-[var(--border-color)]">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
                  4
                </span>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Modelo de Acesso (Gratuita ou Paga)
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setTrilha((prev) => ({ ...prev, pagamento: "Gratuita" }))
                  }
                  className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
                    trilha.pagamento === "Gratuita"
                      ? "border-emerald-500 bg-emerald-500/10 shadow-md"
                      : "border-[var(--border-color)] bg-[var(--bg-input)] hover:border-emerald-400/50"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      trilha.pagamento === "Gratuita"
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    <Gift className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-extrabold text-sm text-[var(--text-primary)]">
                      {t("manageTrails.free") || "Gratuita"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Livre para todos os estudantes estudarem sem custos.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setTrilha((prev) => ({
                      ...prev,
                      pagamento: "Paga",
                      preco: prev.preco || "29.90",
                    }))
                  }
                  className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
                    trilha.pagamento === "Paga"
                      ? "border-amber-500 bg-amber-500/10 shadow-md"
                      : "border-[var(--border-color)] bg-[var(--bg-input)] hover:border-amber-400/50"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      trilha.pagamento === "Paga"
                        ? "bg-amber-500 text-slate-950"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    <DollarSign className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-extrabold text-sm text-[var(--text-primary)]">
                      {t("manageTrails.paid") || "Paga (Premium)"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Conteúdo pago com repasse transparente de 85% para você.
                    </p>
                  </div>
                </button>
              </div>

              {trilha.pagamento === "Paga" && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div>
                      <label className="block text-xs font-extrabold text-[var(--text-primary)] mb-1">
                        Preço Sugerido (R$) *
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        name="preco"
                        value={trilha.preco ?? "29.90"}
                        onChange={handleChange}
                        placeholder="Ex: 29.90"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-amber-500/40 bg-[var(--bg-card)] text-[var(--text-primary)] font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      {erros.preco && (
                        <p className="text-rose-500 text-xs font-semibold mt-1">
                          {erros.preco}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                      <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Prévia do Repasse por Venda
                      </p>
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          Você recebe (85%):
                        </span>
                        <span className="font-black text-emerald-600 dark:text-emerald-400">
                          R$ {splitPreview.valorProfessor.toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-[var(--text-secondary)]">
                          Taxa EstudeMy (15%):
                        </span>
                        <span className="font-bold text-indigo-500">
                          R$ {splitPreview.valorEstudeMy.toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* ETAPA 5: Visibilidade e Privacidade (Aberta vs Privada com Código + QR) */}
            <section className="space-y-3 pt-5 border-t border-[var(--border-color)]">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-xs font-black flex items-center justify-center">
                  5
                </span>
                <h3 className="text-sm font-extrabold uppercase tracking-wider text-[var(--text-primary)]">
                  Visibilidade e Privacidade
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setTrilha((prev) => ({
                      ...prev,
                      disponibilidade: "Aberto",
                    }))
                  }
                  className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
                    trilha.disponibilidade === "Aberto"
                      ? "border-sky-500 bg-sky-500/10 shadow-md"
                      : "border-[var(--border-color)] bg-[var(--bg-input)] hover:border-sky-400/50"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      trilha.disponibilidade === "Aberto"
                        ? "bg-sky-500 text-white"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    <Globe className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-extrabold text-sm text-[var(--text-primary)]">
                      {t("manageTrails.public") || "Aberta (Pública)"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Disponível para qualquer aluno na Home e na busca.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setTrilha((prev) => ({
                      ...prev,
                      disponibilidade: "Privado",
                      codigoAcesso:
                        prev.codigoAcesso || generateAccessCode(),
                    }))
                  }
                  className={`flex items-start gap-3 p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
                    trilha.disponibilidade === "Privado"
                      ? "border-violet-500 bg-violet-500/10 shadow-md"
                      : "border-[var(--border-color)] bg-[var(--bg-input)] hover:border-violet-400/50"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      trilha.disponibilidade === "Privado"
                        ? "bg-violet-600 text-white"
                        : "bg-slate-700 text-slate-300"
                    }`}
                  >
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-extrabold text-sm text-[var(--text-primary)]">
                      {t("manageTrails.private") || "Privada (Requer Código)"}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Bloqueada. Alunos precisam do código exclusivo ou QR Code.
                    </p>
                  </div>
                </button>
              </div>

              {trilha.disponibilidade === "Privado" && (
                <div className="p-4 sm:p-5 rounded-2xl bg-violet-950/20 border-2 border-violet-500/40 space-y-3">
                  <div className="flex items-center gap-2 text-amber-500 font-extrabold text-sm">
                    <Key className="w-4 h-4" />
                    <span>Código de Acesso Exclusivo da Turma</span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Compartilhe este código ou QR Code com seus alunos para que eles consigam desbloquear e cursar esta trilha privada.
                  </p>

                  <div className="flex flex-col sm:flex-row items-center gap-3">
                    <div className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-950 border-2 border-dashed border-amber-500 text-center">
                      <span className="font-mono text-xl font-black tracking-[0.22em] text-amber-300">
                        {trilha.codigoAcesso || generateAccessCode()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyCode(trilha.codigoAcesso || "")
                        }
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold transition cursor-pointer"
                      >
                        {codeCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setQrModalInfo({
                            id: String(trilha._id || trilha.id || "nova"),
                            titulo: trilha.titulo || "Nova Trilha Privada",
                            codigo: trilha.codigoAcesso || generateAccessCode(),
                          })
                        }
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold transition cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Ver QR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTrilha((prev) => ({
                            ...prev,
                            codigoAcesso: generateAccessCode(),
                          }));
                          setCodeCopied(false);
                        }}
                        className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-extrabold transition cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Gerar Outro</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </section>

            {/* Botões Finais */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-[var(--border-color)]">
              <button
                type="button"
                disabled={salvando}
                onClick={() => {
                  resetForm();
                  setMostrarFormulario(false);
                }}
                className="px-6 py-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] font-bold text-sm hover:opacity-90 transition cursor-pointer"
              >
                {t("common.cancel") || "Cancelar"}
              </button>
              <button
                type="button"
                disabled={salvando}
                onClick={salvarTrilha}
                className="flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                {salvando ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4" />
                    <span>
                      {modoEdicao
                        ? "Salvar Alterações"
                        : "Criar e Salvar Trilha"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="flex flex-col items-center p-3 sm:p-6 mx-auto w-full max-w-6xl relative space-y-6">
      {/* Cabeçalho moderno da página */}
      <div
        className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]/95 backdrop-blur-md p-5 sm:p-6 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-color)",
        }}
      >
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-600/25 shrink-0">
            <BookOpen className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
              {isAdmin
                ? "Painel de Trilhas"
                : t("manageTrails.myTrails") || "Minhas Trilhas"}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Crie, personalize e gerencie jornadas abertas, privadas ou pagas para seus alunos.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              resetForm();
              setMostrarFormulario(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-md transition cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t("manageTrails.createButton") || "Criar Trilha"}</span>
          </button>

          <button
            type="button"
            onClick={() => setGerarIaAberto(true)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-violet-500/60 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 font-extrabold text-sm transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t("manageTrails.generateAi") || "Gerar com IA"}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackBanner && (
        <div
          className={`w-full p-3.5 rounded-xl border flex items-center justify-between gap-3 text-sm font-bold ${
            feedbackBanner.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-300"
              : "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedbackBanner.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedbackBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formulário Unificado */}
      {renderFormulario()}

      {/* Visão Administrador vs Professor */}
      {isAdmin ? (
        <div className="w-full space-y-5">
          {/* Filtros Admin */}
          <div
            className="w-full rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 sm:p-5 shadow-sm"
            style={{
              backgroundColor: "var(--bg-card)",
              borderColor: "var(--border-color)",
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={filtroBusca}
                  onChange={(e) => setFiltroBusca(e.target.value)}
                  placeholder={
                    t("manageTrails.searchPlaceholder") ||
                    "Buscar professor ou trilha..."
                  }
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  style={{
                    backgroundColor: "var(--bg-input)",
                    color: "var(--text-primary)",
                    borderColor: "var(--border-color)",
                  }}
                />
              </div>

              {usuarioSelecionado && (
                <>
                  <select
                    value={filtroMateria}
                    onChange={(e) => setFiltroMateria(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-color)",
                    }}
                  >
                    <option value="">
                      {t("manageTrails.all") || "Todas as matérias"}
                    </option>
                    {materias.map((m) => (
                      <option key={m} value={m}>
                        {getMateriaTranslated(m)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={filtroDificuldade}
                    onChange={(e) => setFiltroDificuldade(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-sm"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-color)",
                    }}
                  >
                    <option value="">
                      {t("manageTrails.all") || "Todas as dificuldades"}
                    </option>
                    <option value="Facil">{t("common.easy") || "Fácil"}</option>
                    <option value="Medio">{t("common.medium") || "Médio"}</option>
                    <option value="Dificil">{t("common.hard") || "Difícil"}</option>
                  </select>
                </>
              )}
            </div>
          </div>

          {!usuarioSelecionado ? (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                <Users className="w-5 h-5 text-indigo-500" />
                {t("manageTrails.usersCreated") || "Criadores de Trilhas"}
              </h2>
              {usuariosFiltrados.length === 0 ? (
                <p className="text-center text-sm text-[var(--text-secondary)] py-8">
                  {t("manageTrails.noUsers") || "Nenhum usuário encontrado."}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {usuariosFiltrados.map((usuario, index) => (
                    <button
                      key={usuario._id || `user-${index}`}
                      type="button"
                      onClick={() => setUsuarioSelecionado(usuario._id)}
                      className="text-left rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-5 shadow-sm hover:shadow-lg hover:border-indigo-500 transition cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-card)",
                        borderColor: "var(--border-color)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <h3 className="font-extrabold text-base text-[var(--text-primary)] truncate">
                          {usuario.nome}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500 text-xs font-extrabold shrink-0">
                          {usuario.trilhas.length}{" "}
                          {usuario.trilhas.length === 1
                            ? t("manageTrails.trail") || "trilha"
                            : t("manageTrails.trails") || "trilhas"}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        @{usuario.username}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                        {usuario.email}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                  {t("manageTrails.trailsOf") || "Trilhas de"}{" "}
                  <span className="text-indigo-500">
                    {
                      usuariosComTrilhas.find(
                        (u) => u._id === usuarioSelecionado
                      )?.nome
                    }
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setUsuarioSelecionado(null);
                    setFiltroMateria("");
                    setFiltroDificuldade("");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] text-sm font-bold text-[var(--text-primary)] hover:border-indigo-500 transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{t("manageTrails.back") || "Voltar"}</span>
                </button>
              </div>

              {trilhasFiltradas.length === 0 ? (
                <p className="text-center text-sm text-[var(--text-secondary)] py-8">
                  {t("manageTrails.noTrails") || "Nenhuma trilha encontrada."}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {trilhasFiltradas.map(renderTrailCard)}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full space-y-4">
          {trilhas.length === 0 ? (
            <div
              className="rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)]/70 p-10 text-center space-y-3"
              style={{ borderColor: "var(--border-color)" }}
            >
              <BookOpen className="w-10 h-10 mx-auto text-[var(--text-muted)] opacity-60" />
              <p className="font-bold text-[var(--text-primary)]">
                {t("manageTrails.noTrailsCreated") ||
                  "Você ainda não criou nenhuma trilha."}
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Clique em &ldquo;Criar Trilha&rdquo; ou &ldquo;Gerar com IA&rdquo; acima para começar.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {trilhas.map(renderTrailCard)}
            </div>
          )}
        </div>
      )}

      {/* Modal Gerar Trilha com IA (preservado integralmente) */}
      <GerarTrilhaIaDialog
        open={gerarIaAberto}
        onOpenChange={setGerarIaAberto}
        onPreencherFormularioTrilha={preencherTrilhaComSugestaoIa}
      />

      {/* Modal QR Code / Código de Acesso */}
      <QRCodeModal
        visible={Boolean(qrModalInfo)}
        onClose={() => setQrModalInfo(null)}
        trilhaId={qrModalInfo?.id}
        trilhaTitulo={qrModalInfo?.titulo}
        codigoAcesso={qrModalInfo?.codigo}
      />

      {/* Modal de Sucesso Pós-Criação de Trilha Privada (espelhando o Mobile) */}
      <AnimatePresence>
        {createdPrivateTrail && (
          <div
            className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Trilha Privada Criada"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCreatedPrivateTrail(null)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border-2 border-b-0 sm:border-b-2 border-[var(--border-color)] shadow-2xl p-5 sm:p-6 text-center space-y-4"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
              }}
            >
              <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-600 flex items-center justify-center shadow-lg shadow-violet-600/30">
                <Sparkles className="w-8 h-8 text-white" />
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                  Trilha Privada Criada!
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Compartilhe o código abaixo ou o QR Code com seus alunos para que eles desbloqueiem <strong>{createdPrivateTrail.titulo}</strong>:
                </p>
              </div>

              <div className="inline-block px-6 py-3 rounded-xl bg-zinc-950 border-2 border-dashed border-amber-500">
                <span className="font-mono text-2xl font-black tracking-[0.22em] text-amber-300">
                  {createdPrivateTrail.codigo}
                </span>
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopyCode(createdPrivateTrail.codigo)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-extrabold transition cursor-pointer"
                >
                  {codeCopied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Código Copiado!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copiar Código de Acesso</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const info = createdPrivateTrail;
                    setCreatedPrivateTrail(null);
                    setQrModalInfo(info);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-extrabold transition cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Ver QR Code da Trilha</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const tid = createdPrivateTrail.id;
                    setCreatedPrivateTrail(null);
                    router.push(`/trilha?trilhaId=${tid}`);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition cursor-pointer"
                >
                  <span>Acessar Trilha Agora</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
