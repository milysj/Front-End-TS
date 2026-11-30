"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Sparkles,
  Flame,
  PlayCircle,
  Lock,
  Globe,
  DollarSign,
  Gift,
  Key,
  X,
  ArrowRight,
  RotateCcw,
  SlidersHorizontal,
  AlertCircle,
  Loader2,
} from "lucide-react";
import Topo from "@/app/components/Topo";
import Footer from "@/app/components/Footer";
import Carrousel, { CarrouselTrilha } from "@/app/components/Carrousel";
import PrivateTrailUnlockModal from "@/app/components/trilha/PrivateTrailUnlockModal";
import QRCodeModal from "@/app/components/trilha/QRCodeModal";
import { useBackgroundImage } from "@/app/hooks/useBackgroundImage";
import { PageWrapper } from "@/app/components/accessibility/PageWrapper";
import { useAccessibleLoading } from "@/app/hooks/useAccessibility";
import { useLanguage } from "@/app/contexts/LanguageContext";
import {
  getAllKnownTrailCodes,
  getDeterministicTrailCode,
  getOrGenerateTrailAccessCode,
  getUnlockedTrails,
  isTrilhaPaga,
  isTrilhaPrivada,
  unlockTrail,
} from "@/app/services/trilhaAcessoService";
import { listarTodasTransacoes } from "@/app/services/pagamentoService";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

interface UserInfo {
  _id?: string;
  id?: string;
  nome?: string;
  tipoUsuario?: string;
}

export default function Home() {
  const router = useRouter();
  const backgroundImage = useBackgroundImage("pages");
  const { language, t } = useLanguage();
  const [token, setToken] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<UserInfo | null>(null);

  const [continueTrilhas, setContinueTrilhas] = useState<CarrouselTrilha[]>([]);
  const [novidades, setNovidades] = useState<CarrouselTrilha[]>([]);
  const [populares, setPopulares] = useState<CarrouselTrilha[]>([]);

  const [loadingContinue, setLoadingContinue] = useState(true);
  const [loadingNovidades, setLoadingNovidades] = useState(true);
  const [loadingPopulares, setLoadingPopulares] = useState(true);

  // Filtros rápidos (espelhando o Mobile)
  const [filtroDisponibilidade, setFiltroDisponibilidade] = useState<
    "todas" | "abertas" | "privadas"
  >("todas");
  const [filtroPagamento, setFiltroPagamento] = useState<
    "todas" | "gratuitas" | "pagas"
  >("todas");

  // Acesso a trilhas privadas e compradas
  const [unlockedIds, setUnlockedIds] = useState<string[]>([]);
  const [purchasedIds, setPurchasedIds] = useState<string[]>([]);
  const [unlockModalTrail, setUnlockModalTrail] =
    useState<CarrouselTrilha | null>(null);

  // Modal de acesso direto por código (aluno)
  const [enterCodeOpen, setEnterCodeOpen] = useState(false);
  const [directCode, setDirectCode] = useState("");
  const [directCodeError, setDirectCodeError] = useState<string | null>(null);
  const [directCodeLoading, setDirectCodeLoading] = useState(false);

  // Modal de QR Code / Código (professor/admin)
  const [qrModalTrail, setQrModalTrail] = useState<{
    id: string;
    titulo: string;
    codigo: string;
  } | null>(null);

  useAccessibleLoading(
    loadingNovidades || loadingPopulares || loadingContinue,
    false,
    novidades.length === 0 &&
      populares.length === 0 &&
      continueTrilhas.length === 0,
    "trilhas"
  );

  const refreshAccessState = useCallback((userId?: string) => {
    setUnlockedIds(getUnlockedTrails());
    const txs = listarTodasTransacoes();
    const bought = txs
      .filter(
        (tx) =>
          tx.status === "CONCLUIDO" && (!userId || tx.compradorId === userId)
      )
      .map((tx) => tx.trilhaId);
    setPurchasedIds(bought);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();
    const savedToken = localStorage.getItem("token");

    const requestInit: RequestInit = {
      headers: savedToken
        ? { Authorization: `Bearer ${savedToken}` }
        : undefined,
      signal: abortController.signal,
    };

    const getMappedIdioma = (lang: string) => {
      if (lang === "en-US") return "Inglês";
      if (lang === "es-ES") return "Espanhol";
      return "Português";
    };
    const mappedIdioma = getMappedIdioma(language);

    const fetchUser = async () => {
      if (!savedToken) {
        refreshAccessState();
        return;
      }
      try {
        const res = await fetch(`${API_URL}/api/users/me`, requestInit);
        if (res.ok && isMounted) {
          const u = await res.json();
          setCurrentUser(u);
          refreshAccessState(u?._id || u?.id);
        } else {
          refreshAccessState();
        }
      } catch {
        refreshAccessState();
      }
    };

    const fetchNovidades = async () => {
      if (isMounted) setLoadingNovidades(true);
      try {
        const res = await fetch(
          `${API_URL}/api/trilhas/novidades?idioma=${encodeURIComponent(
            mappedIdioma
          )}`,
          requestInit
        );
        if (!res.ok || !isMounted) {
          if (isMounted) {
            setNovidades([]);
            setLoadingNovidades(false);
          }
          return;
        }
        const data = await res.json();
        if (isMounted) {
          setNovidades(Array.isArray(data) ? data : []);
          setLoadingNovidades(false);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (isMounted) {
          setNovidades([]);
          setLoadingNovidades(false);
        }
      }
    };

    const fetchPopulares = async () => {
      if (isMounted) setLoadingPopulares(true);
      try {
        const res = await fetch(
          `${API_URL}/api/trilhas/populares?idioma=${encodeURIComponent(
            mappedIdioma
          )}`,
          requestInit
        );
        if (!res.ok || !isMounted) {
          if (isMounted) {
            setPopulares([]);
            setLoadingPopulares(false);
          }
          return;
        }
        const data = await res.json();
        if (isMounted) {
          setPopulares(Array.isArray(data) ? data : []);
          setLoadingPopulares(false);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (isMounted) {
          setPopulares([]);
          setLoadingPopulares(false);
        }
      }
    };

    const fetchContinue = async () => {
      if (!savedToken) {
        if (isMounted) setLoadingContinue(false);
        return;
      }
      if (isMounted) setLoadingContinue(true);
      try {
        const res = await fetch(
          `${API_URL}/api/trilhas/continue?idioma=${encodeURIComponent(
            mappedIdioma
          )}`,
          {
            headers: { Authorization: `Bearer ${savedToken}` },
            signal: abortController.signal,
          }
        );
        if (!res.ok || !isMounted) {
          if (isMounted) {
            setContinueTrilhas([]);
            setLoadingContinue(false);
          }
          return;
        }
        const data = await res.json();
        if (isMounted) {
          setContinueTrilhas(Array.isArray(data) ? data : []);
          setLoadingContinue(false);
        }
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (isMounted) {
          setContinueTrilhas([]);
          setLoadingContinue(false);
        }
      }
    };

    void fetchUser();
    void fetchNovidades();
    void fetchPopulares();
    void fetchContinue();

    if (savedToken && isMounted) setToken(savedToken);

    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, [language, refreshAccessState]);

  const isStaff =
    currentUser?.tipoUsuario === "PROFESSOR" ||
    currentUser?.tipoUsuario === "ADMINISTRADOR" ||
    currentUser?.tipoUsuario === "OWNER";

  const currentUserId = currentUser?._id || currentUser?.id;

  const navigateToTrilha = useCallback(
    (id: string) => {
      if (token) {
        fetch(`${API_URL}/api/trilhas/visualizar/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        }).catch(console.error);
      }
      window.location.href = `/trilha?trilhaId=${id}`;
    },
    [token]
  );

  const handleCardClick = useCallback(
    (item: CarrouselTrilha) => {
      const isPrivate = isTrilhaPrivada(item);
      const isCreator =
        Boolean(currentUserId) &&
        (item.criadoPor === currentUserId ||
          (typeof item.criadoPor === "object" &&
            (item.criadoPor?._id === currentUserId ||
              item.criadoPor?.id === currentUserId)) ||
          item.usuario?._id === currentUserId);

      // Se aberta, professor/staff/criador, ou já desbloqueada -> abre direto a trilha
      if (!isPrivate || isStaff || isCreator || unlockedIds.includes(item._id)) {
        navigateToTrilha(item._id);
        return;
      }

      // Trilha privada bloqueada -> solicita código antes de entrar
      setUnlockModalTrail(item);
    },
    [currentUserId, isStaff, unlockedIds, navigateToTrilha]
  );

  const handleViewCode = useCallback((item: CarrouselTrilha) => {
    const code =
      getOrGenerateTrailAccessCode(
        item._id,
        item.codigoAcesso,
        item.disponibilidade
      ) || getDeterministicTrailCode(item._id);
    setQrModalTrail({
      id: item._id,
      titulo: item.titulo,
      codigo: code,
    });
  }, []);

  // Filtragem aplicada aos carrosséis
  const hasActiveFilter =
    filtroDisponibilidade !== "todas" || filtroPagamento !== "todas";

  const applyQuickFilters = useCallback(
    (list: CarrouselTrilha[]) => {
      if (!hasActiveFilter) return list;
      return list.filter((item) => {
        const priv = isTrilhaPrivada(item);
        const paid = isTrilhaPaga(item);
        if (filtroDisponibilidade === "abertas" && priv) return false;
        if (filtroDisponibilidade === "privadas" && !priv) return false;
        if (filtroPagamento === "gratuitas" && paid) return false;
        if (filtroPagamento === "pagas" && !paid) return false;
        return true;
      });
    },
    [hasActiveFilter, filtroDisponibilidade, filtroPagamento]
  );

  const allLoadedTrails = useMemo(() => {
    const map = new Map<string, CarrouselTrilha>();
    [...continueTrilhas, ...novidades, ...populares].forEach((tr) => {
      if (tr?._id && !map.has(tr._id)) map.set(tr._id, tr);
    });
    return Array.from(map.values());
  }, [continueTrilhas, novidades, populares]);

  const filteredAllTrails = useMemo(
    () => (hasActiveFilter ? applyQuickFilters(allLoadedTrails) : []),
    [hasActiveFilter, applyQuickFilters, allLoadedTrails]
  );

  // Busca e desbloqueio direto pelo código (ex: TRL-8K4M9Q)
  const handleDirectCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = directCode.trim().toUpperCase();
    if (!raw) {
      setDirectCodeError("Digite um código de acesso (ex: TRL-8K4M9Q).");
      return;
    }

    setDirectCodeLoading(true);
    setDirectCodeError(null);

    try {
      const withPrefix = raw.startsWith("TRL-") ? raw : `TRL-${raw}`;
      const withoutPrefix = raw.replace(/^TRL-/, "");
      const known = getAllKnownTrailCodes();

      // 1. Verifica nas trilhas carregadas + códigos locais conhecidos
      let matchedId: string | null = null;
      for (const [tid, code] of Object.entries(known)) {
        const c = code.trim().toUpperCase();
        if (c === raw || c === withPrefix || c === withoutPrefix) {
          matchedId = tid;
          break;
        }
      }

      if (!matchedId) {
        const localMatch = allLoadedTrails.find((tr) => {
          const sCode = tr.codigoAcesso?.trim().toUpperCase();
          const dCode = getDeterministicTrailCode(tr._id);
          return (
            (sCode &&
              (sCode === raw ||
                sCode === withPrefix ||
                sCode === withoutPrefix)) ||
            dCode === raw ||
            dCode === withPrefix ||
            dCode === withoutPrefix
          );
        });
        if (localMatch) matchedId = localMatch._id;
      }

      // 2. Se ainda não encontrou, busca a lista completa no backend existente (/api/trilhas)
      if (!matchedId) {
        try {
          const res = await fetch(`${API_URL}/api/trilhas`, {
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          });
          if (res.ok) {
            const allApiTrails: CarrouselTrilha[] = await res.json();
            if (Array.isArray(allApiTrails)) {
              const apiMatch = allApiTrails.find((tr) => {
                const sCode = tr.codigoAcesso?.trim().toUpperCase();
                const dCode = getDeterministicTrailCode(tr._id);
                return (
                  (sCode &&
                    (sCode === raw ||
                      sCode === withPrefix ||
                      sCode === withoutPrefix)) ||
                  dCode === raw ||
                  dCode === withPrefix ||
                  dCode === withoutPrefix
                );
              });
              if (apiMatch) matchedId = apiMatch._id;
            }
          }
        } catch {
          // silencioso
        }
      }

      if (matchedId) {
        unlockTrail(matchedId);
        refreshAccessState(currentUserId);
        setEnterCodeOpen(false);
        setDirectCode("");
        router.push(`/trilha?trilhaId=${matchedId}&code=${encodeURIComponent(withPrefix)}`);
      } else {
        setDirectCodeError(
          "Nenhuma trilha encontrada para este código. Verifique se digitou corretamente."
        );
      }
    } finally {
      setDirectCodeLoading(false);
    }
  };

  return (
    <>
      {/* Microsoft Clarity Script */}
      <Script id="microsoft-clarity" strategy="afterInteractive">
        {`
          (function(c,l,a,r,i,t,y){
            c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
            t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
            y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "tvolq13xii");
        `}
      </Script>

      <PageWrapper
        title="Home"
        description="Página inicial com trilhas de aprendizado"
      >
        <div
          className="min-h-screen bg-cover bg-center bg-no-repeat relative"
          style={{
            backgroundImage: `url('${backgroundImage}')`,
            backgroundColor: "var(--bg-page)",
            backgroundAttachment: "local",
          }}
        >
          <div className="relative z-10 flex flex-col min-h-screen">
            <Topo />

            <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 pb-12 pt-4 sm:pt-5 space-y-7 sm:space-y-8">
              {/* Barra de Filtros Rápidos + Acesso por Código (padrão Mobile, 100% responsiva) */}
              <div
                className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-[var(--bg-card)]/90 backdrop-blur-md border border-[var(--border-color)] shadow-md"
                style={{
                  backgroundColor: "var(--bg-card)",
                  borderColor: "var(--border-color)",
                }}
              >
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-[var(--text-secondary)] mr-1 shrink-0">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500" />
                    Filtrar:
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setFiltroDisponibilidade("todas");
                      setFiltroPagamento("todas");
                    }}
                    className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      !hasActiveFilter
                        ? "bg-indigo-600 text-white border-indigo-500 shadow"
                        : "bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-indigo-400"
                    }`}
                  >
                    Todas
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setFiltroPagamento((p) =>
                        p === "gratuitas" ? "todas" : "gratuitas"
                      )
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      filtroPagamento === "gratuitas"
                        ? "bg-teal-600 text-white border-teal-500 shadow"
                        : "bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-teal-400"
                    }`}
                  >
                    <Gift className="w-3.5 h-3.5" />
                    Gratuitas
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setFiltroPagamento((p) =>
                        p === "pagas" ? "todas" : "pagas"
                      )
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      filtroPagamento === "pagas"
                        ? "bg-amber-500 text-slate-950 border-amber-400 shadow"
                        : "bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-amber-400"
                    }`}
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    Pagas
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setFiltroDisponibilidade((d) =>
                        d === "abertas" ? "todas" : "abertas"
                      )
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      filtroDisponibilidade === "abertas"
                        ? "bg-sky-600 text-white border-sky-500 shadow"
                        : "bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-sky-400"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Abertas
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setFiltroDisponibilidade((d) =>
                        d === "privadas" ? "todas" : "privadas"
                      )
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border transition cursor-pointer ${
                      filtroDisponibilidade === "privadas"
                        ? "bg-violet-600 text-white border-violet-500 shadow"
                        : "bg-[var(--bg-input)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-violet-400"
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Privadas
                  </button>

                  {hasActiveFilter && (
                    <button
                      type="button"
                      onClick={() => {
                        setFiltroDisponibilidade("todas");
                        setFiltroPagamento("todas");
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-bold text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Limpar
                    </button>
                  )}
                </div>

                {/* Botão Entrar com Código de Trilha Privada */}
                <button
                  type="button"
                  onClick={() => {
                    setDirectCode("");
                    setDirectCodeError(null);
                    setEnterCodeOpen(true);
                  }}
                  className="w-full sm:w-auto xl:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-extrabold shadow-md transition cursor-pointer"
                >
                  <Key className="w-3.5 h-3.5" />
                  <span>Entrar com Código Privado</span>
                </button>
              </div>

              {/* Resultados Filtrados (quando algum filtro rápido está ativo) */}
              {hasActiveFilter ? (
                <Section
                  title="Trilhas Filtradas"
                  subtitle={`${filteredAllTrails.length} trilha(s) encontrada(s) com os filtros selecionados`}
                  icon={<SlidersHorizontal className="w-5 h-5 text-indigo-500" />}
                  count={filteredAllTrails.length}
                >
                  <Carrousel
                    items={filteredAllTrails}
                    onCardClick={handleCardClick}
                    onViewCode={handleViewCode}
                    purchasedIds={purchasedIds}
                    unlockedIds={unlockedIds}
                    canViewCodes={isStaff}
                    currentUserId={currentUserId}
                  />
                </Section>
              ) : (
                <>
                  {/* Seção "Continue" */}
                  {!loadingContinue && continueTrilhas.length > 0 && (
                    <Section
                      title={t("home.continue") || "Continue"}
                      subtitle="Retome exatamente de onde parou na sua jornada"
                      icon={<PlayCircle className="w-5 h-5 text-emerald-500" />}
                      count={continueTrilhas.length}
                    >
                      <Carrousel
                        items={continueTrilhas}
                        onCardClick={handleCardClick}
                        onViewCode={handleViewCode}
                        purchasedIds={purchasedIds}
                        unlockedIds={unlockedIds}
                        canViewCodes={isStaff}
                        currentUserId={currentUserId}
                      />
                    </Section>
                  )}

                  {/* Seção "Novidades" */}
                  <Section
                    title={t("home.news") || "Novidades"}
                    subtitle="Trilhas recém-publicadas pelos professores da plataforma"
                    icon={<Sparkles className="w-5 h-5 text-amber-500" />}
                    count={loadingNovidades ? undefined : novidades.length}
                  >
                    <Carrousel
                      items={novidades}
                      loading={loadingNovidades}
                      onCardClick={handleCardClick}
                      onViewCode={handleViewCode}
                      purchasedIds={purchasedIds}
                      unlockedIds={unlockedIds}
                      canViewCodes={isStaff}
                      currentUserId={currentUserId}
                    />
                  </Section>

                  {/* Seção "Melhores para você" */}
                  <Section
                    title={t("home.bestForYou") || "Melhores para você"}
                    subtitle="As trilhas mais populares e recomendadas para o seu estudo"
                    icon={<Flame className="w-5 h-5 text-rose-500" />}
                    count={loadingPopulares ? undefined : populares.length}
                  >
                    <Carrousel
                      items={populares}
                      loading={loadingPopulares}
                      onCardClick={handleCardClick}
                      onViewCode={handleViewCode}
                      purchasedIds={purchasedIds}
                      unlockedIds={unlockedIds}
                      canViewCodes={isStaff}
                      currentUserId={currentUserId}
                    />
                  </Section>
                </>
              )}
            </main>

            <Footer />
          </div>
        </div>
      </PageWrapper>

      {/* Modal de Desbloqueio de Trilha Privada clicada */}
      <PrivateTrailUnlockModal
        visible={Boolean(unlockModalTrail)}
        onClose={() => setUnlockModalTrail(null)}
        trilha={unlockModalTrail}
        onUnlocked={(tid) => {
          refreshAccessState(currentUserId);
          setUnlockModalTrail(null);
          navigateToTrilha(tid);
        }}
      />

      {/* Modal de Acesso Direto por Código */}
      <AnimatePresence>
        {enterCodeOpen && (
          <div
            className="fixed inset-0 z-[1200] flex items-end sm:items-center justify-center p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Entrar com Código de Trilha Privada"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !directCodeLoading && setEnterCodeOpen(false)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative z-10 w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[var(--bg-card)] border-2 border-b-0 sm:border-b-2 border-[var(--border-color)] shadow-2xl p-5 sm:p-6 text-center"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
              }}
            >
              <button
                type="button"
                onClick={() => setEnterCodeOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-input)] cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-violet-600 flex items-center justify-center shadow-lg shadow-violet-600/30">
                <Key className="w-7 h-7 text-white" />
              </div>

              <h2 className="text-xl font-extrabold text-[var(--text-primary)] mb-1">
                Entrar com Código Privado
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mb-5 leading-relaxed">
                Insira o código exclusivo fornecido pelo seu professor para desbloquear e abrir a trilha diretamente.
              </p>

              <form onSubmit={handleDirectCodeSubmit} className="space-y-3">
                {directCodeError && (
                  <div className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-500 text-xs font-bold">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{directCodeError}</span>
                  </div>
                )}

                <input
                  type="text"
                  value={directCode}
                  onChange={(e) => {
                    setDirectCode(e.target.value.toUpperCase());
                    setDirectCodeError(null);
                  }}
                  placeholder="Ex: TRL-8K4M9Q"
                  autoFocus
                  className="w-full px-4 py-3 rounded-xl border-2 border-[var(--border-color)] bg-[var(--bg-input)] text-[var(--text-primary)] text-center font-mono text-base font-black tracking-[0.18em] uppercase focus:outline-none focus:border-violet-500"
                />

                <button
                  type="submit"
                  disabled={directCodeLoading}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-sm font-extrabold shadow-lg transition cursor-pointer"
                >
                  {directCodeLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Buscando trilha...</span>
                    </>
                  ) : (
                    <>
                      <span>Desbloquear e Acessar</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal QR Code / Código para Professores */}
      <QRCodeModal
        visible={Boolean(qrModalTrail)}
        onClose={() => setQrModalTrail(null)}
        trilhaId={qrModalTrail?.id}
        trilhaTitulo={qrModalTrail?.titulo}
        codigoAcesso={qrModalTrail?.codigo}
      />
    </>
  );
}

function Section({
  title,
  subtitle,
  icon,
  count,
  children,
}: {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  count?: number;
  children: React.ReactNode;
}) {
  const sectionId = `section-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section className="w-full space-y-3" aria-labelledby={sectionId}>
      <div
        className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 rounded-2xl bg-[var(--bg-card)]/90 backdrop-blur-md border border-[var(--border-color)] shadow-sm"
        style={{
          backgroundColor: "var(--bg-card)",
          borderColor: "var(--border-color)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {icon && (
            <div className="w-10 h-10 rounded-xl bg-[var(--bg-input)] border border-[var(--border-color)] flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <h2
              id={sectionId}
              className="text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tracking-tight"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {typeof count === "number" && (
          <span className="px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-500 dark:text-indigo-300 text-xs font-extrabold">
            {count} {count === 1 ? "trilha" : "trilhas"}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
