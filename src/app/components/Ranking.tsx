"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Trophy,
  Award,
  Medal,
  Zap,
  Clock,
  ShieldAlert,
  Swords,
  RefreshCw,
  Crown,
} from "lucide-react";
import { useLanguage } from "@/app/contexts/LanguageContext";
import { API_BASE_URL, API_ENDPOINTS } from "@/app/config/api.config";

export type RankingMode = "campanha" | "speedrun" | "torre" | "boss_rush";
type CampanhaTab = "XP" | "ACERTOS";

interface LeaderboardUser {
  _id: string;
  id?: string;
  nome?: string;
  name?: string;
  username?: string;
  personagem?: string;
  nivel?: number;
  xpTotal?: number;
  acertosPercentual?: number;
  mediaAcertos?: number;
  totalAcertos?: number;
  totalPerguntas?: number;
  // Campos dos Modos Especiais
  speedrunPontos?: number;
  speedrunTempo?: string;
  torreAndar?: number;
  bossesDerrotados?: number;
}

interface CurrentUser {
  _id?: string;
  id?: string;
  nome?: string;
  name?: string;
  username?: string;
  personagem?: string;
  nivel?: number;
  xpTotal?: number;
  mediaAcertos?: number;
  acertosPercentual?: number;
}

function getCharacterImage(charName?: string | null): string {
  if (!charName) return "/img/heroi_samurai.png";
  const normalized = charName.toLowerCase().trim();
  if (normalized.includes("samurai") || normalized.includes("kaito")) {
    return "/img/heroi_samurai.png";
  }
  if (
    normalized.includes("mago") ||
    normalized.includes("valerius") ||
    normalized.includes("arcano")
  ) {
    return "/img/heroi_mago.png";
  }
  if (
    normalized.includes("guerreiro") ||
    normalized.includes("boran") ||
    normalized.includes("cavaleiro")
  ) {
    return "/img/heroi_guerreiro.png";
  }
  if (normalized.includes("arqueira") || normalized.includes("lyra")) {
    return "/img/arqueira.png";
  }
  if (normalized.includes("spectre") || normalized.includes("draven")) {
    return "/img/spectre.png";
  }
  return "/img/heroi_samurai.png";
}

function extractRankingArray(raw: unknown): LeaderboardUser[] {
  if (Array.isArray(raw)) return raw as LeaderboardUser[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.ranking)) return obj.ranking as LeaderboardUser[];
    if (Array.isArray(obj.data)) return obj.data as LeaderboardUser[];
    if (Array.isArray(obj.users)) return obj.users as LeaderboardUser[];
  }
  return [];
}

function isSameUser(item: LeaderboardUser, user: CurrentUser | null): boolean {
  if (!user) return false;
  const myId = user._id || user.id;
  const itemUserId = item._id || item.id;
  const myUsername = (user.username || "").toLowerCase().trim();
  const itemUsername = (item.username || "").toLowerCase().trim();

  return Boolean(
    (myId && itemUserId && String(myId) === String(itemUserId)) ||
      (myUsername &&
        itemUsername &&
        myUsername.length > 0 &&
        myUsername === itemUsername)
  );
}

export default function Ranking() {
  const { t } = useLanguage();
  const router = useRouter();

  const tr = useCallback(
    (key: string, fallback: string): string => {
      const value = t(key);
      return value && value !== key ? value : fallback;
    },
    [t]
  );

  const [activeMode, setActiveMode] = useState<RankingMode>("campanha");
  const [activeTab, setActiveTab] = useState<CampanhaTab>("XP");
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usersList, setUsersList] = useState<LeaderboardUser[]>([]);

  // Carrega o usuário autenticado uma vez
  useEffect(() => {
    let mounted = true;
    const controller = new AbortController();

    const loadCurrentUser = async () => {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}${API_ENDPOINTS.USERS.ME}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (!mounted) return;

        if (res.status === 401) {
          router.push("/login");
          return;
        }

        if (res.ok) {
          const data = (await res.json()) as CurrentUser;
          if (mounted) setCurrentUser(data);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        console.warn("[Ranking] Falha ao buscar dados do usuário atual:", err);
      } finally {
        if (mounted) setUserLoaded(true);
      }
    };

    loadCurrentUser();

    return () => {
      mounted = false;
      controller.abort();
    };
  }, [router]);

  const fetchRankings = useCallback(
    async (isManualRefresh = false) => {
      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;
      if (!token) {
        router.push("/login");
        return;
      }

      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const headers: HeadersInit = {
        Authorization: `Bearer ${token}`,
      };

      try {
        if (activeMode === "campanha") {
          const endpoint =
            activeTab === "XP"
              ? API_ENDPOINTS.RANKING.NIVEL
              : API_ENDPOINTS.RANKING.GERAL;
          let list: LeaderboardUser[] = [];

          try {
            const response = await fetch(`${API_BASE_URL}${endpoint}`, {
              headers,
            });
            if (response.status === 401) {
              router.push("/login");
              return;
            }
            if (response.ok) {
              const raw: unknown = await response.json();
              list = extractRankingArray(raw);
            }
          } catch (apiErr) {
            console.warn(
              "[Ranking] Falha ao carregar ranking da API, usando lista base:",
              apiErr
            );
          }

          if (currentUser) {
            const myId = currentUser._id || currentUser.id;
            const existingIdx = list.findIndex((u) =>
              isSameUser(u, currentUser)
            );

            const myUserData: LeaderboardUser = {
              _id: myId || "user_current",
              nome: currentUser.nome || currentUser.name || "Você",
              username: currentUser.username || "voce",
              personagem: currentUser.personagem || "Samurai",
              nivel: currentUser.nivel,
              xpTotal: currentUser.xpTotal || 0,
              mediaAcertos:
                currentUser.mediaAcertos ?? currentUser.acertosPercentual ?? 0,
            };

            if (existingIdx >= 0) {
              list[existingIdx] = {
                ...list[existingIdx],
                ...myUserData,
                personagem:
                  currentUser.personagem ||
                  list[existingIdx].personagem ||
                  "Samurai",
                xpTotal:
                  currentUser.xpTotal !== undefined
                    ? currentUser.xpTotal
                    : list[existingIdx].xpTotal,
                mediaAcertos:
                  list[existingIdx].mediaAcertos !== undefined
                    ? list[existingIdx].mediaAcertos
                    : myUserData.mediaAcertos,
              };
            } else if (
              list.length > 0 ||
              (currentUser.xpTotal && currentUser.xpTotal > 0)
            ) {
              list.push(myUserData);
            }
          }

          if (activeTab === "XP") {
            list.sort((a, b) => (b.xpTotal || 0) - (a.xpTotal || 0));
          } else {
            list.sort((a, b) => {
              const pA =
                a.mediaAcertos !== undefined
                  ? a.mediaAcertos
                  : a.acertosPercentual || 0;
              const pB =
                b.mediaAcertos !== undefined
                  ? b.mediaAcertos
                  : b.acertosPercentual || 0;
              return pB - pA;
            });
          }

          setUsersList(list);
        } else if (activeMode === "speedrun") {
          let list: LeaderboardUser[] = [];
          try {
            const res = await fetch(
              `${API_BASE_URL}${API_ENDPOINTS.RANKING.SPEEDRUN}`,
              { headers }
            );
            if (res.ok) {
              const raw: unknown = await res.json();
              list = extractRankingArray(raw);
            }
          } catch {
            // silencia erro de rede temporário
          }

          if (currentUser && list.length > 0) {
            const existingIdx = list.findIndex((u) =>
              isSameUser(u, currentUser)
            );
            if (existingIdx >= 0) {
              list[existingIdx] = {
                ...list[existingIdx],
                personagem:
                  currentUser.personagem ||
                  list[existingIdx].personagem ||
                  "Samurai",
              };
            }
          }

          setUsersList(list);
        } else if (activeMode === "torre") {
          let list: LeaderboardUser[] = [];
          try {
            const res = await fetch(
              `${API_BASE_URL}${API_ENDPOINTS.RANKING.TORRE}`,
              { headers }
            );
            if (res.ok) {
              const raw: unknown = await res.json();
              list = extractRankingArray(raw);
            }
          } catch {
            // silencia erro de rede temporário
          }

          let myRecord = 1;
          try {
            myRecord = parseInt(
              localStorage.getItem("estudemy_tower_record") || "1",
              10
            );
            if (Number.isNaN(myRecord) || myRecord < 1) myRecord = 1;
          } catch {
            myRecord = 1;
          }

          if (currentUser) {
            const myId = currentUser._id || currentUser.id;
            const existingIdx = list.findIndex((u) =>
              isSameUser(u, currentUser)
            );

            if (existingIdx >= 0) {
              list[existingIdx] = {
                ...list[existingIdx],
                torreAndar: Math.max(
                  list[existingIdx].torreAndar || 1,
                  myRecord
                ),
                personagem:
                  currentUser.personagem ||
                  list[existingIdx].personagem ||
                  "Samurai",
              };
            } else if (list.length > 0 || myRecord > 1) {
              list.push({
                _id: myId || "user_local_torre",
                nome:
                  currentUser.nome ||
                  currentUser.name ||
                  currentUser.username ||
                  "Você",
                username: currentUser.username || "voce",
                personagem: currentUser.personagem || "Samurai",
                torreAndar: myRecord,
              });
            }
            list.sort((a, b) => (b.torreAndar || 0) - (a.torreAndar || 0));
          }

          setUsersList(list);
        } else if (activeMode === "boss_rush") {
          let list: LeaderboardUser[] = [];
          try {
            const res = await fetch(
              `${API_BASE_URL}${API_ENDPOINTS.RANKING.BOSS_RUSH}`,
              { headers }
            );
            if (res.ok) {
              const raw: unknown = await res.json();
              list = extractRankingArray(raw);
            }
          } catch {
            // silencia erro de rede temporário
          }

          let myBosses = 0;
          try {
            myBosses = parseInt(
              localStorage.getItem("estudemy_user_bosses_derrotados") || "0",
              10
            );
            if (Number.isNaN(myBosses) || myBosses < 0) myBosses = 0;
          } catch {
            myBosses = 0;
          }

          if (currentUser) {
            const myId = currentUser._id || currentUser.id;
            const existingIdx = list.findIndex((u) =>
              isSameUser(u, currentUser)
            );

            if (existingIdx >= 0) {
              list[existingIdx] = {
                ...list[existingIdx],
                bossesDerrotados: Math.max(
                  list[existingIdx].bossesDerrotados || 0,
                  myBosses
                ),
                personagem:
                  currentUser.personagem ||
                  list[existingIdx].personagem ||
                  "Samurai",
              };
            } else if (list.length > 0 || myBosses > 0) {
              list.push({
                _id: myId || "user_local_boss",
                nome:
                  currentUser.nome ||
                  currentUser.name ||
                  currentUser.username ||
                  "Você",
                username: currentUser.username || "voce",
                personagem: currentUser.personagem || "Samurai",
                bossesDerrotados: myBosses,
              });
            }
            list.sort(
              (a, b) => (b.bossesDerrotados || 0) - (a.bossesDerrotados || 0)
            );
          }

          setUsersList(list);
        }
      } catch (e) {
        console.error("Erro ao buscar rankings:", e);
        setUsersList([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeMode, activeTab, currentUser, router]
  );

  useEffect(() => {
    if (!userLoaded) return;
    fetchRankings(false);
  }, [userLoaded, fetchRankings]);

  const currentUserIndex = usersList.findIndex((u) =>
    isSameUser(u, currentUser)
  );
  const currentUserEntry =
    currentUserIndex >= 0 ? usersList[currentUserIndex] : null;

  const getSubtitle = () => {
    switch (activeMode) {
      case "campanha":
        return tr("ranking.subtitle", "Os melhores heróis da semana");
      case "speedrun":
        return "Top tempos e reflexos no Contra o Tempo";
      case "torre":
        return "Maiores andares alcançados na Torre Infinita";
      case "boss_rush":
        return "Campeões invictos na Arena dos Mestres";
    }
  };

  const renderPodiumIcon = (index: number) => {
    switch (index) {
      case 0:
        return (
          <Trophy
            size={28}
            className="text-amber-500 drop-shadow-sm"
            fill="#F59E0B"
          />
        );
      case 1:
        return (
          <Award
            size={26}
            className="text-slate-400 drop-shadow-sm"
            fill="#9CA3AF"
          />
        );
      case 2:
        return (
          <Medal
            size={24}
            className="text-amber-700 drop-shadow-sm"
            fill="#B45309"
          />
        );
      default:
        return null;
    }
  };

  const renderScoreSummary = (item: LeaderboardUser, compact = false) => {
    const percentual =
      item.mediaAcertos !== undefined
        ? item.mediaAcertos
        : item.acertosPercentual !== undefined
        ? item.acertosPercentual
        : 0;

    if (activeMode === "campanha") {
      if (activeTab === "XP") {
        return (
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1.5">
              <img
                src="/img/coin-pixel.png"
                alt="XP"
                className={compact ? "w-4 h-4 object-contain" : "w-5 h-5 object-contain"}
              />
              <span
                className={`font-black text-[var(--text-primary)] ${
                  compact ? "text-xs sm:text-sm" : "text-base sm:text-lg"
                }`}
              >
                {item.xpTotal || 0} XP
              </span>
            </div>
            {!compact && item.nivel !== undefined && (
              <span className="text-xs font-bold text-[var(--text-secondary)]">
                {tr("ranking.levelLabel", "Nível")} {item.nivel}
              </span>
            )}
          </div>
        );
      }

      return (
        <div className="flex flex-col items-end">
          <span
            className={`font-black text-[var(--text-primary)] ${
              compact ? "text-xs sm:text-sm" : "text-base sm:text-lg"
            }`}
          >
            {Math.round(percentual)}%
          </span>
          {!compact && item.totalAcertos !== undefined && (
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              {item.totalAcertos} {tr("ranking.hitsLabel", "acertos")}
            </span>
          )}
        </div>
      );
    }

    if (activeMode === "speedrun") {
      return (
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1">
            <Zap
              size={compact ? 14 : 16}
              className="text-amber-500"
              fill="#F59E0B"
            />
            <span
              className={`font-black text-amber-500 ${
                compact ? "text-xs sm:text-sm" : "text-base sm:text-lg"
              }`}
            >
              {item.speedrunPontos || 1500} pts
            </span>
          </div>
          <span className="text-[11px] sm:text-xs font-bold text-[var(--text-secondary)]">
            ⏱️ {item.speedrunTempo || "25s"}
          </span>
        </div>
      );
    }

    if (activeMode === "torre") {
      return (
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1">
            <ShieldAlert size={compact ? 14 : 16} className="text-violet-500" />
            <span
              className={`font-black text-violet-500 dark:text-violet-400 ${
                compact ? "text-xs sm:text-sm" : "text-base sm:text-lg"
              }`}
            >
              Andar {item.torreAndar || 1}
            </span>
          </div>
          {!compact && (
            <span className="text-[11px] font-bold text-[var(--text-secondary)]">
              Torre Infinita
            </span>
          )}
        </div>
      );
    }

    return (
      <div className="flex flex-col items-end">
        <div className="flex items-center gap-1">
          <Swords size={compact ? 14 : 16} className="text-rose-500" />
          <span
            className={`font-black text-rose-500 dark:text-rose-400 ${
              compact ? "text-xs sm:text-sm" : "text-base sm:text-lg"
            }`}
          >
            {item.bossesDerrotados || 1}/4 Chefes
          </span>
        </div>
        {!compact && (
          <span className="text-[11px] font-bold text-[var(--text-secondary)]">
            Arena dos Mestres
          </span>
        )}
      </div>
    );
  };

  const podiumSlots = [
    { index: 1, label: "2º", height: "h-24 sm:h-28", bg: "from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-700", ring: "ring-slate-400", medal: "🥈" },
    { index: 0, label: "1º", height: "h-32 sm:h-36", bg: "from-amber-300 via-yellow-400 to-amber-500 dark:from-amber-500 dark:to-yellow-600", ring: "ring-amber-400", medal: "🥇" },
    { index: 2, label: "3º", height: "h-20 sm:h-24", bg: "from-orange-300 to-amber-600 dark:from-orange-700 dark:to-amber-800", ring: "ring-amber-700", medal: "🥉" },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-6 sm:py-8">
      <div
        className="rounded-3xl border-2 border-[var(--border-color)] bg-[var(--bg-card)]/95 backdrop-blur-md shadow-2xl p-4 sm:p-8 transition-colors duration-300"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-color)",
        }}
      >
        {/* Header — Hall da Fama */}
        <div className="relative flex flex-col items-center text-center mb-6">
          <div className="flex items-center justify-center gap-3">
            <img
              src="/img/trofeu.png"
              alt="Troféu"
              className="w-10 h-10 sm:w-12 sm:h-12 object-contain drop-shadow-md"
            />
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-[var(--text-primary)]">
              {tr("common.ranking", "Hall da Fama")}
            </h1>
          </div>

          <p className="text-sm sm:text-base font-bold text-[var(--text-secondary)] mt-1.5">
            {getSubtitle()}
          </p>

          <button
            type="button"
            onClick={() => fetchRankings(true)}
            disabled={loading || refreshing}
            aria-label="Atualizar ranking"
            style={{ borderRadius: "12px" }}
            className="mt-3 sm:mt-0 sm:absolute sm:right-0 sm:top-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold border border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-indigo-500 transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
            />
            Atualizar
          </button>
        </div>

        {/* Seletor de Modo de Jogo (Campanha, Contra o Tempo, Torre Infinita, Arena dos Mestres) */}
        <div
          className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 sm:gap-2.5 mb-5"
          role="tablist"
          aria-label="Modos de jogo do ranking"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "campanha"}
            onClick={() => setActiveMode("campanha")}
            style={{ borderRadius: "9999px" }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-extrabold border-2 transition-all cursor-pointer whitespace-nowrap ${
              activeMode === "campanha"
                ? "bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-600/30 scale-[1.02]"
                : "bg-slate-800/90 border-slate-700 text-slate-300 hover:border-indigo-400 hover:text-white"
            }`}
          >
            <span>⚔️</span>
            <span>Campanha</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "speedrun"}
            onClick={() => setActiveMode("speedrun")}
            style={{ borderRadius: "9999px" }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-extrabold border-2 transition-all cursor-pointer whitespace-nowrap ${
              activeMode === "speedrun"
                ? "bg-amber-600 border-amber-500 text-white shadow-md shadow-amber-600/30 scale-[1.02]"
                : "bg-slate-800/90 border-slate-700 text-slate-300 hover:border-amber-400 hover:text-white"
            }`}
          >
            <Clock
              size={15}
              className={
                activeMode === "speedrun" ? "text-white" : "text-amber-400"
              }
            />
            <span>Contra o Tempo</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "torre"}
            onClick={() => setActiveMode("torre")}
            style={{ borderRadius: "9999px" }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-extrabold border-2 transition-all cursor-pointer whitespace-nowrap ${
              activeMode === "torre"
                ? "bg-violet-600 border-violet-500 text-white shadow-md shadow-violet-600/30 scale-[1.02]"
                : "bg-slate-800/90 border-slate-700 text-slate-300 hover:border-violet-400 hover:text-white"
            }`}
          >
            <ShieldAlert
              size={15}
              className={
                activeMode === "torre" ? "text-white" : "text-violet-400"
              }
            />
            <span>Torre Infinita</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeMode === "boss_rush"}
            onClick={() => setActiveMode("boss_rush")}
            style={{ borderRadius: "9999px" }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-extrabold border-2 transition-all cursor-pointer whitespace-nowrap ${
              activeMode === "boss_rush"
                ? "bg-rose-600 border-rose-500 text-white shadow-md shadow-rose-600/30 scale-[1.02]"
                : "bg-slate-800/90 border-slate-700 text-slate-300 hover:border-rose-400 hover:text-white"
            }`}
          >
            <Swords
              size={15}
              className={
                activeMode === "boss_rush" ? "text-white" : "text-rose-400"
              }
            />
            <span>Arena dos Mestres</span>
          </button>
        </div>

        {/* Sub-Abas no Modo Campanha (Nível / XP vs Média de Acertos) */}
        {activeMode === "campanha" && (
          <div
            className="grid grid-cols-2 gap-1.5 p-1.5 border-2 border-neutral-900 bg-slate-900/90 max-w-md mx-auto mb-6 shadow-md"
            style={{ borderRadius: "16px" }}
            role="tablist"
            aria-label="Critério do ranking de campanha"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "XP"}
              onClick={() => setActiveTab("XP")}
              style={{ borderRadius: "10px" }}
              className={`py-2.5 px-4 text-xs sm:text-sm font-extrabold transition-all cursor-pointer border-0 ${
                activeTab === "XP"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-transparent text-slate-300 hover:text-white hover:bg-slate-800"
              }`}
            >
              {tr("ranking.xpTab", "Nível / XP")}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "ACERTOS"}
              onClick={() => setActiveTab("ACERTOS")}
              style={{ borderRadius: "10px" }}
              className={`py-2.5 px-4 text-xs sm:text-sm font-extrabold transition-all cursor-pointer border-0 ${
                activeTab === "ACERTOS"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-transparent text-slate-300 hover:text-white hover:bg-slate-800"
              }`}
            >
              {tr("ranking.accuracyTab", "Média de Acertos")}
            </button>
          </div>
        )}

        {/* Destaque da Posição do Usuário Atual */}
        {!loading && currentUserEntry && (
          <div className="mb-6 rounded-2xl border-2 border-amber-500/80 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-amber-500 bg-slate-700 shrink-0">
                <img
                  src={getCharacterImage(currentUserEntry.personagem)}
                  alt={currentUserEntry.personagem || "Seu personagem"}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Sua Posição Atual
                </p>
                <p className="text-sm sm:text-base font-black text-[var(--text-primary)] truncate">
                  {tr(
                    "ranking.yourPosition",
                    "Você está em {position}º lugar"
                  ).replace("{position}", String(currentUserIndex + 1))}
                </p>
              </div>
            </div>
            <div className="shrink-0">
              {renderScoreSummary(currentUserEntry, true)}
            </div>
          </div>
        )}

        {/* Conteúdo: Loading / Vazio / Pódio + Lista */}
        {loading ? (
          <div className="space-y-3 py-4" role="status" aria-live="polite">
            <p className="text-center text-sm font-bold text-[var(--text-secondary)] mb-4">
              {tr("ranking.loading", "Carregando Hall da Fama...")}
            </p>
            {[0, 1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-20 rounded-2xl border-2 border-[var(--border-color)] bg-[var(--bg-input)] animate-pulse"
              />
            ))}
          </div>
        ) : usersList.length === 0 ? (
          <div
            className="py-16 text-center rounded-2xl border-2 border-dashed border-[var(--border-color)] bg-[var(--bg-input)]/50"
            role="status"
            aria-live="polite"
          >
            <Trophy
              size={44}
              className="mx-auto mb-3 text-[var(--text-secondary)] opacity-50"
            />
            <p className="text-base font-bold italic text-[var(--text-secondary)]">
              {tr("ranking.noUsers", "Nenhum herói no ranking ainda.")}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Jogue este modo para inaugurar o Hall da Fama!
            </p>
          </div>
        ) : (
          <>
            {/* Pódio Top 3 Visual */}
            {usersList.length >= 2 && (
              <div className="mb-8 pt-4 px-1 sm:px-2">
                <div className="flex items-end justify-center gap-2 sm:gap-6 max-w-2xl mx-auto">
                  {podiumSlots.map((slot) => {
                    const entry = usersList[slot.index];
                    if (!entry) return null;
                    const displayName =
                      entry.nome || entry.name || entry.username || "Estudante";
                    const isMe = isSameUser(entry, currentUser);

                    return (
                      <div
                        key={`podium-${entry._id}-${slot.index}`}
                        className={`flex flex-col items-center flex-1 min-w-0 max-w-[175px] ${
                          slot.index === 0 ? "-mt-3" : ""
                        }`}
                      >
                        {slot.index === 0 && (
                          <Crown
                            size={24}
                            className="text-amber-400 mb-1 drop-shadow"
                            fill="#FBBF24"
                          />
                        )}
                        <div className="relative mb-2">
                          <img
                            src={getCharacterImage(entry.personagem)}
                            alt={displayName}
                            className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover bg-slate-700 ring-4 ${
                              isMe ? "ring-amber-400" : slot.ring
                            } shadow-lg`}
                          />
                          <span className="absolute -bottom-1 -right-1 text-base sm:text-xl leading-none">
                            {slot.medal}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm font-black text-[var(--text-primary)] truncate w-full text-center">
                          {displayName}
                        </p>
                        <p className="text-[11px] font-extrabold text-emerald-500 dark:text-emerald-400 mb-1.5">
                          {entry.personagem || "Samurai"}
                        </p>

                        <div
                          className={`w-full ${slot.height} rounded-t-2xl bg-gradient-to-b ${slot.bg} border-2 border-b-0 border-neutral-900 shadow-lg flex flex-col items-center justify-center px-2 py-2 text-center`}
                        >
                          <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white drop-shadow-sm">
                            {slot.label}
                          </span>
                          <div className="mt-1 bg-white/85 dark:bg-slate-900/80 rounded-lg px-2 py-0.5 shadow-sm">
                            {renderScoreSummary(entry, true)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lista Completa — Estilo Neo-Brutalista RPG do Mobile */}
            <div className="space-y-3" role="list" aria-label="Lista do ranking">
              {usersList.map((item, index) => {
                const isTop3 = index < 3;
                const position = index + 1;
                const displayName =
                  item.nome || item.name || item.username || "Estudante";
                const displayUsername =
                  item.username || item.name || "estudante";
                const isCurrentUser = isSameUser(item, currentUser);

                return (
                  <div
                    key={`${item._id || item.username || "row"}-${index}`}
                    role="listitem"
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-2xl transition-all duration-200 hover:-translate-y-0.5 ${
                      isCurrentUser
                        ? "border-[3px] border-amber-500 bg-amber-500/10 shadow-[4px_4px_0px_#F59E0B]"
                        : isTop3
                        ? "border-[3px] border-neutral-900 dark:border-slate-700 bg-[var(--bg-input)] shadow-[4px_4px_0px_rgba(0,0,0,0.65)]"
                        : "border-2 border-neutral-900/80 dark:border-slate-700/80 bg-[var(--bg-input)] shadow-[3px_3px_0px_rgba(0,0,0,0.45)]"
                    }`}
                  >
                    {/* Esquerda: Posição + Avatar + Info */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-9 sm:w-10 flex items-center justify-center shrink-0">
                        {isTop3 ? (
                          renderPodiumIcon(index)
                        ) : (
                          <span className="text-base sm:text-lg font-black text-[var(--text-primary)]">
                            {position}
                          </span>
                        )}
                      </div>

                      <img
                        src={getCharacterImage(item.personagem)}
                        alt={item.personagem || "Personagem"}
                        className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover bg-slate-700 border-2 border-slate-500/40 shrink-0"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-sm sm:text-base text-[var(--text-primary)] truncate">
                            {displayName}
                          </span>
                          {isCurrentUser && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-black tracking-wide">
                              VOCÊ
                            </span>
                          )}
                        </div>

                        <p className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                          @{displayUsername}
                        </p>

                        <p className="text-[11px] font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {item.personagem || "Samurai"}
                        </p>
                      </div>
                    </div>

                    {/* Direita: Pontuação do Modo */}
                    <div className="shrink-0 text-right">
                      {renderScoreSummary(item, false)}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
