"use client";

import React, { useEffect, useState, Suspense, useRef, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { PageWrapper } from "@/app/components/accessibility/PageWrapper";
import { useKeyboardNavigation } from "@/app/hooks/useAccessibility";
import { buscarFasePorId, buscarFasesPorTrilha } from "../services/faseService";
import { registrarConclusaoFase } from "./api";
import apiClient from "@/app/services/api";
import { API_ENDPOINTS } from "@/app/config/api.config";
import SplashScreen from "@/app/components/game/SplashScreen";
import GameGuideModal from "@/app/components/game/GameGuideModal";
import { registrarSessaoQuiz } from "@/app/services/adaptiveRecommendationService";
import {
  getThematicQuestions,
  getTrilhaTheme,
  ThemeKey,
} from "@/game/data/thematicQuestions";
import { GameModeId } from "@/game/types";
import { AnimatePresence, motion } from "framer-motion";
import {
  RotateCcw,
  ArrowLeft,
  RefreshCw,
  Smartphone,
  Trophy,
  BookOpen,
  Sword,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

interface PreparedGameData {
  faseId: string;
  trilhaId: string;
  trilhaTitulo: string;
  trilhaTema: ThemeKey;
  cenario: ThemeKey;
  ordem: number;
  phaseIndex: number;
  totalPhasesInTrail: number;
  fasesDaTrilha: Array<{
    _id: string;
    titulo: string;
    ordem?: number;
    perguntas?: any[];
  }>;
  titulo: string;
  modoJogo: GameModeId;
  personagem_selecionado: "samurai" | "mago" | "guerreiro";
  skin_selecionada: string;
  perguntas: any[];
  dificuldade?: string;
  _q5: string;
  _s5: string;
  _u5: string;
  _D5: string;
  _M5: any[];
}

function normalizeHeroKey(raw?: string): "samurai" | "mago" | "guerreiro" {
  const val = (raw || "").toLowerCase();
  if (val.includes("mago") || val.includes("valerius")) return "mago";
  if (val.includes("guerreiro") || val.includes("boran")) return "guerreiro";
  return "samurai";
}

function getDefaultSkinForHero(hero: "samurai" | "mago" | "guerreiro"): string {
  if (hero === "mago") return "mago_arcanista";
  if (hero === "guerreiro") return "guerreiro_templario";
  return "samurai_ronin";
}

function normalizeMode(raw?: string | null): GameModeId {
  const v = (raw || "campanha").toLowerCase().trim();
  if (
    v === "campanha" ||
    v === "speedrun" ||
    v === "sobrevivencia" ||
    v === "boss_rush" ||
    v === "mundo_aberto"
  ) {
    return v;
  }
  return "campanha";
}

function isObjectIdOrUuid(value: string): boolean {
  return (
    /^[0-9a-fA-F]{24}$/.test(value) || /^[0-9a-fA-F-]{36}$/.test(value)
  );
}

const GameComponent = () => {
  const searchParams = useSearchParams();
  const router = useRouter();

  const faseIdParam = (searchParams.get("faseId") || "").trim();
  const trilhaIdParam = (searchParams.get("trilhaId") || "").trim();
  const modoParam = normalizeMode(searchParams.get("modo"));
  const phaseParam = searchParams.get("phase");
  const temaParam = (searchParams.get("tema") || "").trim();
  const personagemParam = (searchParams.get("personagem") || "").trim();
  const skinParam = (searchParams.get("skin") || "").trim();

  // Estados de carregamento
  const [faseCarregada, setFaseCarregada] = useState(false);
  const [splashCompleta, setSplashCompleta] = useState(false);
  const [erro, setErro] = useState("");
  const [gameData, setGameData] = useState<PreparedGameData | null>(null);

  // Estados de Fim de Fase (Vitória / Derrota)
  const [fimDeJogo, setFimDeJogo] = useState<"vitoria" | "derrota" | null>(null);
  const [salvandoProgresso, setSalvandoProgresso] = useState(false);
  const [iframeKey, setIframeKey] = useState(() => Date.now());
  const [showGuide, setShowGuide] = useState(false);

  // Estados de orientação e mobile
  const [isMobile, setIsMobile] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [isPortraitRotated, setIsPortraitRotated] = useState(true);
  const [portraitAngle, setPortraitAngle] = useState<90 | 270>(90);
  const [landscapeInverted, setLandscapeInverted] = useState(false);
  const [toastMensagem, setToastMensagem] = useState<string | null>(null);
  const timeoutToastRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  useKeyboardNavigation();

  const exibirToast = useCallback((msg: string) => {
    if (timeoutToastRef.current) clearTimeout(timeoutToastRef.current);
    setToastMensagem(msg);
    timeoutToastRef.current = setTimeout(() => {
      setToastMensagem(null);
    }, 3200);
  }, []);

  // Voltar para a trilha
  const voltarParaTrilha = useCallback(() => {
    const targetTrilha = trilhaIdParam || gameData?.trilhaId;
    if (targetTrilha && isObjectIdOrUuid(targetTrilha)) {
      router.push(`/trilha?trilhaId=${targetTrilha}`);
    } else if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/trilha");
    }
  }, [router, trilhaIdParam, gameData?.trilhaId]);

  // Cálculo de Próxima Fase
  const proximaFaseIndex =
    (gameData?.phaseIndex !== undefined ? gameData.phaseIndex : 0) + 1;
  const listaFasesTrilha = Array.isArray(gameData?.fasesDaTrilha)
    ? gameData.fasesDaTrilha
    : [];
  const temProximaFase = proximaFaseIndex < listaFasesTrilha.length;

  const avancarParaProximaFase = useCallback(
    (nextFaseIdFromEngine?: string) => {
      setFimDeJogo(null);
      const targetTrilha = trilhaIdParam || gameData?.trilhaId || "";
      const nextFase = listaFasesTrilha[proximaFaseIndex];

      if (nextFase && nextFase._id) {
        const params = new URLSearchParams();
        params.set("faseId", nextFase._id);
        if (targetTrilha) params.set("trilhaId", targetTrilha);
        params.set("modo", modoParam);
        params.set("phase", String(proximaFaseIndex));
        if (temaParam) params.set("tema", temaParam);
        router.replace(`/game?${params.toString()}`);
        setIframeKey(Date.now());
      } else if (nextFaseIdFromEngine) {
        const params = new URLSearchParams();
        params.set("faseId", nextFaseIdFromEngine);
        if (targetTrilha) params.set("trilhaId", targetTrilha);
        params.set("modo", modoParam);
        params.set("phase", String(proximaFaseIndex % 4));
        if (temaParam) params.set("tema", temaParam);
        router.replace(`/game?${params.toString()}`);
        setIframeKey(Date.now());
      } else {
        voltarParaTrilha();
      }
    },
    [
      trilhaIdParam,
      gameData?.trilhaId,
      listaFasesTrilha,
      proximaFaseIndex,
      modoParam,
      temaParam,
      router,
      voltarParaTrilha,
    ]
  );

  // Salva o progresso no backend (campanha) e storage local (modos especiais)
  const salvarProgressoVitoria = useCallback(
    async (
      customFaseId?: string,
      customTrilhaId?: string,
      customModo?: string,
      acertos = 4,
      erros = 0
    ) => {
      const realFaseId = customFaseId || gameData?.faseId || faseIdParam;
      const realTrilhaId = customTrilhaId || trilhaIdParam || gameData?.trilhaId;
      const realModo = normalizeMode(customModo || modoParam);
      if (!realFaseId) return;

      const isMundoAberto = realModo === "mundo_aberto";
      const xpGanho = isMundoAberto ? 0 : 100;

      setSalvandoProgresso(true);
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          if (xpGanho > 0) {
            const prevXp = parseInt(
              window.localStorage.getItem("estudemy_user_xp_acumulado") || "0",
              10
            );
            window.localStorage.setItem(
              "estudemy_user_xp_acumulado",
              String((isNaN(prevXp) ? 0 : prevXp) + xpGanho)
            );
          }

          if (realModo === "speedrun" || realModo === "boss_rush") {
            const key = `estudemy_progresso_${realModo}_${realTrilhaId || "geral"}`;
            let list: string[] = [];
            const raw = window.localStorage.getItem(key);
            if (raw) {
              try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) list = parsed;
              } catch {
                // ignore
              }
            }
            if (!list.includes(realFaseId)) {
              list.push(realFaseId);
              window.localStorage.setItem(key, JSON.stringify(list));
            }
            if (realModo === "boss_rush") {
              const prev = parseInt(
                window.localStorage.getItem("estudemy_user_bosses_derrotados") ||
                  "0",
                10
              );
              window.localStorage.setItem(
                "estudemy_user_bosses_derrotados",
                String(Math.min(4, Math.max(isNaN(prev) ? 0 : prev, list.length)))
              );
            }
          }
        }

        // Persistência no backend apenas para fases reais na campanha
        if (realModo === "campanha" && isObjectIdOrUuid(realFaseId)) {
          try {
            await registrarConclusaoFase(realFaseId, xpGanho, acertos, erros);
          } catch {
            try {
              await apiClient.post("/api/progresso/salvar", {
                faseId: realFaseId,
                pontuacao: xpGanho,
                totalPerguntas: Math.max(1, acertos + erros),
                respostasUsuario: Array(Math.max(1, acertos)).fill(0),
              });
            } catch (err2) {
              console.warn("Não foi possível persistir progresso no backend:", err2);
            }
          }
        }
      } finally {
        setSalvandoProgresso(false);
        if (typeof window !== "undefined") {
          localStorage.setItem("ultima_partida_timestamp", Date.now().toString());
        }
      }
    },
    [faseIdParam, trilhaIdParam, modoParam, gameData]
  );

  // Ponte de mensagens com o iframe do motor EstudeMy V4
  useEffect(() => {
    (window as any).jogar_voltar_js = voltarParaTrilha;

    const onMessage = async (event: MessageEvent) => {
      let data = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data || typeof data !== "object") return;

      if (data.type === "VOLTAR_PAGINA" || data.type === "VOLTAR_TRILHA") {
        voltarParaTrilha();
      } else if (data.type === "ABRIR_GUIA") {
        setShowGuide(true);
      } else if (data.type === "TOGGLE_FULLSCREEN") {
        void toggleFullscreen();
      } else if (data.type === "AVANCAR_FASE") {
        avancarParaProximaFase(data.nextFaseId);
      } else if (data.type === "FIM_FASE") {
        const isVit = !!data.vitoria;
        const acertos = Number(data.acertos) || (isVit ? 4 : 1);
        const erros = Number(data.erros) || (isVit ? 0 : 2);

        void registrarSessaoQuiz({
          trilhaId: data.trilhaId || gameData?.trilhaId,
          faseId: data.faseId || gameData?.faseId,
          acertos,
          erros,
          vitoria: isVit,
          dificuldade: gameData?.dificuldade,
        });

        if (isVit) {
          setFimDeJogo("vitoria");
          await salvarProgressoVitoria(
            data.faseId,
            data.trilhaId,
            data.modo,
            acertos,
            erros
          );
        } else {
          setFimDeJogo("derrota");
        }
      }
    };

    (window as any).notificar_vitoria_js = () => {
      window.postMessage({ type: "FIM_FASE", vitoria: true }, "*");
    };
    (window as any).notificar_derrota_js = () => {
      window.postMessage({ type: "FIM_FASE", vitoria: false }, "*");
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      try {
        delete (window as any).jogar_voltar_js;
        delete (window as any).notificar_vitoria_js;
        delete (window as any).notificar_derrota_js;
      } catch {
        // ignore
      }
    };
  }, [voltarParaTrilha, avancarParaProximaFase, salvarProgressoVitoria, gameData]);

  // 1. Detectar dispositivo mobile e orientação
  useEffect(() => {
    let jaNotificouInicial = false;

    const updateOrientation = () => {
      const userAgentMobile =
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
          navigator.userAgent || ""
        );
      const touchCapable =
        typeof window !== "undefined" &&
        ("ontouchstart" in window || navigator.maxTouchPoints > 0);
      const mobile =
        userAgentMobile || (touchCapable && window.innerWidth <= 1024);
      const portrait = window.innerHeight > window.innerWidth;

      setIsMobile(mobile);
      setIsPortrait(portrait);

      if (mobile && portrait && !jaNotificouInicial) {
        jaNotificouInicial = true;
        exibirToast("Modo horizontal ativado para celular");
      }

      if (!portrait) {
        setLandscapeInverted(false);
      }
    };

    updateOrientation();
    window.addEventListener("resize", updateOrientation);
    window.addEventListener("orientationchange", updateOrientation);
    document.addEventListener("fullscreenchange", updateOrientation);
    document.addEventListener("webkitfullscreenchange", updateOrientation);

    return () => {
      window.removeEventListener("resize", updateOrientation);
      window.removeEventListener("orientationchange", updateOrientation);
      document.removeEventListener("fullscreenchange", updateOrientation);
      document.removeEventListener("webkitfullscreenchange", updateOrientation);
      if (timeoutToastRef.current) clearTimeout(timeoutToastRef.current);
    };
  }, [exibirToast]);

  // 2. Carregamento e preparação completa dos dados da fase + trilha + tema + herói + skin
  useEffect(() => {
    let cancelled = false;

    async function carregarDadosFase() {
      setErro("");
      try {
        let currentFase: any = null;
        let resolvedTrilhaId = trilhaIdParam;

        // Carrega fase da API se o ID for válido
        if (
          faseIdParam &&
          isObjectIdOrUuid(faseIdParam) &&
          !faseIdParam.startsWith("trilha_")
        ) {
          currentFase = await buscarFasePorId(faseIdParam).catch(() => null);
          if (currentFase?.trilhaId) {
            resolvedTrilhaId = resolvedTrilhaId || currentFase.trilhaId;
          }
        } else if (faseIdParam.startsWith("trilha_")) {
          resolvedTrilhaId =
            resolvedTrilhaId || faseIdParam.replace(/^trilha_/, "");
        }

        // Busca trilha e fases da trilha se disponível
        let trilhaData: any = null;
        let fasesDaTrilha: any[] = [];

        if (resolvedTrilhaId && isObjectIdOrUuid(resolvedTrilhaId)) {
          const [trilhaRes, fasesRes] = await Promise.all([
            apiClient
              .get(API_ENDPOINTS.TRILHAS.POR_ID(resolvedTrilhaId))
              .then((r) => r.data)
              .catch(() => null),
            buscarFasesPorTrilha(resolvedTrilhaId).catch(() => []),
          ]);
          trilhaData = trilhaRes;
          fasesDaTrilha = Array.isArray(fasesRes) ? fasesRes : [];
        }

        if (!currentFase && fasesDaTrilha.length > 0) {
          currentFase = fasesDaTrilha[0];
        }

        // Detectar tema canônico da trilha
        const themeKey: ThemeKey = getTrilhaTheme(
          temaParam || trilhaData || currentFase || resolvedTrilhaId || faseIdParam
        );

        // Determinar índice da fase (0 a 3)
        let phaseIndex = 0;
        if (phaseParam !== null && phaseParam !== "") {
          const parsed = parseInt(phaseParam, 10);
          if (!isNaN(parsed) && parsed >= 0) {
            phaseIndex = parsed % 4;
          }
        } else if (modoParam === "boss_rush") {
          phaseIndex = 0;
        } else if (currentFase && fasesDaTrilha.length > 0) {
          const foundIdx = fasesDaTrilha.findIndex(
            (f) => f._id === currentFase._id
          );
          if (foundIdx >= 0) phaseIndex = foundIdx % 4;
        } else if (currentFase && typeof currentFase.ordem === "number") {
          phaseIndex = Math.max(0, (currentFase.ordem - 1) % 4);
        }

        const ordemFase = currentFase?.ordem || phaseIndex + 1;

        // Perguntas: prioridade para perguntas cadastradas na fase; fallback para banco temático
        let perguntasOriginais: any[] = [];
        if (
          currentFase &&
          Array.isArray(currentFase.perguntas) &&
          currentFase.perguntas.length > 0
        ) {
          perguntasOriginais = currentFase.perguntas;
        } else if (
          fasesDaTrilha.length > 0 &&
          Array.isArray(fasesDaTrilha[phaseIndex]?.perguntas) &&
          fasesDaTrilha[phaseIndex].perguntas.length > 0
        ) {
          perguntasOriginais = fasesDaTrilha[phaseIndex].perguntas;
        } else {
          perguntasOriginais = getThematicQuestions(themeKey, phaseIndex);
        }

        // Herói e skin do usuário (URL -> localStorage -> API/fase -> padrão)
        let storedHero = "";
        let storedSkin = "";
        if (typeof window !== "undefined" && window.localStorage) {
          try {
            storedHero = localStorage.getItem("estudemy_selected_hero") || "";
            storedSkin = localStorage.getItem("estudemy_hero_skin") || "";
          } catch {
            // ignore
          }
        }

        const personagemUsuario = normalizeHeroKey(
          personagemParam ||
            storedHero ||
            currentFase?.personagem_selecionado ||
            "samurai"
        );
        const skinUsuario = (
          skinParam ||
          storedSkin ||
          getDefaultSkinForHero(personagemUsuario)
        ).toLowerCase();

        // Embaralhar alternativas e manter índice correto sincronizado
        const perguntasTransformadas = perguntasOriginais.map((p: any) => {
          const enunciadoTexto =
            p.enunciado || p.pergunta || p.titulo || "Responda à questão:";
          const alternativasOriginais = Array.isArray(p.alternativas)
            ? [...p.alternativas]
            : [];

          let textoCorreto = "";
          if (
            typeof p.respostaCorreta === "number" &&
            alternativasOriginais[p.respostaCorreta] !== undefined
          ) {
            textoCorreto = alternativasOriginais[p.respostaCorreta];
          } else if (
            typeof p.respostaCorreta === "string" &&
            /^\d+$/.test(p.respostaCorreta.trim()) &&
            alternativasOriginais[parseInt(p.respostaCorreta.trim(), 10)] !==
              undefined
          ) {
            textoCorreto =
              alternativasOriginais[parseInt(p.respostaCorreta.trim(), 10)];
          } else if (
            typeof p.respostaCorreta === "string" &&
            alternativasOriginais.includes(p.respostaCorreta)
          ) {
            textoCorreto = p.respostaCorreta;
          } else if (
            typeof p.indiceRespostaCorreta === "number" &&
            alternativasOriginais[p.indiceRespostaCorreta] !== undefined
          ) {
            textoCorreto = alternativasOriginais[p.indiceRespostaCorreta];
          } else {
            textoCorreto = alternativasOriginais[0] || "";
          }

          const alternativasEmbaralhadas = [...alternativasOriginais];
          for (let i = alternativasEmbaralhadas.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [alternativasEmbaralhadas[i], alternativasEmbaralhadas[j]] = [
              alternativasEmbaralhadas[j],
              alternativasEmbaralhadas[i],
            ];
          }

          const idx = alternativasEmbaralhadas.findIndex(
            (alt) => alt === textoCorreto
          );
          const novoIndexCorreto = idx >= 0 ? idx : 0;

          return {
            ...p,
            enunciado: enunciadoTexto,
            alternativas: alternativasEmbaralhadas,
            respostaCorreta: textoCorreto,
            indiceRespostaCorreta: novoIndexCorreto,
            indiceRespostaCorrecta: novoIndexCorreto,
            respostaCorretaIndex: novoIndexCorreto,
            _T5: enunciadoTexto,
            _U5: alternativasEmbaralhadas,
            _V5: novoIndexCorreto,
          };
        });

        const perguntasFinais = [...perguntasTransformadas].sort(
          () => Math.random() - 0.5
        );

        const phaseIdFinal =
          currentFase?._id ||
          faseIdParam ||
          `fase_${resolvedTrilhaId || themeKey}_${phaseIndex + 1}`;
        const trilhaTituloFinal =
          trilhaData?.titulo || `Trilha ${themeKey.replace("_", " ").toUpperCase()}`;

        const prepared: PreparedGameData = {
          faseId: phaseIdFinal,
          trilhaId: resolvedTrilhaId || themeKey,
          trilhaTitulo: trilhaTituloFinal,
          trilhaTema: themeKey,
          cenario: themeKey,
          ordem: ordemFase,
          phaseIndex,
          totalPhasesInTrail: Math.max(1, fasesDaTrilha.length || 4),
          fasesDaTrilha: fasesDaTrilha.map((f) => ({
            _id: f._id,
            titulo: f.titulo,
            ordem: f.ordem,
            perguntas: f.perguntas || [],
          })),
          titulo: currentFase?.titulo || trilhaTituloFinal,
          modoJogo: modoParam,
          personagem_selecionado: personagemUsuario,
          skin_selecionada: skinUsuario,
          perguntas: perguntasFinais,
          dificuldade: trilhaData?.dificuldade,
          _q5: phaseIdFinal,
          _s5: trilhaTituloFinal,
          _u5: personagemUsuario,
          _D5: themeKey,
          _M5: perguntasFinais,
        };

        if (cancelled) return;

        if (typeof window !== "undefined") {
          (window as any).gameData = prepared;
          try {
            sessionStorage.setItem("estudemy_game_data", JSON.stringify(prepared));
            localStorage.setItem("estudemy_game_data", JSON.stringify(prepared));
          } catch {
            // ignore
          }
        }

        setGameData(prepared);
        setFaseCarregada(true);
      } catch (err: any) {
        if (cancelled) return;
        console.error("Erro ao carregar dados da fase:", err);
        setErro(
          err?.message ||
            "Erro ao carregar os dados da fase. Verifique sua conexão."
        );
      }
    }

    void carregarDadosFase();
    return () => {
      cancelled = true;
    };
  }, [
    faseIdParam,
    trilhaIdParam,
    modoParam,
    phaseParam,
    temaParam,
    personagemParam,
    skinParam,
  ]);

  const tentarNovamente = () => {
    setFimDeJogo(null);
    setIframeKey(Date.now());
  };

  const togglePortraitRotate = () => {
    setIsPortraitRotated((prev) => {
      const novo = !prev;
      exibirToast(
        novo ? "Modo horizontal ativado" : "Modo normal (Retrato) ativado"
      );
      return novo;
    });
  };

  const togglePortraitInvert = () => {
    setPortraitAngle((prev) => {
      const novo = prev === 90 ? 270 : 90;
      exibirToast(`Rotação invertida (${novo}°)`);
      return novo;
    });
  };

  const toggleLandscapeInvert = () => {
    setLandscapeInverted((prev) => {
      const novo = !prev;
      exibirToast(
        novo ? "Orientação invertida (180°)" : "Orientação normal (0°)"
      );
      return novo;
    });
  };

  // Sincroniza estado de tela cheia com o botão dentro do frame do jogo
  useEffect(() => {
    const syncFullscreen = () => {
      const isFs = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement
      );
      try {
        iframeRef.current?.contentWindow?.postMessage(
          { type: "FULLSCREEN_STATE", active: isFs },
          "*"
        );
      } catch {
        // ignore
      }
    };
    document.addEventListener("fullscreenchange", syncFullscreen);
    document.addEventListener("webkitfullscreenchange", syncFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreen);
      document.removeEventListener("webkitfullscreenchange", syncFullscreen);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        } else if ((document.documentElement as any).webkitRequestFullscreen) {
          await (document.documentElement as any).webkitRequestFullscreen();
        }
        const screenAny = window.screen as any;
        if (screenAny?.orientation?.lock) {
          try {
            await screenAny.orientation.lock("landscape");
          } catch {
            // ignore
          }
        }
        exibirToast("Tela cheia ativada");
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        }
        const screenAny = window.screen as any;
        if (screenAny?.orientation?.unlock) {
          try {
            screenAny.orientation.unlock();
          } catch {
            // ignore
          }
        }
        exibirToast("Saiu da tela cheia");
      }
    } catch (e) {
      console.warn("Fullscreen toggle error:", e);
    }
  }, [exibirToast]);

  const getContainerStyle = (): React.CSSProperties => {
    if (isMobile && isPortrait && isPortraitRotated) {
      return {
        position: "fixed",
        top: "50%",
        left: "50%",
        width: "min(98dvh, calc(98dvw * 16 / 9))",
        height: "min(98dvw, calc(98dvh * 9 / 16))",
        transform: `translate(-50%, -50%) rotate(${portraitAngle}deg)`,
        transformOrigin: "center center",
      };
    }

    if (isMobile && !isPortrait && landscapeInverted) {
      return {
        width: "min(98vw, calc(98vh * 16 / 9))",
        height: "min(98vh, calc(98vw * 9 / 16))",
        transform: "rotate(180deg)",
        transformOrigin: "center center",
      };
    }

    return {
      width: "min(98vw, calc(98vh * 16 / 9))",
      height: "min(98vh, calc(98vw * 9 / 16))",
      transform: "none",
    };
  };

  const podeExibirJogo = faseCarregada && splashCompleta && !!gameData;
  const activeTema = gameData?.trilhaTema || "castelo";
  const activePhase = gameData?.phaseIndex || 0;
  const activeModo = gameData?.modoJogo || modoParam;
  const activeChar = gameData?.personagem_selecionado || "samurai";
  const activeSkin = gameData?.skin_selecionada || getDefaultSkinForHero(activeChar);
  const isMundoAberto = activeModo === "mundo_aberto";

  const gameIframeSrc = isMundoAberto
    ? `/game-pi/mundo_aberto.html?t=${iframeKey}&tema=${encodeURIComponent(
        activeTema
      )}&personagem=${encodeURIComponent(activeChar)}&skin=${encodeURIComponent(
        activeSkin
      )}`
    : `/game-pi/index.html?t=${iframeKey}&tema=${encodeURIComponent(
        activeTema
      )}&phase=${activePhase}&modo=${encodeURIComponent(
        activeModo
      )}&personagem=${encodeURIComponent(activeChar)}&skin=${encodeURIComponent(
        activeSkin
      )}`;

  if (erro) {
    return (
      <div className="fixed inset-0 flex flex-col items-center justify-center bg-[#f3f4f6] dark:bg-[#121212] p-6 text-center z-50 transition-colors">
        <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-red-500/30 rounded-2xl p-6 shadow-2xl">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-500 text-3xl font-bold">
            !
          </div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            Não foi possível carregar a fase
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">{erro}</p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => window.location.reload()}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition-colors shadow-lg shadow-blue-500/25 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Tentar Novamente
            </button>
            <button
              onClick={voltarParaTrilha}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-200 hover:bg-gray-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-800 dark:text-gray-200 rounded-xl font-medium transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar à Trilha
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#090a0f] flex items-center justify-center overflow-hidden m-0 p-0 w-full h-full select-none">
      {/* 1. SplashScreen */}
      <AnimatePresence>
        {!podeExibirJogo && (
          <SplashScreen
            onComplete={() => setSplashCompleta(true)}
            mensagem={
              faseCarregada ? "INICIANDO JOGO..." : "CARREGANDO DADOS DA FASE..."
            }
          />
        )}
      </AnimatePresence>

      {/* 2. Container do Jogo 16:9 */}
      <div
        ref={containerRef}
        className="transition-all duration-300 relative flex items-center justify-center"
        style={getContainerStyle()}
      >
        <div className="w-full h-full rounded-2xl overflow-hidden border border-zinc-700/60 dark:border-zinc-800 shadow-[0_0_50px_rgba(0,0,0,0.8)] bg-black relative">
          {podeExibirJogo && (
            <iframe
              ref={iframeRef}
              key={`${iframeKey}-${gameIframeSrc}`}
              src={gameIframeSrc}
              className="w-full h-full border-none m-0 p-0 outline-none block"
              title="EstudeMy RPG Engine V4"
              allow="autoplay; fullscreen; keyboard; orientation"
              style={{ display: "block", width: "100%", height: "100%" }}
            />
          )}
        </div>
      </div>

      {/* 3. Controles auxiliares exclusivos para rotação em dispositivos móveis */}
      {isMobile && podeExibirJogo && !fimDeJogo && (
        <div className="fixed bottom-3 right-3 z-[9000] flex items-center gap-2 pointer-events-auto">
          {isPortrait ? (
            <>
              <button
                onClick={togglePortraitRotate}
                aria-label={
                  isPortraitRotated
                    ? "Voltar ao Modo Retrato Normal"
                    : "Girar para Modo Horizontal"
                }
                title={
                  isPortraitRotated
                    ? "Voltar ao Modo Retrato Normal (0°)"
                    : "Girar para Modo Horizontal"
                }
                className={`p-2 rounded-lg border backdrop-blur-md shadow-lg active:scale-95 transition-all cursor-pointer ${
                  isPortraitRotated
                    ? "bg-slate-900/90 hover:bg-slate-800 text-sky-300 border-sky-400/50"
                    : "bg-slate-900/80 hover:bg-slate-800 text-slate-200 border-white/20"
                }`}
              >
                <RotateCcw
                  className={`w-4 h-4 transition-transform ${
                    isPortraitRotated ? "rotate-90" : ""
                  }`}
                />
              </button>

              {isPortraitRotated && (
                <button
                  onClick={togglePortraitInvert}
                  aria-label="Inverter Lado da Rotação"
                  title="Inverter Lado (90° ↔ 270°)"
                  className="p-2 rounded-lg bg-slate-900/85 hover:bg-slate-800 text-slate-200 border border-white/20 backdrop-blur-md shadow-lg active:scale-95 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              )}
            </>
          ) : (
            <button
              onClick={toggleLandscapeInvert}
              aria-label="Inverter Orientação"
              title="Inverter Orientação (180°)"
              className={`p-2 rounded-lg border backdrop-blur-md shadow-lg active:scale-95 transition-all cursor-pointer ${
                landscapeInverted
                  ? "bg-amber-900/85 hover:bg-amber-800 text-amber-200 border-amber-400/50"
                  : "bg-slate-900/85 hover:bg-slate-800 text-slate-200 border-white/20"
              }`}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* 4. Modal de Vitória */}
      <AnimatePresence>
        {fimDeJogo === "vitoria" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.85, y: 20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="max-w-md w-full bg-gradient-to-b from-zinc-900 via-zinc-900 to-black border border-amber-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-[0_0_60px_rgba(245,158,11,0.25)] relative overflow-hidden"
            >
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col items-center">
                <div className="w-20 h-20 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-5 shadow-inner">
                  <Trophy className="w-10 h-10 text-amber-400 drop-shadow-[0_0_12px_rgba(245,158,11,0.6)]" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-3">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {gameData?.titulo
                      ? `FASE: ${gameData.titulo.toUpperCase()}`
                      : "FASE CONCLUÍDA"}
                  </span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2 tracking-tight">
                  Vitória Épica!
                </h2>

                <p className="text-sm text-zinc-400 mb-6 max-w-xs leading-relaxed">
                  Você derrotou o adversário, provou seu domínio no conteúdo e avançou na sua jornada!
                </p>

                <div className="w-full bg-zinc-800/60 border border-zinc-700/60 rounded-2xl py-3 px-4 mb-6 flex items-center justify-around">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                    <span className="text-sm text-zinc-300 font-medium">
                      Recompensa
                    </span>
                  </div>
                  <span className="text-lg font-bold text-amber-400">
                    {isMundoAberto ? "0 XP (Modo Livre)" : "+100 XP"}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5 w-full">
                  <button
                    onClick={() => avancarParaProximaFase()}
                    disabled={salvandoProgresso}
                    className="w-full flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold text-base shadow-lg shadow-amber-500/25 active:scale-98 transition-all cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {salvandoProgresso
                        ? "Salvando..."
                        : temProximaFase
                        ? "Avançar para Próxima Fase"
                        : "Finalizar Trilha"}
                    </span>
                    <ArrowRight className="w-5 h-5" />
                  </button>

                  <button
                    onClick={voltarParaTrilha}
                    className="w-full py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-sm font-semibold transition cursor-pointer"
                  >
                    Voltar para a Trilha
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 5. Modal de Derrota */}
      <AnimatePresence>
        {fimDeJogo === "derrota" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
          >
            <motion.div
              initial={{ scale: 0.85, y: 20, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.85, y: 20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              className="max-w-md w-full bg-gradient-to-b from-zinc-900 via-zinc-900 to-black border border-red-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-[0_0_60px_rgba(239,68,68,0.25)] relative overflow-hidden"
            >
              <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-48 h-48 bg-red-500/20 rounded-full blur-3xl pointer-events-none" />

              <div className="relative z-10 flex flex-col items-center">
                <div className="w-20 h-20 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mb-5 shadow-inner">
                  <Sword className="w-10 h-10 text-red-400 drop-shadow-[0_0_12px_rgba(239,68,68,0.6)]" />
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 text-xs font-semibold mb-3">
                  <span>COMBATE ENCERRADO</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-2 tracking-tight">
                  O Herói Caiu em Batalha
                </h2>

                <p className="text-sm text-zinc-400 mb-6 max-w-xs leading-relaxed">
                  Não desanime! Toda derrota é apenas mais um passo para o aprendizado e a maestria.
                </p>

                <div className="flex flex-col sm:flex-row gap-3 w-full">
                  <button
                    onClick={tentarNovamente}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-lg shadow-blue-500/25 active:scale-98 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Tentar Novamente</span>
                  </button>

                  <button
                    onClick={voltarParaTrilha}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700/80 font-semibold text-sm active:scale-98 transition-all cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Voltar para Estudar</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 6. Modal Guia do Jogo & Oráculo IA */}
      <GameGuideModal
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        initialTab="game"
      />

      {/* 7. Toast */}
      <AnimatePresence>
        {toastMensagem && podeExibirJogo && !fimDeJogo && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[9000] pointer-events-none"
          >
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/85 border border-white/25 text-white text-xs font-medium shadow-2xl backdrop-blur-md">
              <Smartphone className="w-3.5 h-3.5 text-blue-400" />
              <span>{toastMensagem}</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function GamePage() {
  return (
    <PageWrapper
      title="Estude.My - Game"
      description="Tela de jogo da plataforma de aprendizado gamificado Estude.My"
    >
      <Suspense
        fallback={
          <div className="fixed inset-0 flex items-center justify-center bg-[#090a0f] text-white text-xl font-bold">
            Iniciando o jogo...
          </div>
        }
      >
        <GameComponent />
      </Suspense>
    </PageWrapper>
  );
}
