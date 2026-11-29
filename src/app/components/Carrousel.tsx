"use client";

import {
  ChevronRightIcon,
  ChevronLeftIcon,
  Lock,
  Globe,
  DollarSign,
  CheckCircle2,
  Key,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { useRef, useState, useEffect, useCallback } from "react";
import { useLanguage } from "@/app/contexts/LanguageContext";
import { isTrilhaPrivada, isTrilhaPaga } from "@/app/services/trilhaAcessoService";

const getMateriaKey = (materia: string): string => {
  switch (materia) {
    case "Todas": return "subjects.all";
    case "Matemática": return "subjects.math";
    case "Português": return "subjects.portuguese";
    case "História": return "subjects.history";
    case "Geografia": return "subjects.geography";
    case "Ciências": return "subjects.science";
    case "Biologia": return "subjects.biology";
    case "Física": return "subjects.physics";
    case "Química": return "subjects.chemistry";
    case "Inglês": return "subjects.english";
    case "Espanhol": return "subjects.spanish";
    case "Artes": return "subjects.arts";
    case "Educação Física": return "subjects.physicalEducation";
    case "Filosofia": return "subjects.philosophy";
    case "Sociologia": return "subjects.sociology";
    case "Literatura": return "subjects.literature";
    default: return "";
  }
};

const getDifficultyKey = (difficulty: string): string => {
  const norm = (difficulty || "").toLowerCase();
  if (norm === "facil" || norm === "fácil") return "common.easy";
  if (norm === "medio" || norm === "médio") return "common.medium";
  if (norm === "dificil" || norm === "difícil") return "common.hard";
  return "";
};

const getDifficultyBadgeStyle = (difficulty: string): string => {
  const norm = (difficulty || "").toLowerCase();
  if (norm === "facil" || norm === "fácil") {
    return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30";
  }
  if (norm === "medio" || norm === "médio") {
    return "bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30";
  }
  if (norm === "dificil" || norm === "difícil") {
    return "bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30";
  }
  return "bg-slate-500/15 text-[var(--text-secondary)] border-[var(--border-color)]";
};

export interface CarrouselTrilha {
  _id: string;
  titulo: string;
  descricao: string;
  materia: string;
  dificuldade: string;
  image?: string;
  imagem?: string;
  disponibilidade?: string;
  pagamento?: string;
  preco?: number | string;
  codigoAcesso?: string;
  criadoPor?: string | { _id?: string; id?: string; nome?: string };
  usuario?: { _id?: string; nome?: string };
}

interface Props {
  items?: CarrouselTrilha[];
  onClick?: (id: string) => void;
  onCardClick?: (item: CarrouselTrilha) => void;
  onViewCode?: (item: CarrouselTrilha) => void;
  purchasedIds?: string[];
  unlockedIds?: string[];
  canViewCodes?: boolean;
  currentUserId?: string;
  loading?: boolean;
}

export default function Carrousel({
  items = [],
  onClick,
  onCardClick,
  onViewCode,
  purchasedIds = [],
  unlockedIds = [],
  canViewCodes = false,
  currentUserId,
  loading = false,
}: Props) {
  const { t } = useLanguage();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener("resize", updateScrollState);
    return () => window.removeEventListener("resize", updateScrollState);
  }, [items.length, updateScrollState]);

  const scrollByCards = (direction: -1 | 1) => {
    const container = scrollRef.current;
    if (!container) return;
    const firstCard = container.querySelector(
      "[data-carousel-card]"
    ) as HTMLElement | null;
    if (!firstCard) return;

    const gap = parseInt(window.getComputedStyle(container).gap || "20", 10) || 20;
    const step = (firstCard.offsetWidth + gap) * (window.innerWidth >= 1024 ? 2 : 1);

    if (direction === -1 && container.scrollLeft <= 2) {
      container.scrollTo({ left: container.scrollWidth, behavior: "smooth" });
    } else if (
      direction === 1 &&
      container.scrollLeft + container.clientWidth >= container.scrollWidth - 2
    ) {
      container.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      container.scrollBy({ left: direction * step, behavior: "smooth" });
    }
  };

  if (loading) {
    return (
      <div
        className="w-full py-3"
        role="status"
        aria-live="polite"
        aria-label="Carregando trilhas"
      >
        <div className="flex gap-5 overflow-hidden px-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="shrink-0 w-[260px] sm:w-[285px] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] overflow-hidden animate-pulse"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
              }}
            >
              <div className="h-44 bg-slate-500/20" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-3/4 rounded bg-slate-500/20" />
                <div className="h-3 w-full rounded bg-slate-500/15" />
                <div className="h-3 w-2/3 rounded bg-slate-500/15" />
                <div className="pt-2 flex justify-between">
                  <div className="h-5 w-20 rounded-full bg-slate-500/20" />
                  <div className="h-5 w-16 rounded-full bg-slate-500/20" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div
        className="w-full py-8 px-4 rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)]/60 text-center"
        role="status"
        aria-live="polite"
      >
        <BookOpen className="w-8 h-8 mx-auto mb-2 text-[var(--text-muted)] opacity-60" />
        <p className="text-sm font-semibold text-[var(--text-secondary)]">
          {t("search.noResults") || "Nenhuma trilha encontrada."}
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative w-full group/carousel py-2"
      role="region"
      aria-label="Carrossel de trilhas"
    >
      {/* Seta Esquerda Flutuante */}
      <button
        type="button"
        onClick={() => scrollByCards(-1)}
        aria-label="Rolar carrossel para a esquerda"
        className={`hidden md:flex items-center justify-center absolute left-0 lg:-left-3 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border-2 border-[var(--border-color)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] shadow-xl backdrop-blur-md transition-all duration-200 hover:scale-110 hover:border-indigo-500 hover:text-indigo-500 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] ${
          canScrollLeft ? "opacity-95" : "opacity-50 hover:opacity-100"
        }`}
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <ChevronLeftIcon className="w-6 h-6" aria-hidden="true" />
      </button>

      {/* Track horizontal com snap suave */}
      <div
        ref={scrollRef}
        onScroll={updateScrollState}
        className="flex overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory gap-3.5 sm:gap-5 px-1 md:px-3 py-3"
        role="list"
        aria-label={`${items.length} trilhas disponíveis`}
      >
        {items.map((item) => {
          const isPrivate = isTrilhaPrivada(item);
          const isPaid = isTrilhaPaga(item);
          const isPurchased = purchasedIds.includes(item._id);
          const isUnlocked = unlockedIds.includes(item._id);
          const precoNumerico = isPaid
            ? Number(item.preco) > 0
              ? Number(item.preco)
              : 29.9
            : 0;
          const precoFormatado = precoNumerico.toFixed(2).replace(".", ",");

          const isCreator =
            Boolean(currentUserId) &&
            (item.criadoPor === currentUserId ||
              (typeof item.criadoPor === "object" &&
                (item.criadoPor?._id === currentUserId ||
                  item.criadoPor?.id === currentUserId)) ||
              item.usuario?._id === currentUserId);
          const showTeacherCodeBtn =
            isPrivate && (canViewCodes || isCreator) && Boolean(onViewCode);

          const coverSrc = item.image || item.imagem || "/img/fases/montanha.jpg";
          const subjectLabel = t(getMateriaKey(item.materia)) || item.materia;
          const diffLabel =
            t(getDifficultyKey(item.dificuldade)) || item.dificuldade || "Fácil";

          const handleTrigger = () => {
            if (onCardClick) {
              onCardClick(item);
            } else {
              onClick?.(item._id);
            }
          };

          return (
            <article
              key={item._id}
              data-carousel-card
              onClick={handleTrigger}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleTrigger();
                }
              }}
              role="listitem"
              tabIndex={0}
              aria-label={`${t("trail.title") || "Trilha"}: ${item.titulo}. ${
                item.descricao
              }. ${t("common.subject") || "Matéria"}: ${subjectLabel}. ${
                t("common.difficulty") || "Dificuldade"
              }: ${diffLabel}`}
              className="group/card snap-start shrink-0 w-[78vw] max-w-[272px] sm:w-[278px] sm:max-w-none md:w-[292px] flex flex-col rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] shadow-md hover:shadow-2xl hover:-translate-y-1.5 hover:border-indigo-500/60 cursor-pointer transition-all duration-300 overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]"
              style={{
                backgroundColor: "var(--bg-card)",
                borderColor: "var(--border-color)",
              }}
            >
              {/* Capa + Badges flutuantes */}
              <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                <img
                  src={coverSrc}
                  alt={`Imagem da trilha ${item.titulo}`}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover/card:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = "/img/fases/montanha.jpg";
                  }}
                />
                {/* Scrim sutil para legibilidade das badges */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/30 pointer-events-none" />

                {/* Top Floating Badges (igual ao Mobile) */}
                <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                  {/* Badge de Pagamento */}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white shadow-md backdrop-blur-sm ${
                      isPurchased
                        ? "bg-emerald-600/95"
                        : isPaid
                        ? "bg-amber-500/95 text-slate-950"
                        : "bg-teal-600/90"
                    }`}
                  >
                    {isPurchased ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Adquirida</span>
                      </>
                    ) : isPaid ? (
                      <>
                        <DollarSign className="w-3 h-3" />
                        <span>R$ {precoFormatado}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Gratuita</span>
                      </>
                    )}
                  </span>

                  {/* Badge de Disponibilidade */}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold text-white shadow-md backdrop-blur-sm ${
                      isPrivate ? "bg-violet-600/95" : "bg-sky-600/90"
                    }`}
                  >
                    {isPrivate ? (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>{isUnlocked ? "Liberada" : "Privada"}</span>
                      </>
                    ) : (
                      <>
                        <Globe className="w-3 h-3" />
                        <span>Aberta</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Pill da Matéria no canto inferior esquerdo da imagem */}
                <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-black/65 border border-white/15 text-white text-[11px] font-bold backdrop-blur-sm truncate max-w-[70%]">
                    {subjectLabel}
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-extrabold backdrop-blur-md bg-black/60 text-white border-white/20`}
                  >
                    {diffLabel}
                  </span>
                </div>
              </div>

              {/* Conteúdo do Card */}
              <div className="flex-1 flex flex-col justify-between p-4 gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-[var(--text-primary)] line-clamp-2 leading-snug group-hover/card:text-indigo-500 transition-colors">
                    {item.titulo}
                  </h3>
                  {item.descricao && (
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1.5 leading-relaxed">
                      {item.descricao}
                    </p>
                  )}
                </div>

                {/* Rodapé do Card */}
                <div className="pt-2.5 border-t border-[var(--border-color)] flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full border text-[11px] font-extrabold ${getDifficultyBadgeStyle(
                      item.dificuldade
                    )}`}
                  >
                    {diffLabel}
                  </span>

                  <div className="flex items-center gap-1.5">
                    {showTeacherCodeBtn && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewCode?.(item);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-[11px] font-extrabold transition cursor-pointer"
                        title="Ver código de acesso e QR Code"
                      >
                        <Key className="w-3 h-3" />
                        <span>Código</span>
                      </button>
                    )}

                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                        isPurchased
                          ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                          : isPaid
                          ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                          : "bg-teal-500/15 text-teal-600 dark:text-teal-300"
                      }`}
                    >
                      {isPurchased
                        ? "Adquirida ✓"
                        : isPaid
                        ? `R$ ${precoFormatado}`
                        : "Grátis"}
                    </span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Seta Direita Flutuante */}
      <button
        type="button"
        onClick={() => scrollByCards(1)}
        aria-label="Rolar carrossel para a direita"
        className={`hidden md:flex items-center justify-center absolute right-0 lg:-right-3 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border-2 border-[var(--border-color)] bg-[var(--bg-card)]/95 text-[var(--text-primary)] shadow-xl backdrop-blur-md transition-all duration-200 hover:scale-110 hover:border-indigo-500 hover:text-indigo-500 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] ${
          canScrollRight ? "opacity-95" : "opacity-50 hover:opacity-100"
        }`}
        style={{ backgroundColor: "var(--bg-card)" }}
      >
        <ChevronRightIcon className="w-6 h-6 translate-x-[1px]" aria-hidden="true" />
      </button>
    </div>
  );
}
