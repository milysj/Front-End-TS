"use client";
import React, { useState, useRef, useLayoutEffect, useEffect } from "react";
import {
  BookText,
  ArrowUp,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  HelpCircle,
  Sparkles,
  Trophy,
  Swords,
  Zap,
  Shield,
  Compass,
  Play,
  Lock,
  Globe,
  DollarSign,
  Gift,
  Key,
  Copy,
  Check,
  QrCode,
  CreditCard,
  Percent,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { motion, AnimatePresence, useAnimation } from "framer-motion";
import SplashScreen from "@/app/components/game/SplashScreen";
import GameGuideModal from "@/app/components/game/GameGuideModal";
import QRCodeModal from "@/app/components/trilha/QRCodeModal";
import CheckoutModal from "@/app/components/trilha/CheckoutModal";
import NPSForm from "@/app/components/NPSForm";
import {
  buscarFasesPorTrilha,
  buscarFasePorId,
} from "@/app/services/faseService";
import { useLanguage } from "@/app/contexts/LanguageContext";
import apiClient from "@/app/services/api";
import { API_ENDPOINTS } from "@/app/config/api.config";
import { GAME_MODES_CONFIG } from "@/game/data/gameModesData";
import { GameModeId } from "@/game/types";
import {
  copyToClipboard,
  getDeterministicTrailCode,
  getOrGenerateTrailAccessCode,
  isTrailUnlocked,
  isTrilhaPaga,
  isTrilhaPrivada,
  validateAndUnlockTrail,
} from "@/app/services/trilhaAcessoService";
import {
  calcularSplit,
  isTrilhaComprada,
} from "@/app/services/pagamentoService";

interface Fase {
  _id: string;
  titulo: string;
  descricao: string;
  ordem: number;
  perguntas?: any[];
  conteudo?: string;
  tipo?: "conteudo" | "perguntas";
}

interface TrilhasProps {
  trilhaId?: string;
  accessCode?: string;
}

function TooltipDescricao({
  fase,
  onStart,
  isLocked,
  isCompletada,
  mensagemBloqueio,
}: {
  fase: Fase;
  onStart: () => void;
  isLocked: boolean;
  isCompletada?: boolean;
  mensagemBloqueio?: string;
}) {
  const { t } = useLanguage();
  
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, y: 10 }}
      animate={{ opacity: 1, scale: [0.8, 1.05, 1], y: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: 10 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      onClick={(e) => e.stopPropagation()}
      className="absolute -bottom-36 left-1/2 -translate-x-1/2 w-64 bg-[var(--bg-card)] rounded-2xl shadow-2xl text-[var(--text-primary)] p-4 z-50 border border-[var(--border-color)] transition-colors duration-300"
      style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)', borderColor: 'var(--border-color)' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <p className="font-bold text-lg">{t("trail.description")}</p>
        {fase.perguntas && fase.perguntas.length > 0 ? (
          <span className="flex items-center gap-1 px-2 py-1 bg-purple-500/20 text-purple-300 rounded text-xs font-semibold">
            <HelpCircle size={12} />
            Quiz
          </span>
        ) : fase.conteudo || fase.tipo === "conteudo" ? (
          <span className="flex items-center gap-1 px-2 py-1 bg-blue-500/20 text-blue-300 rounded text-xs font-semibold">
            <BookOpen size={12} />
            Conteúdo
          </span>
        ) : null}
      </div>
      <p className="text-sm opacity-90 mb-2">{fase.titulo}</p>
      <p className="text-xs opacity-75 mb-3 text-[var(--text-secondary)]">
        {fase.descricao || t("trail.noDescription")}
      </p>
      {isCompletada && (
        <p className="text-xs opacity-90 mb-2 text-green-400 dark:text-green-300 font-semibold">
          ✓ {t("trail.completed")}
        </p>
      )}
      {isLocked && mensagemBloqueio && (
        <p className="text-xs opacity-90 mb-2 text-yellow-500 dark:text-yellow-400 italic">
          {mensagemBloqueio}
        </p>
      )}
      <button
        onClick={!isLocked ? onStart : undefined}
        disabled={isLocked}
        className={`w-full py-2 rounded-xl shadow-md font-bold transition-all 
          ${
            isLocked
              ? "bg-gray-400 dark:bg-gray-600 text-[var(--text-muted)] cursor-not-allowed"
              : isCompletada
              ? "bg-green-400 dark:bg-green-500 text-white hover:scale-105 active:scale-95"
              : "bg-[var(--bg-input)] text-blue-600 dark:text-blue-400 hover:scale-105 active:scale-95"
          }`}
        style={isLocked ? {} : isCompletada ? {} : { backgroundColor: 'var(--bg-input)' }}
      >
        {isLocked 
          ? t("trail.locked")
          : isCompletada 
          ? t("trail.review")
          : t("trail.start")}
      </button>
    </motion.div>
  );
}

export default function Trilhas({ trilhaId, accessCode }: TrilhasProps) {
  const { t } = useLanguage();
  const [fases, setFases] = useState<Fase[]>([]);
  const [trilha, setTrilha] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tooltipIndex, setTooltipIndex] = useState<number | null>(null);
  const [characterPos, setCharacterPos] = useState({ x: 0, y: 0 });
  const [characterFacingRight, setCharacterFacingRight] = useState(true);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [trilhaSalva, setTrilhaSalva] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [progressoFases, setProgressoFases] = useState<Map<string, boolean>>(new Map());
  const [personagemUsuario, setPersonagemUsuario] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<{
    _id?: string;
    id?: string;
    nome?: string;
    email?: string;
    tipoUsuario?: string;
  } | null>(null);
  const [mostrarSplash, setMostrarSplash] = useState(false);
  const [urlParaRedirecionar, setUrlParaRedirecionar] = useState<string | null>(null);
  const [mostrarNPS, setMostrarNPS] = useState(false);
  const [mostrarGuia, setMostrarGuia] = useState(false);
  const [selectedMode, setSelectedMode] = useState<GameModeId>("campanha");
  const [towerRecord, setTowerRecord] = useState<number>(1);
  const [speedrunConcluidas, setSpeedrunConcluidas] = useState<string[]>([]);
  const [bossRushConcluidas, setBossRushConcluidas] = useState<string[]>([]);

  // Estados de Trilhas Privadas e Pagamento (espelhando Mobile)
  const [isUnlocked, setIsUnlocked] = useState(true);
  const [isPurchased, setIsPurchased] = useState(false);
  const [studentCodeInput, setStudentCodeInput] = useState("");
  const [studentCodeError, setStudentCodeError] = useState<string | null>(null);
  const [teacherCodeCopied, setTeacherCodeCopied] = useState(false);
  const [qrModalVisible, setQrModalVisible] = useState(false);
  const [checkoutModalVisible, setCheckoutModalVisible] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<"PIX" | "CARTAO">("PIX");

  useEffect(() => {
    if (typeof window === "undefined" || !window.localStorage) return;
    try {
      const rec = parseInt(localStorage.getItem("estudemy_tower_record") || "1", 10);
      if (!isNaN(rec) && rec > 0) setTowerRecord(rec);
      const tid = trilhaId || trilha?._id;
      if (tid) {
        const sr = localStorage.getItem(`estudemy_progresso_speedrun_${tid}`);
        if (sr) {
          const parsed = JSON.parse(sr);
          if (Array.isArray(parsed)) setSpeedrunConcluidas(parsed);
        }
        const br = localStorage.getItem(`estudemy_progresso_boss_rush_${tid}`);
        if (br) {
          const parsed = JSON.parse(br);
          if (Array.isArray(parsed)) setBossRushConcluidas(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, [trilhaId, trilha?._id, selectedMode]);

  const handleIniciarModo = (modo: GameModeId) => {
    const tid = trilhaId || trilha?._id || "";
    let targetPhase = 0;
    let targetFase = "";

    if (modo === "boss_rush") {
      const idx = fases.findIndex((f) => !bossRushConcluidas.includes(f._id));
      targetPhase = idx >= 0 ? idx % 4 : 0;
      targetFase = fases[targetPhase]?._id || `boss_fase_${targetPhase + 1}`;
    } else if (modo === "speedrun") {
      const idx = fases.findIndex((f) => !speedrunConcluidas.includes(f._id));
      targetPhase = idx >= 0 ? idx % 4 : 0;
      targetFase = fases[targetPhase]?._id || (tid ? `trilha_${tid}` : "speedrun_1");
    } else {
      const idx = fases.findIndex((f) => !progressoFases.get(f._id));
      targetPhase = idx >= 0 ? idx % 4 : 0;
      targetFase = fases[targetPhase]?._id || (tid ? `trilha_${tid}` : "fase_1");
    }

    const params = new URLSearchParams();
    params.set("faseId", targetFase);
    if (tid) params.set("trilhaId", tid);
    params.set("modo", modo);
    params.set("phase", String(targetPhase));
    window.location.href = `/game?${params.toString()}`;
  };

  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tracksRef = useRef<HTMLDivElement | null>(null);
  const characterRef = useRef<HTMLDivElement | null>(null);

  const controls = useAnimation();

  // Carregar personagem do usuário
  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();

    const carregarPersonagem = async () => {
      try {
        const userRes = await apiClient.get(
          API_ENDPOINTS.USERS.ME,
          { signal: abortController.signal }
        );

        if (!isMounted) return;

        if (isMounted && userRes.data) {
          setCurrentUser(userRes.data);
          if (userRes.data?.personagem) {
            setPersonagemUsuario(userRes.data.personagem);
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (!isMounted) return;
        console.error("Erro ao carregar personagem do usuário:", error);
      }
    };

    carregarPersonagem();

    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, []);

  // Verificar se deve mostrar o formulário NPS
  useEffect(() => {
    const verificarMostrarNPS = () => {
      // Verificar se o usuário já respondeu ou pulou recentemente
      const ultimaResposta = localStorage.getItem("nps_ultima_resposta");
      const ultimoPulo = localStorage.getItem("nps_ultimo_pulo");
      
      // Se já respondeu ou pulou nas últimas 7 dias, não mostrar
      const seteDiasAtras = Date.now() - (7 * 24 * 60 * 60 * 1000);
      if (ultimaResposta && new Date(ultimaResposta).getTime() > seteDiasAtras) {
        return;
      }
      if (ultimoPulo && new Date(ultimoPulo).getTime() > seteDiasAtras) {
        return;
      }
      
      // Contar quantas vezes o usuário jogou
      const partidasJogadas = parseInt(localStorage.getItem("partidas_jogadas") || "0", 10);
      
      // Mostrar após 3 partidas ou mais
      if (partidasJogadas >= 3) {
        // Verificar se acabou de voltar do jogo (verificar timestamp da última partida)
        const ultimaPartidaTimestamp = localStorage.getItem("ultima_partida_timestamp");
        const agora = Date.now();
        const cincoMinutosAtras = agora - (5 * 60 * 1000); // 5 minutos
        
        // Verificar também pelo referrer (se ainda estiver disponível)
        const veioDoJogo = (ultimaPartidaTimestamp && parseInt(ultimaPartidaTimestamp, 10) > cincoMinutosAtras) ||
                          document.referrer.includes("/game");
        
        if (veioDoJogo) {
          // Aguardar um pouco para a página carregar completamente
          setTimeout(() => {
            setMostrarNPS(true);
            // Limpar timestamp para não mostrar novamente imediatamente
            localStorage.removeItem("ultima_partida_timestamp");
          }, 1500);
        }
      }
    };

    // Verificar quando a página carregar
    const timeoutId = setTimeout(() => {
      verificarMostrarNPS();
    }, 500);
    
    // Verificar quando a página receber foco (voltar do jogo)
    const handleFocus = () => {
      setTimeout(() => {
        verificarMostrarNPS();
      }, 500);
    };

    window.addEventListener("focus", handleFocus);
    
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  // Recarregar progresso quando a página voltar do jogo
  useEffect(() => {
    const handleFocus = () => {
      if (trilhaId && fases.length > 0) {
        // Recarregar progresso quando a página receber foco (voltar do jogo)
        const recarregarProgresso = async () => {
          try {
            const progressoRes = await apiClient.get(
              API_ENDPOINTS.PROGRESSO.TRILHA(trilhaId)
            );
            const progressoData = progressoRes.data;
            const progressoMap = new Map<string, boolean>();
            
            if (progressoData?.progresso) {
              Object.entries(progressoData.progresso).forEach(([faseId, completado]) => {
                progressoMap.set(faseId, completado === true);
              });
            }
            
            setProgressoFases(progressoMap);
          } catch (error) {
            console.error("Erro ao recarregar progresso:", error);
          }
        };
        
        recarregarProgresso();
      }
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [trilhaId, fases.length]);

  // Carregar fases da trilha
  useEffect(() => {
    if (!trilhaId) {
      setLoading(false);
      return;
    }

    let isMounted = true;
    const abortController = new AbortController();

    const carregarDados = async () => {
      try {
        // Verificar se a trilha está salva ANTES de carregar outros dados
        if (trilhaId && isMounted) {
          try {
            const salvaRes = await apiClient.get(
              API_ENDPOINTS.LICOES_SALVAS.VERIFICAR(trilhaId),
              { signal: abortController.signal }
            );
            if (!isMounted) return;
            
            if (isMounted) {
              setTrilhaSalva(!!salvaRes.data?.salva);
            }
          } catch (error) {
            if (error instanceof Error && error.name === "AbortError") return;
            if (!isMounted) return;
            console.error("Erro ao verificar se trilha está salva:", error);
            if (isMounted) {
              setTrilhaSalva(false);
            }
          }
        }

        if (!isMounted) return;

        // Buscar informações da trilha usando o serviço centralizado
        try {
          const trilhaRes = await apiClient.get(
            API_ENDPOINTS.TRILHAS.POR_ID(trilhaId),
            { signal: abortController.signal }
          );

          if (!isMounted) return;

          if (isMounted) {
            setTrilha(trilhaRes.data);
          }
        } catch (error: any) {
          if (error instanceof Error && error.name === "AbortError") return;
          if (!isMounted) return;
          
          // Se for erro 404, a trilha não existe - não é um erro crítico
          if (error.response?.status === 404) {
            console.warn("Trilha não encontrada:", trilhaId);
            // Continuar mesmo sem os dados da trilha - as fases podem ser carregadas
          } else {
            console.error("Erro ao buscar trilha:", error);
          }
        }

        // Buscar fases
        const fasesData = await buscarFasesPorTrilha(trilhaId);
        const fasesOrdenadas = fasesData.sort(
          (a: Fase, b: Fase) => a.ordem - b.ordem
        );
        setFases(fasesOrdenadas);

        // Buscar progresso de todas as fases de uma vez (otimizado)
        if (fasesOrdenadas.length > 0 && isMounted) {
          try {
            const progressoRes = await apiClient.get(
              API_ENDPOINTS.PROGRESSO.TRILHA(trilhaId),
              { signal: abortController.signal }
            );
            
            if (!isMounted) return;
            
            const progressoData = progressoRes.data;
            const progressoMap = new Map<string, boolean>();
            
            // Converter o objeto de progresso em Map
            if (progressoData?.progresso) {
              Object.entries(progressoData.progresso).forEach(([faseId, completado]) => {
                progressoMap.set(faseId, completado === true);
              });
            }
            
            console.log("Progresso carregado:", progressoMap);
            
            if (isMounted) {
              setProgressoFases(progressoMap);
            }
          } catch (error) {
            if (error instanceof Error && error.name === "AbortError") return;
            if (!isMounted) return;
            console.error("Erro ao buscar progresso da trilha:", error);
            if (isMounted) {
              setProgressoFases(new Map());
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (!isMounted) return;
        console.error("Erro ao carregar fases:", error);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    carregarDados();

    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, [trilhaId]);

  // Função para mover o personagem
  const moveCharacter = async (index: number) => {
    if (fases.length === 0) return;

    const btn = buttonRefs.current[index];
    const container = tracksRef.current;
    if (!btn || !container) return;

    const btnRect = btn.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();
    const charRect = characterRef.current?.getBoundingClientRect();

    const charW = charRect?.width ?? 40;
    const charH = charRect?.height ?? 40;

    const isLeft = index % 2 === 0;
    const margin = 6;

    // Virar personagem para o lado correto
    setCharacterFacingRight(!isLeft);

    const btnLeftRel = btnRect.left - containerRect.left;
    const btnRightRel = btnRect.right - containerRect.left;
    const btnTopRel = btnRect.top - containerRect.top;

    const x = isLeft ? btnLeftRel - charW - margin : btnRightRel + margin;
    const y = btnTopRel + btnRect.height / 2 - charH / 2;

    // animação de pulo antes de mover
    await controls.start({
      y: characterPos.y - 20,
      transition: { duration: 0.15 },
    });
    await controls.start({
      x,
      y,
      transition: { type: "spring", stiffness: 200, damping: 20 },
    });
    setCharacterPos({ x, y });
  };

  // Posição inicial: mover para a primeira fase quando fases carregarem
  useLayoutEffect(() => {
    if (fases.length > 0) {
      // Mover imediatamente para a primeira fase enquanto espera o progresso
      moveCharacter(0);
    }
  }, [fases.length]);

  // Atualizar posição quando o progresso for carregado
  useEffect(() => {
    if (fases.length === 0) return;

    // Usar requestAnimationFrame para garantir que o DOM está atualizado
    const rafId = requestAnimationFrame(() => {
      // Aguardar um pouco para garantir que os botões estão renderizados
      setTimeout(async () => {
        // Se tem progresso carregado, calcular baseado nele
        if (progressoFases.size > 0) {
          // Encontrar a última fase concluída em sequência
          let ultimaFaseConcluidaIndex = -1;
          
          for (let i = 0; i < fases.length; i++) {
            const faseCompletada = progressoFases.get(fases[i]._id);
            if (faseCompletada) {
              ultimaFaseConcluidaIndex = i;
            } else {
              // Se encontrou uma fase não concluída, para aqui
              break;
            }
          }
          
          // Mover para a próxima fase disponível (última concluída + 1)
          const faseAtualIndex = ultimaFaseConcluidaIndex + 1;
          
          // Se todas as fases foram concluídas, ficar na última
          const indexFinal = faseAtualIndex >= fases.length ? fases.length - 1 : faseAtualIndex;
          
          await moveCharacter(indexFinal);
        }
        // Se não tem progresso, já está na primeira fase (movido pelo useLayoutEffect)
      }, 50); // Delay reduzido para resposta mais rápida
    });
    
    return () => cancelAnimationFrame(rafId);
  }, [progressoFases.size, fases.length]);

  // Mostrar botão voltar ao topo
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Atualizar progresso quando a página ganha foco (usuário volta após completar fase)
  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();

    const handleFocus = async () => {
      if (!trilhaId || fases.length === 0 || !isMounted) return;
      
      try {
        const progressoRes = await apiClient.get(
          API_ENDPOINTS.PROGRESSO.TRILHA(trilhaId),
          { signal: abortController.signal }
        );

        if (!isMounted) return;

        const progressoData = progressoRes.data;
        const progressoMap = new Map<string, boolean>();
        
        // Converter o objeto de progresso em Map
        if (progressoData?.progresso) {
          Object.entries(progressoData.progresso).forEach(([faseId, completado]) => {
            progressoMap.set(faseId, completado === true);
          });
        }
        
        if (isMounted) {
          setProgressoFases(progressoMap);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (!isMounted) return;
        console.error("Erro ao atualizar progresso:", error);
      }
    };

    window.addEventListener("focus", handleFocus);
    return () => {
      isMounted = false;
      abortController.abort();
      window.removeEventListener("focus", handleFocus);
    };
  }, [trilhaId, fases]);

  const handleButtonClick = (index: number) => {
    setTooltipIndex(index);
    moveCharacter(index);
  };

  const handleStart = async (faseId: string) => {
    // Fechar o modal de descrição imediatamente
    setTooltipIndex(null);
    
    try {
      // Primeiro, verificar se a fase já está carregada no estado
      const faseExistente = fases.find(f => f._id === faseId);
      
      // Se a fase já está carregada e é de conteúdo, redirecionar imediatamente
      if (faseExistente && (faseExistente.tipo === "conteudo" || (!faseExistente.perguntas || faseExistente.perguntas.length === 0) && faseExistente.conteudo)) {
        const urlDestino = `/conteudo?faseId=${faseId}${trilhaId ? `&trilhaId=${trilhaId}` : ''}`;
        window.location.href = urlDestino;
        return;
      }
      
      // Se não encontrou no estado, buscar da API
      const faseData = await buscarFasePorId(faseId) as Fase;
      
      // Verificar se é fase de conteúdo (por tipo ou por não ter perguntas mas ter conteúdo)
      const isFaseConteudo = faseData.tipo === "conteudo" || 
                            ((!faseData.perguntas || faseData.perguntas.length === 0) && 
                             faseData.conteudo && 
                             faseData.conteudo.trim().length > 0);
      
      if (isFaseConteudo) {
        const urlDestino = `/conteudo?faseId=${faseId}${trilhaId ? `&trilhaId=${trilhaId}` : ''}`;
        window.location.href = urlDestino;
        return;
      }
      
      // Incrementar contador de partidas jogadas apenas para fases de perguntas
      const partidasAtuais = parseInt(localStorage.getItem("partidas_jogadas") || "0", 10);
      localStorage.setItem("partidas_jogadas", (partidasAtuais + 1).toString());
      
      // Verificar se a fase já foi completada
      let faseCompletada = false;
      try {
        const progressoRes = await apiClient.get(
          API_ENDPOINTS.PROGRESSO.VERIFICAR(faseId)
        );

        faseCompletada = progressoRes.data?.completado || false;
      } catch (error) {
        console.error("Erro ao verificar progresso:", error);
      }

      // Redirecionar para o game com trilhaId, modo e phase (fases de perguntas)
      const faseIdx = Math.max(0, fases.findIndex((f) => f._id === faseId));
      const urlDestino = `/game?faseId=${faseId}${trilhaId ? `&trilhaId=${trilhaId}` : ''}&modo=${selectedMode}&phase=${faseIdx % 4}`;
      console.log("Redirecionando para o game:", urlDestino);
      window.location.href = urlDestino;
      return;
    } catch (error) {
      console.error("Erro ao verificar tipo da fase:", error);
      
      // Em caso de erro, verificar se a fase está no estado local
      const faseExistente = fases.find(f => f._id === faseId);
      if (faseExistente && (faseExistente.tipo === "conteudo" || (!faseExistente.perguntas || faseExistente.perguntas.length === 0) && faseExistente.conteudo)) {
        const urlDestino = `/conteudo?faseId=${faseId}${trilhaId ? `&trilhaId=${trilhaId}` : ''}`;
        window.location.href = urlDestino;
        return;
      }
      
      // Se não conseguir determinar, assumir que é fase de perguntas (comportamento padrão)
      const faseIdx = Math.max(0, fases.findIndex((f) => f._id === faseId));
      const urlDestino = `/game?faseId=${faseId}${trilhaId ? `&trilhaId=${trilhaId}` : ''}&modo=${selectedMode}&phase=${faseIdx % 4}`;
      window.location.href = urlDestino;
      return;
    }
  };

  const handleSplashComplete = () => {
    setMostrarSplash(false);
    if (urlParaRedirecionar) {
      window.location.href = urlParaRedirecionar;
    }
  };

  const handleSalvarTrilha = async () => {
    // Usar trilhaId da prop ou do estado trilha
    const idParaSalvar = trilhaId || trilha?._id;

    if (!idParaSalvar) {
      console.error("trilhaId não encontrado:", {
        trilhaId,
        trilha,
        trilhaIdDaProp: trilhaId,
        trilhaIdDoEstado: trilha?._id,
      });
      return;
    }

    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    setSalvando(true);
    try {
      if (trilhaSalva) {
        // Remover da lista de salvas
        console.log("Removendo trilha das salvas:", idParaSalvar);
        try {
          await apiClient.delete(
            API_ENDPOINTS.LICOES_SALVAS.POR_ID(idParaSalvar)
          );
          setTrilhaSalva(false);
        } catch (error) {
          console.error("Erro ao remover trilha:", error);
        }
      } else {
        // Salvar
        console.log("Salvando trilha:", idParaSalvar);
        try {
          const res = await apiClient.post(
            API_ENDPOINTS.LICOES_SALVAS.LISTAR,
            { trilhaId: idParaSalvar }
          );

          console.log("Resposta do servidor:", res.status, res.statusText);
          console.log("Dados da resposta:", res.data);

          setTrilhaSalva(true);
        } catch (error: any) {
          console.error("Erro ao salvar trilha:", error);
          // Se já está salva, atualizar o estado para true
          if (error.response?.status === 400 && error.response?.data?.message === "Trilha já está salva") {
            console.log("Trilha já estava salva, atualizando estado...");
            setTrilhaSalva(true);
          }
        }
      }
    } catch (error: unknown) {
      console.error("Erro ao salvar/remover trilha:", error);
    } finally {
      setSalvando(false);
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Função para obter a imagem do personagem
  const getPersonagemImage = (personagem: string | null) => {
    if (!personagem) return "/img/personagem.png"; // Default
    const personagemLower = personagem.toLowerCase();
    if (personagemLower === "guerreiro") return "/img/guerreiro.png";
    if (personagemLower === "mago") return "/img/mago.png";
    if (personagemLower === "samurai") return "/img/samurai.png";
    return "/img/personagem.png"; // Default
  };

  // Avalia privacidade, pagamento e desbloqueio automático via ?code=
  const isPrivateTrail = isTrilhaPrivada(trilha);
  const isPaidTrail = isTrilhaPaga(trilha);
  const currentUserId = currentUser?._id || currentUser?.id;
  const isTeacherOrCreator = Boolean(
    currentUser?.tipoUsuario === "PROFESSOR" ||
      currentUser?.tipoUsuario === "ADMINISTRADOR" ||
      currentUser?.tipoUsuario === "OWNER" ||
      (currentUserId &&
        trilha &&
        (trilha.criadoPor === currentUserId ||
          trilha.criadoPor?._id === currentUserId ||
          trilha.usuario?._id === currentUserId))
  );

  const effectiveTrailId = String(trilha?._id || trilhaId || "");
  const effectiveCode =
    isPrivateTrail && effectiveTrailId
      ? getOrGenerateTrailAccessCode(
          effectiveTrailId,
          trilha?.codigoAcesso,
          trilha?.disponibilidade
        ) || getDeterministicTrailCode(effectiveTrailId)
      : "";

  const precoNumerico = isPaidTrail
    ? Number(trilha?.preco) > 0
      ? Number(trilha?.preco)
      : 29.9
    : 0;
  const splitPagamento = calcularSplit(precoNumerico);

  useEffect(() => {
    if (!trilha || !effectiveTrailId) return;

    const purchased = isTrilhaComprada(effectiveTrailId, currentUserId);
    setIsPurchased(purchased);

    if (!isPrivateTrail && !isPaidTrail) {
      setIsUnlocked(true);
      return;
    }

    if (isTeacherOrCreator || purchased || isTrailUnlocked(effectiveTrailId)) {
      setIsUnlocked(true);
      return;
    }

    if (accessCode && validateAndUnlockTrail(trilha, accessCode)) {
      setIsUnlocked(true);
      return;
    }

    setIsUnlocked(false);
  }, [
    trilha,
    effectiveTrailId,
    isPrivateTrail,
    isPaidTrail,
    isTeacherOrCreator,
    currentUserId,
    accessCode,
  ]);

  // Se não houver trilhaId, mostrar mensagem
  if (!trilhaId) {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center pt-10">
        <div className="bg-[var(--bg-card)] rounded-lg shadow-lg p-8 max-w-md text-center border border-[var(--border-color)] transition-colors duration-300" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
          <p className="text-lg text-[var(--text-primary)] mb-4">
            {t("trail.noTrailSelected")}
          </p>
          <p className="text-sm text-[var(--text-secondary)]">
            {t("trail.selectTrail")}
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center pt-10">
        <div className="text-lg text-[var(--text-secondary)]">{t("trail.loadingPhases")}</div>
      </div>
    );
  }

  const handleTeacherCopyCode = async () => {
    if (!effectiveCode) return;
    await copyToClipboard(effectiveCode);
    setTeacherCodeCopied(true);
    setTimeout(() => setTeacherCodeCopied(false), 2400);
  };

  const handleStudentUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trilha || !studentCodeInput.trim()) {
      setStudentCodeError("Digite o código de acesso fornecido pelo professor.");
      return;
    }
    const ok = validateAndUnlockTrail(trilha, studentCodeInput);
    if (ok) {
      setStudentCodeError(null);
      setIsUnlocked(true);
    } else {
      setStudentCodeError("Código inválido. Verifique o código com seu professor.");
    }
  };

  return (
    <>
      {mostrarSplash && (
        <SplashScreen onComplete={handleSplashComplete} />
      )}
      <div className="relative min-h-screen flex flex-col items-center pt-8 pb-16 px-3 sm:px-4">
        {/* Cabeçalho Moderno da Trilha */}
        <div
          className="bg-[var(--bg-card)] rounded-2xl px-5 sm:px-6 py-5 mb-5 shadow-md text-[var(--text-primary)] w-full max-w-3xl border border-[var(--border-color)] transition-colors duration-300 space-y-3"
          style={{
            backgroundColor: "var(--bg-card)",
            color: "var(--text-primary)",
            borderColor: "var(--border-color)",
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              {/* Badges de status (Pagamento + Privacidade) */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-500">
                  {trilha?.materia || t("trail.title")}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white ${
                    isPurchased
                      ? "bg-emerald-600"
                      : isPaidTrail
                      ? "bg-amber-500 text-slate-950"
                      : "bg-teal-600"
                  }`}
                >
                  {isPurchased ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" /> Adquirida
                    </>
                  ) : isPaidTrail ? (
                    <>
                      <DollarSign className="w-3 h-3" /> R$ {precoNumerico.toFixed(2).replace(".", ",")}
                    </>
                  ) : (
                    <>
                      <Gift className="w-3 h-3" /> Gratuita
                    </>
                  )}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-white ${
                    isPrivateTrail ? "bg-violet-600" : "bg-sky-600"
                  }`}
                >
                  {isPrivateTrail ? (
                    <>
                      <Lock className="w-3 h-3" /> Privada
                    </>
                  ) : (
                    <>
                      <Globe className="w-3 h-3" /> Aberta
                    </>
                  )}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] leading-tight">
                {trilha?.titulo || t("trail.title")}
              </h2>
              {trilha?.descricao && (
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                  {trilha.descricao}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(trilhaId || trilha?._id) && (
                <button
                  onClick={handleSalvarTrilha}
                  disabled={salvando || !(trilhaId || trilha?._id)}
                  className={`flex items-center gap-1.5 border-2 rounded-xl px-3 py-1.5 text-xs font-bold transition-all duration-150 cursor-pointer ${
                    trilhaSalva
                      ? "bg-amber-500 border-amber-500 text-slate-950 hover:bg-amber-400"
                      : "bg-[var(--bg-input)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-amber-400"
                  }`}
                  title={trilhaSalva ? t("trail.saved") : t("trail.save")}
                >
                  {trilhaSalva ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                  <span>
                    {salvando
                      ? "..."
                      : trilhaSalva
                      ? t("trail.saved")
                      : t("trail.save")}
                  </span>
                </button>
              )}
              <button
                onClick={() => setMostrarGuia(true)}
                className="flex items-center gap-1.5 border-2 border-[var(--border-color)] bg-[var(--bg-input)] rounded-xl px-3 py-1.5 text-xs text-[var(--text-primary)] font-bold hover:border-indigo-500 transition-all duration-150 cursor-pointer"
              >
                <BookText className="w-4 h-4 text-indigo-500" />
                <span>{t("trail.guide")}</span>
              </button>
            </div>
          </div>

          {/* Botão rápido de compra no header se trilha for paga e bloqueada */}
          {!isUnlocked && isPaidTrail && !isPurchased && (
            <button
              type="button"
              onClick={() => {
                setSelectedPaymentMethod("PIX");
                setCheckoutModalVisible(true);
              }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                Comprar acesso completo por R${" "}
                {precoNumerico.toFixed(2).replace(".", ",")}
              </span>
            </button>
          )}
        </div>

        {/* Card Exclusivo do Professor: Código de Acesso & QR Code da Trilha Privada */}
        {isPrivateTrail && isTeacherOrCreator && Boolean(effectiveCode) && (
          <div className="w-full max-w-3xl mb-6 rounded-2xl border-2 border-amber-500/50 bg-gradient-to-br from-amber-500/10 via-[var(--bg-card)] to-violet-500/10 p-5 shadow-md space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
                  <Key className="w-5 h-5 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
                    Código de Acesso dos Alunos
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Visível apenas para você (professor/admin). Compartilhe para desbloquear esta trilha.
                  </p>
                </div>
              </div>

              <div className="px-4 py-2 rounded-xl bg-zinc-950 border-2 border-dashed border-amber-500">
                <span className="font-mono text-lg sm:text-xl font-black tracking-[0.2em] text-amber-300">
                  {effectiveCode}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleTeacherCopyCode}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow transition cursor-pointer"
              >
                {teacherCodeCopied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Código Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar Código</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setQrModalVisible(true)}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-extrabold shadow transition cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Ver QR Code para Sala de Aula</span>
              </button>
            </div>
          </div>
        )}

        {/* Conteúdo Bloqueado (Trilha Paga OU Trilha Privada) */}
        {!isUnlocked ? (
          isPaidTrail && !isPurchased ? (
            /* CARD DE CHECKOUT / TRILHA PAGA EXCLUSIVA (espelhando Mobile) */
            <div
              className="w-full max-w-2xl rounded-2xl border-2 border-[var(--border-color)] bg-[var(--bg-card)] shadow-2xl p-6 sm:p-8 text-center space-y-5"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
              }}
            >
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/30">
                <CreditCard className="w-8 h-8 text-white" />
              </div>

              <div>
                <span className="inline-block px-3 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-500 text-xs font-extrabold uppercase tracking-wider mb-2">
                  Conteúdo Premium
                </span>
                <h3 className="text-2xl font-black text-[var(--text-primary)]">
                  Trilha Paga Exclusiva
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-md mx-auto">
                  Adquira esta trilha para liberar imediatamente todas as fases, modos de batalha RPG e quizzes interativos.
                </p>
              </div>

              {/* Split de Transparência 85% / 15% */}
              <div
                className="rounded-2xl p-4 border border-[var(--border-color)] space-y-2.5 text-left"
                style={{ backgroundColor: "var(--bg-input)" }}
              >
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  <Percent className="w-4 h-4" />
                  <span>Divisão Transparente de Valores da Compra</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)]">
                      Professor Autor (85%)
                    </p>
                    <p className="text-base font-black text-emerald-600 dark:text-emerald-400">
                      R$ {splitPagamento.valorProfessor.toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30">
                    <p className="text-[11px] font-bold text-[var(--text-secondary)]">
                      Taxa EstudeMy (15%)
                    </p>
                    <p className="text-base font-black text-indigo-500">
                      R$ {splitPagamento.valorEstudeMy.toFixed(2).replace(".", ",")}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  A maior parte da sua compra (85%) remunera diretamente o professor criador desta trilha.
                </p>
              </div>

              {/* Opções de Pagamento PIX e Cartão */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPaymentMethod("PIX");
                    setCheckoutModalVisible(true);
                  }}
                  className="flex items-center gap-3 p-3.5 rounded-xl border-2 border-teal-500/50 bg-[var(--bg-input)] hover:border-teal-400 hover:shadow-md transition cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                    <QrCode className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-sm text-[var(--text-primary)]">
                      Pagar com PIX
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Liberação imediata via QR Code
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-teal-500 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPaymentMethod("CARTAO");
                    setCheckoutModalVisible(true);
                  }}
                  className="flex items-center gap-3 p-3.5 rounded-xl border-2 border-indigo-500/50 bg-[var(--bg-input)] hover:border-indigo-400 hover:shadow-md transition cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-sm text-[var(--text-primary)]">
                      Cartão de Crédito
                    </p>
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Até 3x sem juros
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-indigo-500 shrink-0" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedPaymentMethod("PIX");
                  setCheckoutModalVisible(true);
                }}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-base shadow-lg transition cursor-pointer"
              >
                Comprar por R$ {precoNumerico.toFixed(2).replace(".", ",")}
              </button>

              {/* Divisor + Código de Cortesia / Acesso */}
              <div className="pt-2 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-[var(--border-color)]" />
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
                    Ou possui um código?
                  </span>
                  <div className="flex-1 h-px bg-[var(--border-color)]" />
                </div>

                {studentCodeError && (
                  <div className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{studentCodeError}</span>
                  </div>
                )}

                <form
                  onSubmit={handleStudentUnlockSubmit}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={studentCodeInput}
                    onChange={(e) => {
                      setStudentCodeInput(e.target.value.toUpperCase());
                      setStudentCodeError(null);
                    }}
                    placeholder="Digite o código (ex: TRL-8K4M9Q)"
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] font-mono font-bold text-sm uppercase text-center sm:text-left focus:outline-none focus:ring-2 focus:ring-violet-500"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-extrabold shadow transition cursor-pointer"
                  >
                    Liberar com Código
                  </button>
                </form>
              </div>
            </div>
          ) : (
            /* CARD DE TRILHA PRIVADA BLOQUEADA (espelhando Mobile) */
            <div
              className="w-full max-w-lg rounded-2xl border-2 border-violet-500/40 bg-[var(--bg-card)] shadow-2xl p-6 sm:p-8 text-center space-y-5"
              style={{
                backgroundColor: "var(--bg-card)",
              }}
            >
              <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-600 flex items-center justify-center shadow-lg shadow-violet-600/30">
                <Lock className="w-8 h-8 text-white" />
              </div>

              <div>
                <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-violet-500/15 border border-violet-500/30 text-violet-500 text-xs font-extrabold uppercase tracking-wider mb-2">
                  <Key className="w-3 h-3" /> Acesso Restrito
                </span>
                <h3 className="text-2xl font-black text-[var(--text-primary)]">
                  Conteúdo Bloqueado
                </h3>
                <p className="text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                  Esta trilha é privada e requer o código exclusivo fornecido pelo seu professor para liberar as fases e batalhas.
                </p>
              </div>

              {studentCodeError && (
                <div className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-bold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{studentCodeError}</span>
                </div>
              )}

              <form onSubmit={handleStudentUnlockSubmit} className="space-y-3">
                <input
                  type="text"
                  value={studentCodeInput}
                  onChange={(e) => {
                    setStudentCodeInput(e.target.value.toUpperCase());
                    setStudentCodeError(null);
                  }}
                  placeholder="Ex: TRL-8K4M9Q"
                  className="w-full px-4 py-3 rounded-xl border-2 border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] font-mono text-lg font-black tracking-[0.2em] uppercase text-center focus:outline-none focus:border-violet-500"
                />
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
                >
                  <Key className="w-4 h-4" />
                  <span>Desbloquear Trilha</span>
                </button>
              </form>
            </div>
          )
        ) : (
          <>
            {/* Seletor dos 5 Modos de Jogo RPG */}
            <div
              className="w-full max-w-3xl mb-10 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-color)] shadow-md p-4 transition-colors duration-300"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
              }}
            >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-purple-500" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)]">
              Modos de Jogo RPG (Engine V4)
            </span>
          </div>
          {selectedMode === "sobrevivencia" && (
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400">
              Recorde: Andar {towerRecord}
            </span>
          )}
          {selectedMode === "boss_rush" && (
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400">
              Chefões derrotados: {bossRushConcluidas.length}/4
            </span>
          )}
          {selectedMode === "speedrun" && (
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400">
              Fases Speedrun: {speedrunConcluidas.length}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3">
          {(
            [
              { id: "campanha" as GameModeId, label: "Campanha", icon: Swords },
              { id: "sobrevivencia" as GameModeId, label: "Torre", icon: Shield },
              { id: "boss_rush" as GameModeId, label: "Boss Rush", icon: Trophy },
              { id: "speedrun" as GameModeId, label: "Speedrun", icon: Zap },
              { id: "mundo_aberto" as GameModeId, label: "Mundo Aberto", icon: Compass },
            ]
          ).map((modeItem) => {
            const Icon = modeItem.icon;
            const active = selectedMode === modeItem.id;
            return (
              <button
                key={modeItem.id}
                type="button"
                onClick={() => setSelectedMode(modeItem.id)}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white border-blue-500 shadow-md scale-[1.02]"
                    : "bg-[var(--bg-input)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-blue-400"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{modeItem.label}</span>
              </button>
            );
          })}
        </div>

        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)]"
          style={{ backgroundColor: "var(--bg-input)", borderColor: "var(--border-color)" }}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-bold text-sm text-[var(--text-primary)]">
                {GAME_MODES_CONFIG[selectedMode].name}
              </p>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400">
                {GAME_MODES_CONFIG[selectedMode].xpMultiplier > 0
                  ? `${GAME_MODES_CONFIG[selectedMode].xpMultiplier.toFixed(1)}x XP`
                  : "Modo Livre"}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              {GAME_MODES_CONFIG[selectedMode].description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleIniciarModo(selectedMode)}
            className="shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-xs shadow-md active:scale-95 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Jogar {selectedMode === "mundo_aberto" ? "Mundo Aberto" : "Agora"}</span>
          </button>
        </div>
      </div>

      {/* Trilhas */}
      {fases.length === 0 ? (
        <div className="bg-[var(--bg-card)] rounded-lg shadow-lg p-8 max-w-md text-center border border-[var(--border-color)] transition-colors duration-300" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}>
          <p className="text-lg text-[var(--text-primary)]">
            {t("trail.noPhases")}
          </p>
          <p className="text-sm text-[var(--text-secondary)] mt-2">
            {t("trail.phasesWillAppear")}
          </p>
        </div>
      ) : (
        <div
          ref={tracksRef}
          className="relative w-full max-w-3xl flex flex-col items-center gap-12 px-6"
        >
          {/* Personagem */}
          <motion.div
            ref={characterRef}
            animate={controls}
            initial={characterPos}
            className="absolute z-50 pointer-events-none"
            style={{
              left: 0,
              top: 0,
              transform: characterFacingRight ? "scaleX(1)" : "scaleX(-1)",
            }}
          >
            <img
              src={getPersonagemImage(personagemUsuario)}
              alt={personagemUsuario || "Personagem"}
              className="w-12 h-12 object-contain"
            />
          </motion.div>

          {/* Overlay */}
          <AnimatePresence>
            {tooltipIndex !== null && !mostrarSplash && (
              <motion.div
                key="overlay"
                className="fixed inset-0 bg-black/30 z-40"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setTooltipIndex(null)}
              />
            )}
          </AnimatePresence>

          {fases.map((fase, index) => {
            // Lógica de bloqueio progressivo:
            // - A primeira fase (index 0) sempre está desbloqueada
            // - Uma fase só é desbloqueada se a fase anterior estiver concluída
            const faseAnterior = index > 0 ? fases[index - 1] : null;
            const faseAnteriorCompletada = faseAnterior 
              ? progressoFases.get(faseAnterior._id) || false
              : true; // Se não há fase anterior, considera como concluída (desbloqueia a primeira)
            
            const isLocked = index > 0 && !faseAnteriorCompletada;
            const isCompletada = progressoFases.get(fase._id) || false;
            const isLeft = index % 2 === 0;

            return (
              <div
                key={fase._id}
                className={`w-full flex items-center ${
                  isLeft ? "justify-start pl-56" : "justify-end pr-56"
                }`}
              >
                <div className="relative flex flex-col items-center">
                  <div className="relative">
                    <button
                      ref={(el) => {
                        buttonRefs.current[index] = el;
                      }}
                      onClick={() => handleButtonClick(index)}
                      className={`w-20 h-20 shadow-[0_6px_0px_rgba(0,0,0,0.2)] flex items-center justify-center text-2xl font-bold rounded-circle
                        transform active:translate-y-1 active:shadow-[0_2px_0px_rgba(0,0,0,0.3)]
                        transition-all duration-150 ${
                          isLocked
                            ? "bg-[var(--bg-input)] text-[var(--text-muted)] opacity-50 cursor-pointer border-2 border-[var(--border-color)]"
                            : isCompletada
                            ? "bg-green-500 dark:bg-green-600 text-yellow-300 dark:text-yellow-200 hover:scale-105 ring-2 ring-green-300 dark:ring-green-400"
                            : "bg-blue-500 dark:bg-blue-600 text-yellow-300 dark:text-yellow-200 hover:scale-105 border-2 border-blue-400 dark:border-blue-500"
                        }`}
                      style={isLocked ? { backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-color)' } : {}}
                      title={isCompletada ? "Fase concluída ✓" : isLocked ? "Fase bloqueada" : "Fase disponível"}
                    >
                      {isCompletada ? "✓" : "★"}
                    </button>
                    {/* Badge indicando tipo de fase */}
                    {!isLocked && (
                      <div 
                        className="absolute -top-2 -right-2 bg-[var(--bg-card)] rounded-full p-1 border border-[var(--border-color)] shadow-lg" 
                        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-color)' }}
                        title={fase.perguntas && fase.perguntas.length > 0 ? "Fase com Quiz" : fase.conteudo || fase.tipo === "conteudo" ? "Fase com Conteúdo" : ""}
                      >
                        {fase.perguntas && fase.perguntas.length > 0 ? (
                          <HelpCircle size={14} className="text-purple-400 dark:text-purple-300" />
                        ) : fase.conteudo || fase.tipo === "conteudo" ? (
                          <BookOpen size={14} className="text-blue-400 dark:text-blue-300" />
                        ) : null}
                      </div>
                    )}
                  </div>

                  {tooltipIndex === index && !mostrarSplash && (
                    <TooltipDescricao
                      fase={fase}
                      onStart={() => handleStart(fase._id)}
                      isLocked={isLocked}
                      isCompletada={isCompletada}
                      mensagemBloqueio={
                        isLocked && faseAnterior
                          ? `Complete a fase anterior "${faseAnterior.titulo}" para desbloquear`
                          : undefined
                      }
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
          </>
        )}

      {/* Botão voltar ao topo */}
      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            transition={{ duration: 0.3 }}
            onClick={scrollToTop}
            className="fixed bottom-8 right-8 bg-blue-500 dark:bg-blue-600 text-white p-4 rounded-full shadow-lg hover:bg-blue-600 dark:hover:bg-blue-700 transition-all z-50 border-2 border-blue-400 dark:border-blue-500"
          >
            <ArrowUp className="w-6 h-6" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Formulário NPS */}
      {mostrarNPS && (
        <NPSForm
          onClose={() => setMostrarNPS(false)}
          onComplete={() => setMostrarNPS(false)}
        />
      )}

      {/* Guia da Trilha, Jogo RPG & Oráculo IA */}
      <GameGuideModal
        visible={mostrarGuia}
        onClose={() => setMostrarGuia(false)}
        initialTab="trail"
      />

      {/* Modal de QR Code da Trilha Privada */}
      <QRCodeModal
        visible={qrModalVisible}
        onClose={() => setQrModalVisible(false)}
        trilhaId={effectiveTrailId}
        trilhaTitulo={trilha?.titulo}
        codigoAcesso={effectiveCode}
      />

      {/* Modal de Checkout Seguro (PIX e Cartão) */}
      {trilha && (
        <CheckoutModal
          visible={checkoutModalVisible}
          onClose={() => setCheckoutModalVisible(false)}
          trilha={{
            _id: effectiveTrailId,
            titulo: trilha.titulo || "Trilha EstudeMy",
            materia: trilha.materia,
            preco: precoNumerico,
            criadoPor: trilha.criadoPor,
            usuario: trilha.usuario,
          }}
          comprador={
            currentUser
              ? {
                  id: currentUserId,
                  nome: currentUser.nome,
                  email: currentUser.email,
                }
              : null
          }
          initialMetodo={selectedPaymentMethod}
          onSuccess={() => {
            setIsPurchased(true);
            setIsUnlocked(true);
          }}
        />
      )}
    </div>
    </>
  );
}
