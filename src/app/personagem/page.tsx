"use client";

import { useEffect, useState, useLayoutEffect } from "react";
import Footer from "@/app/components/Footer";
import Topo from "@/app/components/Topo";
import { useRouter } from "next/navigation";
import { useBackgroundImage } from "@/app/hooks/useBackgroundImage";
import { PageWrapper } from "@/app/components/accessibility/PageWrapper";
import { useKeyboardNavigation, useAccessibleLoading } from "@/app/hooks/useAccessibility";
import { useLanguage } from "@/app/contexts/LanguageContext";
import { Check, Sparkles, Shield, Swords, Zap } from "lucide-react";

interface UserData {
  _id?: string;
  nome?: string;
  email?: string;
  username?: string;
  personagem?: string;
  skin?: string;
  fotoPerfil?: string;
}

interface HeroSkin {
  id: string;
  name: string;
  title: string;
  rarity: "Comum" | "Rara" | "Épica" | "Lendária";
  rarityColor: string;
  description: string;
  badge: string;
}

interface PlayableHero {
  id: "Samurai" | "Mago" | "Guerreiro";
  spriteKey: "samurai" | "mago" | "guerreiro";
  name: string;
  heroName: string;
  title: string;
  role: string;
  stats: string;
  description: string;
  badge: string;
  badgeColor: string;
  defaultSkin: string;
  portrait: string;
}

const PLAYABLE_HEROES: PlayableHero[] = [
  {
    id: "Samurai",
    spriteKey: "samurai",
    name: "Samurai",
    heroName: "Kaito",
    title: "Mestre da Lâmina & Foco Sagrado",
    role: "Agilidade & Crítico",
    stats: "100 HP • 25% Crítico • Alta Velocidade",
    description:
      "Espadachim veloz da escola Kenjutsu. Desfere cortes precisos com dano crítico letal e esquivas perfeitas.",
    badge: "⚔️ Samurai Kaito",
    badgeColor: "#0ea5e9",
    defaultSkin: "samurai_ronin",
    portrait: "/img/heroi_samurai.png",
  },
  {
    id: "Mago",
    spriteKey: "mago",
    name: "Mago",
    heroName: "Valerius",
    title: "Arquimago do Cosmo & Sabedoria",
    role: "Magia Arcana & Meteoro",
    stats: "95 HP • +20% Ultimate Inicial • Dano Elemental",
    description:
      "Erudito arcano ancestral. Conjura tempestades místicas e meteoros cósmicos que obliteram inimigos.",
    badge: "🔮 Mago Valerius",
    badgeColor: "#a855f7",
    defaultSkin: "mago_arcanista",
    portrait: "/img/heroi_mago.png",
  },
  {
    id: "Guerreiro",
    spriteKey: "guerreiro",
    name: "Guerreiro",
    heroName: "Boran",
    title: "Guardião Primordial & Muralha",
    role: "Defesa & Força Bruta",
    stats: "140 HP • Alta Defesa • Golpes Sísmicos",
    description:
      "Cavaleiro de aço temperado com escudo impenetrável. Seus golpes titânicos quebram defesas e atordoam oponentes.",
    badge: "🛡️ Guerreiro Boran",
    badgeColor: "#f59e0b",
    defaultSkin: "guerreiro_templario",
    portrait: "/img/heroi_guerreiro.png",
  },
];

const ALL_HERO_SKINS: Record<"Samurai" | "Mago" | "Guerreiro", HeroSkin[]> = {
  Samurai: [
    {
      id: "samurai_ronin",
      name: "Kaito Ronin",
      title: "Espadachim da Honra",
      rarity: "Comum",
      rarityColor: "#0ea5e9",
      description:
        "Estilo clássico da escola Kenjutsu. Combina serenidade com precisão cirúrgica.",
      badge: "⚔️ Clássica",
    },
    {
      id: "samurai_cyber_void",
      name: "Kaito Cyber-Void",
      title: "Andarilho Dimensional",
      rarity: "Lendária",
      rarityColor: "#a855f7",
      description:
        "Armadura de nanotubos e lâmina de plasma fotônico que distorcem o vácuo.",
      badge: "⚡ Lendária",
    },
    {
      id: "samurai_shogun_solar",
      name: "Kaito Shogun Solar",
      title: "Lorde do Dragão Solar",
      rarity: "Épica",
      rarityColor: "#f59e0b",
      description:
        "Armadura dourada forjada nas dunas com corte avassalador de fogo solar.",
      badge: "🔥 Épica",
    },
    {
      id: "samurai_shinobi_sombra",
      name: "Kaito Shinobi Sombrio",
      title: "Mestre do Eclipse",
      rarity: "Rara",
      rarityColor: "#6366f1",
      description:
        "Manto da meia-noite e lâminas espirituais para ataques velozes nas sombras.",
      badge: "🌙 Rara",
    },
  ],
  Mago: [
    {
      id: "mago_arcanista",
      name: "Valerius Arcano",
      title: "Mestre dos Elementos",
      rarity: "Comum",
      rarityColor: "#0ea5e9",
      description:
        "Trajes arcanos tradicionais tecidos com filamentos da aurora boreal.",
      badge: "🔮 Arcano",
    },
    {
      id: "mago_necromante_espectral",
      name: "Valerius das Sombras",
      title: "Lorde do Eclipse Espectral",
      rarity: "Lendária",
      rarityColor: "#a855f7",
      description:
        "Manto etéreo que canaliza as almas esquecidas em um vórtice estelar.",
      badge: "💀 Espectral",
    },
  ],
  Guerreiro: [
    {
      id: "guerreiro_templario",
      name: "Boran da Ordem",
      title: "Guardião Sagrado",
      rarity: "Comum",
      rarityColor: "#0ea5e9",
      description:
        "Armadura pesada de prata polida forjada nas forjas do castelo.",
      badge: "🛡️ Templário",
    },
    {
      id: "guerreiro_berserker_lava",
      name: "Boran Vulcânico",
      title: "Titã das Forjas Sísmicas",
      rarity: "Épica",
      rarityColor: "#f59e0b",
      description:
        "Armadura infundida com magma vivo e machado com chamas perpétuas.",
      badge: "🌋 Magma",
    },
  ],
};

function normalizeHeroId(raw?: string | null): "Samurai" | "Mago" | "Guerreiro" {
  const v = (raw || "").toLowerCase();
  if (v.includes("mago") || v.includes("valerius")) return "Mago";
  if (v.includes("guerreiro") || v.includes("boran")) return "Guerreiro";
  return "Samurai";
}

export default function PersonagemPage() {
  const backgroundImage = useBackgroundImage("pages");
  const [userData, setUserData] = useState<UserData | null>(null);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [classeSelecionada, setClasseSelecionada] = useState<
    "Samurai" | "Mago" | "Guerreiro"
  >("Samurai");
  const [skinSelecionada, setSkinSelecionada] = useState<string>("samurai_ronin");
  const [mensagem, setMensagem] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);
  const router = useRouter();
  const { t } = useLanguage();
  useKeyboardNavigation();

  useAccessibleLoading(loading, false, false, "dados do personagem");

  useLayoutEffect(() => {
    document.title = `${t("characterPage.title")} - Estude.My`;
  }, [t]);

  useEffect(() => {
    let isMounted = true;
    const abortController = new AbortController();

    const loadInitial = async () => {
      let savedHero = "";
      let savedSkin = "";
      if (typeof window !== "undefined" && window.localStorage) {
        savedHero = localStorage.getItem("estudemy_selected_hero") || "";
        savedSkin = localStorage.getItem("estudemy_hero_skin") || "";
      }

      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;

      if (!token) {
        if (isMounted) {
          const heroId = normalizeHeroId(savedHero || "Samurai");
          const heroCfg =
            PLAYABLE_HEROES.find((h) => h.id === heroId) || PLAYABLE_HEROES[0];
          setClasseSelecionada(heroId);
          setSkinSelecionada(savedSkin || heroCfg.defaultSkin);
          setLoading(false);
        }
        return;
      }

      try {
        const API_URL =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        const userRes = await fetch(`${API_URL}/api/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: abortController.signal,
        });

        if (!isMounted) return;

        if (userRes.ok) {
          const userDataFull = await userRes.json();
          setUserData(userDataFull);
          const heroId = normalizeHeroId(
            userDataFull.personagem || savedHero || "Samurai"
          );
          const heroCfg =
            PLAYABLE_HEROES.find((h) => h.id === heroId) || PLAYABLE_HEROES[0];
          const validSkins = ALL_HERO_SKINS[heroId];
          const candidateSkin =
            userDataFull.skin || userDataFull.skinSelecionada || savedSkin;
          const resolvedSkin = validSkins.some((s) => s.id === candidateSkin)
            ? candidateSkin
            : heroCfg.defaultSkin;

          setClasseSelecionada(heroId);
          setSkinSelecionada(resolvedSkin);
        } else {
          const heroId = normalizeHeroId(savedHero || "Samurai");
          const heroCfg =
            PLAYABLE_HEROES.find((h) => h.id === heroId) || PLAYABLE_HEROES[0];
          setClasseSelecionada(heroId);
          setSkinSelecionada(savedSkin || heroCfg.defaultSkin);
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        if (isMounted) {
          const heroId = normalizeHeroId(savedHero || "Samurai");
          const heroCfg =
            PLAYABLE_HEROES.find((h) => h.id === heroId) || PLAYABLE_HEROES[0];
          setClasseSelecionada(heroId);
          setSkinSelecionada(savedSkin || heroCfg.defaultSkin);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void loadInitial();

    return () => {
      isMounted = false;
      abortController.abort();
    };
  }, []);

  const heroConfig =
    PLAYABLE_HEROES.find((h) => h.id === classeSelecionada) || PLAYABLE_HEROES[0];
  const skinsDisponiveis = ALL_HERO_SKINS[classeSelecionada] || ALL_HERO_SKINS.Samurai;
  const activeSkinObj =
    skinsDisponiveis.find((s) => s.id === skinSelecionada) || skinsDisponiveis[0];

  const handleSelectHero = (heroId: "Samurai" | "Mago" | "Guerreiro") => {
    setClasseSelecionada(heroId);
    const nextCfg = PLAYABLE_HEROES.find((h) => h.id === heroId) || PLAYABLE_HEROES[0];
    setSkinSelecionada(nextCfg.defaultSkin);
    setMensagem(null);
  };

  const handleSalvar = async () => {
    setSalvando(true);
    setMensagem(null);

    try {
      // Sempre persiste localmente para leitura imediata pela Engine V4
      if (typeof window !== "undefined" && window.localStorage) {
        localStorage.setItem("estudemy_selected_hero", classeSelecionada);
        localStorage.setItem("estudemy_hero_skin", skinSelecionada);
      }

      const token =
        typeof window !== "undefined" ? localStorage.getItem("token") : null;

      if (token) {
        const API_URL =
          process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

        let res = await fetch(`${API_URL}/api/users/atualizar-personagem`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            personagem: classeSelecionada,
            skin: skinSelecionada,
          }),
        }).catch(() => null);

        if (res && !res.ok && res.status === 404) {
          res = await fetch(`${API_URL}/api/users/me`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              personagem: classeSelecionada,
              skin: skinSelecionada,
            }),
          }).catch(() => null);
        }

        if (userData) {
          setUserData({
            ...userData,
            personagem: classeSelecionada,
            skin: skinSelecionada,
          });
        }
      }

      setMensagem({
        tipo: "sucesso",
        texto: `Herói ${heroConfig.heroName} (${activeSkinObj.name}) equipado com sucesso para as batalhas!`,
      });
    } catch (error) {
      console.error("Erro ao salvar personagem:", error);
      setMensagem({
        tipo: "erro",
        texto:
          error instanceof Error ? error.message : t("characterPage.error"),
      });
    } finally {
      setSalvando(false);
    }
  };

  if (loading) {
    return (
      <PageWrapper
        title={t("characterPage.title")}
        description={t("characterPage.loading")}
      >
        <div
          className="min-h-screen flex items-center justify-center bg-[var(--bg-page)] transition-colors duration-300"
          style={{ backgroundColor: "var(--bg-page)" }}
        >
          <p
            className="text-lg text-[var(--text-secondary)]"
            role="status"
            aria-live="polite"
          >
            {t("characterPage.loading")}
          </p>
        </div>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title={t("characterPage.title")}
      description="Escolha seu herói e equipe skins lendárias para a Engine EstudeMy V4"
    >
      <div
        className="min-h-screen bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('${backgroundImage}')`,
          backgroundColor: "var(--bg-page)",
          backgroundAttachment: "local",
        }}
      >
        <div className="relative z-0">
          <div className="flex flex-col min-h-screen">
            <Topo />

            <main
              className="flex-1 flex items-start justify-center px-4 sm:px-6 md:px-8 lg:px-16 py-6 w-full"
              aria-labelledby="personagem-title"
            >
              <div className="w-full max-w-5xl mx-auto">
                <div
                  className="bg-[var(--bg-card)] rounded-2xl shadow-xl p-5 sm:p-7 md:p-8 border border-[var(--border-color)] transition-colors duration-300"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--border-color)",
                  }}
                >
                  <div className="text-center mb-6">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-500/30 text-purple-400 text-xs font-extrabold mb-2">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>PERSONALIZAÇÃO RPG • ENGINE V4</span>
                    </div>
                    <h1
                      className="text-2xl md:text-3xl font-extrabold text-[var(--text-primary)]"
                      id="personagem-title"
                    >
                      Heróis Jogáveis &amp; Skins Lendárias
                    </h1>
                    <p className="text-sm text-[var(--text-secondary)] mt-1">
                      Escolha seu campeão e personalize sua aura de combate para todas as trilhas e modos de jogo.
                    </p>
                  </div>

                  {mensagem && (
                    <div
                      className={`mb-5 p-3.5 rounded-xl font-medium text-sm flex items-center gap-2 ${
                        mensagem.tipo === "sucesso"
                          ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-400"
                          : "bg-red-500/15 border border-red-500/40 text-red-400"
                      }`}
                      role={mensagem.tipo === "erro" ? "alert" : "status"}
                    >
                      {mensagem.tipo === "sucesso" && <Check className="w-4 h-4 shrink-0" />}
                      <span>{mensagem.texto}</span>
                    </div>
                  )}

                  {/* Seleção dos 3 Heróis */}
                  <section className="mb-8" aria-labelledby="selecao-classe">
                    <h2
                      id="selecao-classe"
                      className="text-lg font-bold mb-4 text-[var(--text-primary)] flex items-center gap-2"
                    >
                      <Swords className="w-5 h-5 text-sky-400" />
                      Escolha seu Herói
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {PLAYABLE_HEROES.map((hero) => {
                        const selected = classeSelecionada === hero.id;
                        return (
                          <button
                            key={hero.id}
                            type="button"
                            onClick={() => handleSelectHero(hero.id)}
                            className={`text-left cursor-pointer rounded-2xl border-2 p-4 transition-all hover:scale-[1.02] ${
                              selected
                                ? "border-sky-500 shadow-lg shadow-sky-500/15 ring-2 ring-sky-400/30"
                                : "border-[var(--border-color)] hover:border-sky-400/50"
                            }`}
                            style={{ backgroundColor: "var(--bg-input)" }}
                            aria-pressed={selected}
                          >
                            <div className="flex items-center gap-3 mb-3">
                              <div
                                className="w-16 h-16 rounded-xl flex items-center justify-center shrink-0 overflow-hidden bg-slate-950/70 border"
                                style={{ borderColor: hero.badgeColor + "66" }}
                              >
                                <img
                                  src={`/game-pi/assets/sprites/${hero.spriteKey}/idle.gif`}
                                  alt={hero.badge}
                                  className="w-14 h-14 object-contain"
                                  style={{ imageRendering: "pixelated" }}
                                  onError={(e) => {
                                    (e.target as HTMLImageElement).src = hero.portrait;
                                  }}
                                />
                              </div>
                              <div className="min-w-0">
                                <span
                                  className="inline-block text-[11px] font-extrabold px-2 py-0.5 rounded-full text-white mb-1"
                                  style={{ backgroundColor: hero.badgeColor }}
                                >
                                  {hero.badge}
                                </span>
                                <p className="font-bold text-sm text-[var(--text-primary)] truncate">
                                  {hero.title}
                                </p>
                                <p className="text-[11px] font-semibold text-sky-400">
                                  {hero.role}
                                </p>
                              </div>
                            </div>

                            <p className="text-xs text-[var(--text-secondary)] leading-relaxed mb-2.5">
                              {hero.description}
                            </p>

                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                              <Zap className="w-3.5 h-3.5 shrink-0" />
                              <span>{hero.stats}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Seleção de Skins */}
                  <section className="mb-8" aria-labelledby="selecao-skin">
                    <h2
                      id="selecao-skin"
                      className="text-lg font-bold mb-4 text-[var(--text-primary)] flex items-center gap-2"
                    >
                      <Shield className="w-5 h-5 text-purple-400" />
                      Skins de {heroConfig.name} ({heroConfig.heroName})
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      {skinsDisponiveis.map((skin) => {
                        const selected = skinSelecionada === skin.id;
                        return (
                          <button
                            key={skin.id}
                            type="button"
                            onClick={() => setSkinSelecionada(skin.id)}
                            className={`text-left cursor-pointer rounded-2xl border-2 p-4 transition-all hover:scale-[1.02] flex flex-col justify-between ${
                              selected
                                ? "border-purple-500 shadow-lg shadow-purple-500/20"
                                : "border-[var(--border-color)] hover:border-purple-400/50"
                            }`}
                            style={{ backgroundColor: "var(--bg-input)" }}
                            aria-pressed={selected}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span
                                  className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full text-white"
                                  style={{ backgroundColor: skin.rarityColor }}
                                >
                                  {skin.rarity}
                                </span>
                                <span className="text-xs font-bold text-[var(--text-secondary)]">
                                  {skin.badge}
                                </span>
                              </div>
                              <p className="font-extrabold text-sm text-[var(--text-primary)]">
                                {skin.name}
                              </p>
                              <p
                                className="text-xs font-semibold mb-2"
                                style={{ color: skin.rarityColor }}
                              >
                                {skin.title}
                              </p>
                              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                {skin.description}
                              </p>
                            </div>
                            {selected && (
                              <div className="mt-3 pt-2 border-t border-purple-500/20 flex items-center gap-1 text-xs font-extrabold text-purple-400">
                                <Check className="w-3.5 h-3.5" />
                                <span>Equipada</span>
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Preview do Herói & Skin Selecionados */}
                  <div
                    className="mb-6 p-5 rounded-2xl border border-[var(--border-color)] flex flex-col sm:flex-row items-center justify-between gap-4"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      borderColor: "var(--border-color)",
                    }}
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className="w-20 h-20 rounded-2xl bg-slate-950 flex items-center justify-center border-2 shrink-0"
                        style={{ borderColor: activeSkinObj.rarityColor }}
                      >
                        <img
                          src={`/game-pi/assets/sprites/${heroConfig.spriteKey}/idle.gif`}
                          alt={activeSkinObj.name}
                          className="w-16 h-16 object-contain"
                          style={{ imageRendering: "pixelated" }}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = heroConfig.portrait;
                          }}
                        />
                      </div>
                      <div>
                        <p className="text-xs uppercase font-bold tracking-wider text-[var(--text-secondary)]">
                          Configuração Ativa para o Jogo
                        </p>
                        <p className="font-extrabold text-lg text-[var(--text-primary)]">
                          {heroConfig.badge} — {activeSkinObj.name}
                        </p>
                        <p
                          className="text-xs font-bold"
                          style={{ color: activeSkinObj.rarityColor }}
                        >
                          {activeSkinObj.title} ({activeSkinObj.rarity})
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (typeof window !== "undefined" && window.localStorage) {
                          localStorage.setItem("estudemy_selected_hero", classeSelecionada);
                          localStorage.setItem("estudemy_hero_skin", skinSelecionada);
                        }
                        router.push(
                          `/game?modo=campanha&personagem=${heroConfig.spriteKey}&skin=${encodeURIComponent(
                            skinSelecionada
                          )}`
                        );
                      }}
                      className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow cursor-pointer transition"
                    >
                      ⚔️ Testar Herói em Batalha
                    </button>
                  </div>

                  {/* Botões de ação */}
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <button
                      onClick={handleSalvar}
                      disabled={salvando}
                      className="bg-blue-600 text-white px-7 py-3 rounded-xl font-bold hover:bg-blue-700 transition disabled:bg-gray-400 cursor-pointer"
                    >
                      {salvando ? t("characterPage.saving") : "Salvar Herói & Skin"}
                    </button>
                    <button
                      onClick={() => router.push("/perfil")}
                      className="bg-slate-600 text-white px-7 py-3 rounded-xl font-bold hover:bg-slate-700 transition cursor-pointer"
                    >
                      Voltar ao Perfil
                    </button>
                  </div>
                </div>
              </div>
            </main>

            <Footer />
          </div>
        </div>
      </div>
    </PageWrapper>
  );
}
