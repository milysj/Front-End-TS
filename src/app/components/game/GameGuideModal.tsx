"use client";

import React, { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Compass,
  Swords,
  Sparkles,
  Zap,
  Lock,
  Star,
  Check,
  BookOpen,
  Heart,
  Coins,
  Trophy,
  X,
  Send,
  RotateCcw,
  Shield,
  Flame,
  Bot,
  User,
  Skull,
  Layers,
  Crown,
  Sun,
  Loader2,
} from "lucide-react";
import { askGameOracle, ChatMessage } from "@/app/services/gameAiService";

export interface GameGuideModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: "trail" | "game" | "ai" | "tips";
}

const INITIAL_ORACLE_MESSAGES: ChatMessage[] = [
  {
    id: "welcome_1",
    sender: "oracle",
    text: "⚔️ **Saudações, nobre guerreiro do saber!**\n\nEu sou o **Oráculo e Mestre do EstudeMy Game**. Minha missão é guiar sua mente e sua lâmina pelas trilhas do conhecimento!\n\nPosso te ajudar com táticas contra chefões (como Ignis, Shogun, Khepri e Behemoth), mecânicas de Parry e Ultimate, heróis e os 5 modos de jogo. O que deseja saber?",
    timestamp: 1,
  },
];

const QUICK_QUESTIONS = [
  { label: "🔥 Vencer o Ignis", query: "Como derrotar o Ignis, o Titã Vulcânico?" },
  { label: "⚡ Como usar o Ultimate", query: "Como funciona a barra de Ultimate e quando ela ativa?" },
  { label: "🛡️ Parry & QTE", query: "Como funciona o Parry e os reflexos de QTE no combate?" },
  { label: "👑 Modo Boss Rush", query: "O que é o modo Boss Rush e quais são as regras?" },
  { label: "🗼 Torre do Conhecimento", query: "Como funciona a Torre do Conhecimento?" },
  { label: "🥋 Melhores Heróis", query: "Qual a diferença entre o Samurai Kaito, Guerreiro Boran e Mago Valerius?" },
  { label: "🗺️ Mundo Aberto RPG", query: "Como funciona o Modo Mundo Aberto RPG?" },
  { label: "💀 Behemoth da Cripta", query: "Quais as melhores dicas para vencer o Behemoth da Cripta?" },
];

function renderFormattedText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const parts = line.split(/(\*\*.*?\*\*|\*.*?\*)/g);
    return (
      <React.Fragment key={i}>
        {parts.map((part, j) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return (
              <strong key={j} className="font-bold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith("*") && part.endsWith("*")) {
            return (
              <em key={j} className="italic">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <React.Fragment key={j}>{part}</React.Fragment>;
        })}
        {i < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export default function GameGuideModal({
  visible,
  onClose,
  initialTab = "trail",
}: GameGuideModalProps) {
  const [activeTab, setActiveTab] = useState<"trail" | "game" | "ai" | "tips">(initialTab);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_ORACLE_MESSAGES);
  const [inputMessage, setInputMessage] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const msgCounterRef = useRef(1);

  useEffect(() => {
    if (visible && initialTab) {
      setActiveTab(initialTab);
    }
  }, [visible, initialTab]);

  useEffect(() => {
    if (activeTab === "ai") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, activeTab, isAiLoading]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible, onClose]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? inputMessage).trim();
    if (!text || isAiLoading) return;

    msgCounterRef.current += 1;
    const userMsg: ChatMessage = {
      id: `usr_${msgCounterRef.current}`,
      sender: "user",
      text,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage("");
    setIsAiLoading(true);

    try {
      const response = await askGameOracle(text, messages);
      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `orc_${msgCounterRef.current}`,
          sender: "oracle",
          text: response,
          timestamp: Date.now(),
        },
      ]);
    } catch {
      msgCounterRef.current += 1;
      setMessages((prev) => [
        ...prev,
        {
          id: `orc_err_${msgCounterRef.current}`,
          sender: "oracle",
          text: "🛡️ Meus pergaminhos enfrentaram uma oscilação na fenda cósmica! Tente perguntar novamente sobre chefões, Parry, Ultimate ou modos de jogo.",
          timestamp: Date.now(),
        },
      ]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleClearChat = () => {
    msgCounterRef.current += 1;
    setMessages([
      {
        id: `welcome_${msgCounterRef.current}`,
        sender: "oracle",
        text: "📜 Grimório de conversa reiniciado! Como posso guiar sua jornada no EstudeMy Game hoje?",
        timestamp: Date.now(),
      },
    ]);
  };

  return (
    <AnimatePresence>
      {visible && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Guia do Jogo e Oráculo IA"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Modal Box */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 20 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="relative z-10 w-full max-w-3xl h-[86vh] max-h-[760px] flex flex-col rounded-2xl bg-slate-950 text-slate-100 border border-slate-700/80 shadow-[0_20px_70px_rgba(0,0,0,0.75)] overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-slate-900/80 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-indigo-400" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold tracking-tight text-white">
                    Guia do Jogo &amp; Trilha
                  </h2>
                  <p className="text-xs text-slate-400">
                    Mecânicas RPG, Chefões Supremos, 5 Modos e Oráculo IA
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                aria-label="Fechar guia"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-4 border-b border-slate-800 bg-slate-900/40 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("trail")}
                className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "trail"
                    ? "border-indigo-500 text-indigo-400 bg-indigo-500/10"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Compass className="w-4 h-4 shrink-0" />
                <span>Trilha</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("game")}
                className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "game"
                    ? "border-amber-500 text-amber-400 bg-amber-500/10"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Swords className="w-4 h-4 shrink-0" />
                <span>O Jogo</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("ai")}
                className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "ai"
                    ? "border-purple-500 text-purple-400 bg-purple-500/10"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Sparkles className="w-4 h-4 shrink-0 text-purple-400" />
                <span>Oráculo IA</span>
                <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-black rounded bg-purple-600 text-white">
                  IA
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("tips")}
                className={`flex items-center justify-center gap-1.5 py-3 px-2 text-xs sm:text-sm font-bold border-b-2 transition cursor-pointer ${
                  activeTab === "tips"
                    ? "border-emerald-500 text-emerald-400 bg-emerald-500/10"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>Dicas</span>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {/* TAB 1: TRILHA */}
              {activeTab === "trail" && (
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <p className="text-sm text-slate-300">
                    Sua jornada de aprendizado é organizada em uma trilha linear com fases e 5 biomas temáticos (Castelo, Montanha, Deserto, Vila e Vazio Cósmico).
                  </p>

                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 pt-1">
                    📍 Status das Fases na Trilha
                  </h3>

                  <div className="grid gap-3">
                    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="w-9 h-9 rounded-lg bg-slate-700 flex items-center justify-center shrink-0">
                        <Lock className="w-4 h-4 text-slate-300" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-white">Fase Bloqueada</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Fases futuras protegidas. Conclua a fase anterior para liberá-las na campanha.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0">
                        <Star className="w-4 h-4 text-white fill-white" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-white">Fase Atual (Disponível)</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Seu próximo desafio! O herói se posiciona sobre esta fase no mapa da trilha.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4 text-white" strokeWidth={3} />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-white">Fase Concluída</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Marcada com check verde. Você pode jogar novamente a qualquer momento para revisar!
                        </p>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 pt-2">
                    📚 Tipos de Desafios
                  </h3>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center mb-2.5">
                        <BookOpen className="w-4 h-4 text-white" />
                      </div>
                      <p className="font-bold text-sm text-white">Conteúdo Teórico</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Resumos didáticos para dominar o assunto antes das batalhas.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="w-9 h-9 rounded-lg bg-orange-600 flex items-center justify-center mb-2.5">
                        <Layers className="w-4 h-4 text-white" />
                      </div>
                      <p className="font-bold text-sm text-white">Hordas de Monstros</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Enfrente de 1 a 3 monstros simultâneos. Respostas certas derrubam a formação!
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="w-9 h-9 rounded-lg bg-rose-600 flex items-center justify-center mb-2.5">
                        <Skull className="w-4 h-4 text-white" />
                      </div>
                      <p className="font-bold text-sm text-white">Chefão Supremo</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Ignis, Khepri-Ra, Shogun do Vazio e Behemoth com cutscenes e ataques épicos.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: O JOGO RPG */}
              {activeTab === "game" && (
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <p className="text-sm text-slate-300">
                    Domine todas as mecânicas da Engine V4, os chefões supremos e os 5 modos de jogo do EstudeMy RPG!
                  </p>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-indigo-950/60 border border-indigo-500/40">
                      <div className="flex items-center gap-2 font-bold text-indigo-300 text-sm mb-1.5">
                        <Swords className="w-4 h-4" /> Combate em Turnos
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Acertos desferem ataques diretos; erros abrem guarda para contra-ataque inimigo. Câmera dinâmica com tremor de impacto!
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-950/50 border border-amber-500/40">
                      <div className="flex items-center gap-2 font-bold text-amber-300 text-sm mb-1.5">
                        <Shield className="w-4 h-4" /> QTE &amp; Parry
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Em golpes pesados, aperte o botão dourado no timing perfeito para bloquear até 70% do dano e contra-atacar!
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-purple-950/60 border border-purple-500/40">
                      <div className="flex items-center gap-2 font-bold text-purple-300 text-sm mb-1.5">
                        <Zap className="w-4 h-4" /> Barra de Ultimate
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Cada acerto carrega a energia (0–100%). Com 100%, dispare o Golpe Supremo cinematográfico em área!
                      </p>
                    </div>
                  </div>

                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 pt-1">
                    👑 Chefões Supremos
                  </h3>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900 border border-red-500/40">
                      <Flame className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-sm text-red-400">Ignis, o Titã Vulcânico</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Golpes sísmicos de magma e erupção de cratera. Use combos velozes e Ultimate!
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900 border border-yellow-500/40">
                      <Sun className="w-5 h-5 text-yellow-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-sm text-yellow-400">Khepri-Ra, Escaravelho Solar</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Tempestades do deserto e raios solares. Alta taxa de crítico do Samurai brilha aqui.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900 border border-purple-500/40">
                      <Sparkles className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-sm text-purple-400">Shogun do Vazio</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Quatro katanas dimensionais e fenda cósmica. Timing rápido de Parry é essencial!
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3 p-3 rounded-xl bg-slate-900 border border-emerald-500/40">
                      <Skull className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-sm text-emerald-400">Behemoth da Cripta</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Esqueleto colossal com chamas espectrais verdes. Resistência do Guerreiro Boran se destaca!
                        </p>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-400 pt-1">
                    🎮 Os 5 Modos de Jogo
                  </h3>

                  <div className="grid gap-2.5">
                    {[
                      {
                        title: "1. Campanha (Trilha da Sabedoria)",
                        desc: "História principal com progressão linear pelos biomas e chefes temáticos (1.0x XP).",
                      },
                      {
                        title: "2. Torre Infinita (Sobrevivência)",
                        desc: "Suba andar por andar a cada vitória no estilo Mortal Kombat. Derrota reseta ao Andar 1! (2.0x XP).",
                      },
                      {
                        title: "3. Boss Rush (Arena dos Mestres)",
                        desc: "Todos os chefões supremos em sequência com HP consecutivo sem regeneração! (2.5x XP).",
                      },
                      {
                        title: "4. Speedrun (Contra o Tempo)",
                        desc: "Cronômetro regressivo de 50s: acertos dão +3s, erros descontam -5s! (1.5x XP).",
                      },
                      {
                        title: "5. Mundo Aberto RPG",
                        desc: "Cenário panorâmico navegável com aldeias, NPCs interativos, baús secretos e lojas (Modo Livre).",
                      },
                    ].map((m) => (
                      <div
                        key={m.title}
                        className="p-3 rounded-xl bg-slate-900 border border-slate-800"
                      >
                        <p className="font-bold text-sm text-white">{m.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{m.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 3: ORÁCULO IA */}
              {activeTab === "ai" && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Guardrail banner */}
                  <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-purple-950/60 border-b border-purple-500/30 shrink-0">
                    <div className="flex items-center gap-2 text-xs text-purple-200">
                      <Shield className="w-4 h-4 text-purple-400 shrink-0" />
                      <span>
                        O Oráculo responde <strong>exclusivamente sobre o EstudeMy Game</strong>.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearChat}
                      className="p-1.5 rounded-lg text-purple-300 hover:bg-purple-800/40 transition cursor-pointer"
                      title="Limpar conversa"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Quick chips */}
                  <div className="flex gap-2 overflow-x-auto px-4 py-2.5 border-b border-slate-800 bg-slate-900/60 shrink-0">
                    {QUICK_QUESTIONS.map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        disabled={isAiLoading}
                        onClick={() => handleSendMessage(q.query)}
                        className="whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold bg-slate-800 hover:bg-purple-600/30 border border-slate-700 hover:border-purple-500/50 text-slate-200 transition cursor-pointer disabled:opacity-50"
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>

                  {/* Chat messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.map((msg) => {
                      const isUser = msg.sender === "user";
                      return (
                        <div
                          key={msg.id}
                          className={`flex items-start gap-2.5 ${
                            isUser ? "justify-end" : "justify-start"
                          }`}
                        >
                          {!isUser && (
                            <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center shrink-0 mt-0.5">
                              <Bot className="w-4 h-4 text-white" />
                            </div>
                          )}

                          <div
                            className={`max-w-[82%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                              isUser
                                ? "bg-indigo-600 text-white rounded-tr-sm"
                                : "bg-slate-900 border border-slate-700/80 text-slate-200 rounded-tl-sm"
                            }`}
                          >
                            {renderFormattedText(msg.text)}
                          </div>

                          {isUser && (
                            <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
                              <User className="w-4 h-4 text-white" />
                            </div>
                          )}
                        </div>
                      );
                    })}

                    {isAiLoading && (
                      <div className="flex items-start gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-purple-600 flex items-center justify-center shrink-0">
                          <Bot className="w-4 h-4 text-white" />
                        </div>
                        <div className="rounded-2xl rounded-tl-sm px-4 py-3 bg-slate-900 border border-slate-700/80 text-xs text-slate-400 flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
                          <span>Mestre do Jogo consultando os pergaminhos...</span>
                        </div>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Input bar */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendMessage();
                    }}
                    className="flex items-center gap-2 p-3 border-t border-slate-800 bg-slate-900 shrink-0"
                  >
                    <input
                      type="text"
                      value={inputMessage}
                      onChange={(e) => setInputMessage(e.target.value)}
                      disabled={isAiLoading}
                      placeholder="Pergunte sobre chefões, Parry, heróis, skins ou modos..."
                      className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
                    />
                    <button
                      type="submit"
                      disabled={!inputMessage.trim() || isAiLoading}
                      className="p-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:bg-slate-700 text-white transition cursor-pointer disabled:cursor-not-allowed"
                      aria-label="Enviar pergunta ao Oráculo"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 4: DICAS */}
              {activeTab === "tips" && (
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  <p className="text-sm text-slate-300">
                    Torne-se um estudante lendário com estas estratégias de combate e estudo:
                  </p>

                  {[
                    {
                      icon: Trophy,
                      color: "bg-yellow-500",
                      title: "Lidere o Ranking da Liga",
                      desc: "Acumule XP em Campanha, Torre Infinita, Speedrun e Boss Rush para subir no ranking!",
                    },
                    {
                      icon: Heart,
                      color: "bg-emerald-500",
                      title: "Revisão Segura",
                      desc: "Rejogar fases já concluídas ajuda a fixar o conteúdo antes de provas reais sem perder seu progresso.",
                    },
                    {
                      icon: BookOpen,
                      color: "bg-blue-500",
                      title: "Teoria Primeiro",
                      desc: "Leia as fases de Conteúdo Teórico antes dos desafios de Quiz para acertar de primeira e manter combos!",
                    },
                    {
                      icon: Coins,
                      color: "bg-amber-500",
                      title: "Sequência de Acertos (Combos)",
                      desc: "Acertos consecutivos ativam multiplicadores de moedas e carregam a barra de Ultimate muito mais rápido!",
                    },
                  ].map((tip) => {
                    const Icon = tip.icon;
                    return (
                      <div
                        key={tip.title}
                        className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-900 border border-slate-800"
                      >
                        <div
                          className={`w-9 h-9 rounded-lg ${tip.color} flex items-center justify-center shrink-0`}
                        >
                          <Icon className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <p className="font-bold text-sm text-white">{tip.title}</p>
                          <p className="text-xs text-slate-400 mt-0.5">{tip.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer (non-AI tabs) */}
            {activeTab !== "ai" && (
              <div className="p-4 border-t border-slate-800 bg-slate-900/70 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition cursor-pointer"
                >
                  Entendi, vamos jogar!
                </button>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

