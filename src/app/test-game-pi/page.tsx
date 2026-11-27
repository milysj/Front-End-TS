"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Sparkles,
  Swords,
  Zap,
  Shield,
  Trophy,
  Compass,
  RotateCcw,
  Maximize2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  Sword,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import GameGuideModal from "@/app/components/game/GameGuideModal";
import {
  getThematicQuestions,
  ThemeKey,
} from "@/game/data/thematicQuestions";
import { GAME_MODES_CONFIG } from "@/game/data/gameModesData";
import { GameModeId } from "@/game/types";

const BIOMES: Array<{ id: ThemeKey; label: string; emoji: string }> = [
  { id: "castelo", label: "Castelo", emoji: "🏰" },
  { id: "montanha", label: "Montanha", emoji: "🏔️" },
  { id: "deserto", label: "Deserto", emoji: "🏜️" },
  { id: "vila", label: "Vila", emoji: "🏘️" },
  { id: "vazio_cosmico", label: "Vazio Cósmico", emoji: "🌌" },
];

const HERO_PRESETS: Array<{
  id: "samurai" | "mago" | "guerreiro";
  label: string;
  skins: Array<{ id: string; label: string }>;
}> = [
  {
    id: "samurai",
    label: "⚔️ Samurai Kaito",
    skins: [
      { id: "samurai_ronin", label: "Kaito Ronin" },
      { id: "samurai_cyber_void", label: "Cyber-Void" },
      { id: "samurai_shogun_solar", label: "Shogun Solar" },
      { id: "samurai_shinobi_sombra", label: "Shinobi Sombrio" },
    ],
  },
  {
    id: "mago",
    label: "🔮 Mago Valerius",
    skins: [
      { id: "mago_arcanista", label: "Valerius Arcano" },
      { id: "mago_necromante_espectral", label: "Valerius das Sombras" },
    ],
  },
  {
    id: "guerreiro",
    label: "🛡️ Guerreiro Boran",
    skins: [
      { id: "guerreiro_templario", label: "Boran da Ordem" },
      { id: "guerreiro_berserker_lava", label: "Boran Vulcânico" },
    ],
  },
];

const MODE_LIST: Array<{ id: GameModeId; short: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "campanha", short: "Campanha", icon: Swords },
  { id: "sobrevivencia", short: "Torre", icon: Shield },
  { id: "boss_rush", short: "Boss Rush", icon: Trophy },
  { id: "speedrun", short: "Speedrun", icon: Zap },
  { id: "mundo_aberto", short: "Mundo Aberto", icon: Compass },
];

export default function TestGamePi() {
  const router = useRouter();

  const [modo, setModo] = useState<GameModeId>("campanha");
  const [tema, setTema] = useState<ThemeKey>("castelo");
  const [phase, setPhase] = useState<number>(0);
  const [hero, setHero] = useState<"samurai" | "mago" | "guerreiro">("samurai");
  const [skin, setSkin] = useState<string>("samurai_ronin");
  const [iframeKey, setIframeKey] = useState<number>(1);
  const [fimDeJogo, setFimDeJogo] = useState<"vitoria" | "derrota" | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<"trail" | "game" | "ai" | "tips">("game");
  const [toolbarOpen, setToolbarOpen] = useState(true);
  const [ready, setReady] = useState(false);

  const heroEntry = HERO_PRESETS.find((h) => h.id === hero) || HERO_PRESETS[0];

  const syncGameData = useCallback(
    (
      nextTema: ThemeKey,
      nextPhase: number,
      nextModo: GameModeId,
      nextHero: "samurai" | "mago" | "guerreiro",
      nextSkin: string
    ) => {
      const perguntasOriginais = getThematicQuestions(nextTema, nextPhase);
      const perguntasFinais = perguntasOriginais.map((p: any) => {
        const alts = [...(p.alternativas || [])];
        const correctText =
          typeof p.respostaCorreta === "number"
            ? alts[p.respostaCorreta]
            : p.respostaCorreta || alts[0] || "";
        for (let i = alts.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [alts[i], alts[j]] = [alts[j], alts[i]];
        }
        const idx = Math.max(0, alts.indexOf(correctText));
        return {
          ...p,
          alternativas: alts,
          respostaCorreta: correctText,
          indiceRespostaCorreta: idx,
          indiceRespostaCorrecta: idx,
          respostaCorretaIndex: idx,
          _T5: p.enunciado,
          _U5: alts,
          _V5: idx,
        };
      });

      const prepared = {
        faseId: `sandbox_${nextTema}_${nextPhase + 1}`,
        trilhaId: nextTema,
        trilhaTitulo: `Trilha ${nextTema.replace("_", " ").toUpperCase()}`,
        trilhaTema: nextTema,
        cenario: nextTema,
        ordem: nextPhase + 1,
        phaseIndex: nextPhase,
        totalPhasesInTrail: 4,
        fasesDaTrilha: [0, 1, 2, 3].map((idx) => ({
          _id: `sandbox_${nextTema}_${idx + 1}`,
          titulo: `Fase ${idx + 1} - ${nextTema.toUpperCase()}`,
          ordem: idx + 1,
          perguntas: getThematicQuestions(nextTema, idx),
        })),
        titulo: `Fase ${nextPhase + 1} (${GAME_MODES_CONFIG[nextModo].name})`,
        modoJogo: nextModo,
        personagem_selecionado: nextHero,
        skin_selecionada: nextSkin,
        perguntas: perguntasFinais,
        _q5: `sandbox_${nextTema}_${nextPhase + 1}`,
        _s5: `Trilha ${nextTema.toUpperCase()}`,
        _u5: nextHero,
        _D5: nextTema,
        _M5: perguntasFinais,
      };

      if (typeof window !== "undefined") {
        (window as any).gameData = prepared;
        try {
          sessionStorage.setItem("estudemy_game_data", JSON.stringify(prepared));
          localStorage.setItem("estudemy_game_data", JSON.stringify(prepared));
          localStorage.setItem(
            "estudemy_selected_hero",
            nextHero === "mago"
              ? "Mago"
              : nextHero === "guerreiro"
              ? "Guerreiro"
              : "Samurai"
          );
          localStorage.setItem("estudemy_hero_skin", nextSkin);
        } catch {
          // ignore
        }
      }
    },
    []
  );

  // Carrega herói/skin salvos no primeiro mount
  useEffect(() => {
    let initialHero: "samurai" | "mago" | "guerreiro" = "samurai";
    let initialSkin = "samurai_ronin";
    if (typeof window !== "undefined" && window.localStorage) {
      const savedHero = (localStorage.getItem("estudemy_selected_hero") || "").toLowerCase();
      if (savedHero.includes("mago")) initialHero = "mago";
      else if (savedHero.includes("guerreiro")) initialHero = "guerreiro";
      const preset = HERO_PRESETS.find((h) => h.id === initialHero) || HERO_PRESETS[0];
      initialSkin = localStorage.getItem("estudemy_hero_skin") || preset.skins[0].id;
    }
    setHero(initialHero);
    setSkin(initialSkin);
    syncGameData("castelo", 0, "campanha", initialHero, initialSkin);
    setReady(true);
  }, [syncGameData]);

  // Recarrega quando parâmetros mudam
  const reloadGame = (
    nextTema: ThemeKey = tema,
    nextPhase: number = phase,
    nextModo: GameModeId = modo,
    nextHero: "samurai" | "mago" | "guerreiro" = hero,
    nextSkin: string = skin
  ) => {
    setFimDeJogo(null);
    syncGameData(nextTema, nextPhase, nextModo, nextHero, nextSkin);
    setIframeKey((k) => k + 1);
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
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
        router.push("/trilha");
      } else if (data.type === "ABRIR_GUIA") {
        setGuideTab("ai");
        setShowGuide(true);
      } else if (data.type === "TOGGLE_FULLSCREEN") {
        void toggleFullscreen();
      } else if (data.type === "AVANCAR_FASE") {
        const nextP = (phase + 1) % 4;
        setPhase(nextP);
        reloadGame(tema, nextP, modo, hero, skin);
      } else if (data.type === "FIM_FASE") {
        setFimDeJogo(data.vitoria ? "vitoria" : "derrota");
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  });

  const iframeSrc =
    modo === "mundo_aberto"
      ? `/game-pi/mundo_aberto.html?t=${iframeKey}&tema=${encodeURIComponent(
          tema
        )}&personagem=${encodeURIComponent(hero)}&skin=${encodeURIComponent(skin)}`
      : `/game-pi/index.html?t=${iframeKey}&tema=${encodeURIComponent(
          tema
        )}&phase=${phase}&modo=${encodeURIComponent(
          modo
        )}&personagem=${encodeURIComponent(hero)}&skin=${encodeURIComponent(skin)}`;

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 bg-[#070911] text-white flex flex-col overflow-hidden select-none">
      {/* Barra superior de controle da Engine Web */}
      <header className="shrink-0 bg-slate-950/95 border-b border-slate-800 px-3 py-2 z-30">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/home")}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
              title="Voltar ao Início"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-black tracking-tight flex items-center gap-2">
                <span className="text-sky-400">EstudeMy</span>
                <span className="px-1.5 py-0.5 text-[10px] rounded bg-sky-500/20 border border-sky-400/40 text-sky-300 font-extrabold">
                  ENGINE V4 WEB
                </span>
              </h1>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                {GAME_MODES_CONFIG[modo].name} — {GAME_MODES_CONFIG[modo].tagline}
              </p>
            </div>
          </div>

          {/* Botões rápidos */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setGuideTab("ai");
                setShowGuide(true);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow cursor-pointer transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Oráculo IA &amp; Guia</span>
            </button>

            <button
              type="button"
              onClick={() => reloadGame()}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
              title="Reiniciar Fase"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
              title="Tela Cheia"
            >
              <Maximize2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setToolbarOpen((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              <span>Controles</span>
              {toolbarOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Painel expansível: 5 Modos, 5 Biomas, Fase, Herói e Skins */}
        {toolbarOpen && (
          <div className="max-w-[1440px] mx-auto mt-2 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-xs">
            {/* 5 Modos */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
              {MODE_LIST.map((m) => {
                const Icon = m.icon;
                const active = modo === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setModo(m.id);
                      reloadGame(tema, phase, m.id, hero, skin);
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      active
                        ? "bg-sky-500 text-slate-950 shadow"
                        : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.short}</span>
                  </button>
                );
              })}
            </div>

            {/* Bioma */}
            <select
              aria-label="Selecionar Bioma"
              value={tema}
              onChange={(e) => {
                const next = e.target.value as ThemeKey;
                setTema(next);
                reloadGame(next, phase, modo, hero, skin);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 font-semibold cursor-pointer"
            >
              {BIOMES.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.emoji} {b.label}
                </option>
              ))}
            </select>

            {/* Fase 1..4 (exceto Mundo Aberto) */}
            {modo !== "mundo_aberto" && (
              <select
                aria-label="Selecionar Fase"
                value={phase}
                onChange={(e) => {
                  const next = parseInt(e.target.value, 10);
                  setPhase(next);
                  reloadGame(tema, next, modo, hero, skin);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 font-semibold cursor-pointer"
              >
                <option value={0}>Fase 1</option>
                <option value={1}>Fase 2</option>
                <option value={2}>Fase 3</option>
                <option value={3}>Fase 4 (Chefão)</option>
              </select>
            )}

            {/* Herói */}
            <select
              aria-label="Selecionar Herói"
              value={hero}
              onChange={(e) => {
                const nextHero = e.target.value as "samurai" | "mago" | "guerreiro";
                const nextPreset =
                  HERO_PRESETS.find((h) => h.id === nextHero) || HERO_PRESETS[0];
                const nextSkin = nextPreset.skins[0].id;
                setHero(nextHero);
                setSkin(nextSkin);
                reloadGame(tema, phase, modo, nextHero, nextSkin);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 font-semibold cursor-pointer"
            >
              {HERO_PRESETS.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.label}
                </option>
              ))}
            </select>

            {/* Skin */}
            <select
              aria-label="Selecionar Skin"
              value={skin}
              onChange={(e) => {
                const nextSkin = e.target.value;
                setSkin(nextSkin);
                reloadGame(tema, phase, modo, hero, nextSkin);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 font-semibold cursor-pointer"
            >
              {heroEntry.skins.map((s) => (
                <option key={s.id} value={s.id}>
                  🎨 {s.label}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {/* Viewport 16:9 do Jogo */}
      <main className="flex-1 flex items-center justify-center p-2 sm:p-3 overflow-hidden">
        <div
          className="relative w-full h-full flex items-center justify-center"
          style={{
            maxWidth: "min(98vw, calc((100vh - 110px) * 16 / 9))",
            maxHeight: "min(calc(100vh - 110px), calc(98vw * 9 / 16))",
          }}
        >
          <div className="w-full h-full rounded-2xl overflow-hidden border border-slate-700/70 shadow-[0_0_50px_rgba(0,0,0,0.9)] bg-black">
            {ready && (
              <iframe
                key={`${iframeKey}-${iframeSrc}`}
                src={iframeSrc}
                className="w-full h-full border-none block"
                title="EstudeMy Game Engine V4 Sandbox"
                allow="autoplay; fullscreen; keyboard; orientation"
              />
            )}
          </div>
        </div>
      </main>

      {/* Modal de Vitória */}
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
              className="max-w-md w-full bg-gradient-to-b from-zinc-900 to-black border border-amber-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-[0_0_60px_rgba(245,158,11,0.25)]"
            >
              <div className="w-20 h-20 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-5 mx-auto">
                <Trophy className="w-10 h-10 text-amber-400" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-3">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>FASE {phase + 1} CONCLUÍDA</span>
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Vitória Épica!</h2>
              <p className="text-sm text-zinc-400 mb-6">
                Você derrotou o adversário e dominou o conteúdo!
              </p>
              <button
                onClick={() => {
                  const nextP = (phase + 1) % 4;
                  setPhase(nextP);
                  reloadGame(tema, nextP, modo, hero, skin);
                }}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold cursor-pointer"
              >
                <span>Próxima Fase</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Derrota */}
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
              className="max-w-md w-full bg-gradient-to-b from-zinc-900 to-black border border-red-500/40 rounded-3xl p-6 sm:p-8 text-center shadow-[0_0_60px_rgba(239,68,68,0.25)]"
            >
              <div className="w-20 h-20 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center mb-5 mx-auto">
                <Sword className="w-10 h-10 text-red-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">
                O Herói Caiu em Batalha
              </h2>
              <p className="text-sm text-zinc-400 mb-6">
                Não desanime! Toda derrota é uma chance de aprender.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => reloadGame()}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Tentar Novamente</span>
                </button>
                <button
                  onClick={() => router.push("/trilha")}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Voltar à Trilha</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Guia & Oráculo IA */}
      <GameGuideModal
        visible={showGuide}
        onClose={() => setShowGuide(false)}
        initialTab={guideTab}
      />
    </div>
  );
}
