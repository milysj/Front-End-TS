"use client";

import React, { useLayoutEffect } from "react";
import Topo from "@/app/components/Topo"; // Componente do topo/navegação
import Footer from "@/app/components/Footer"; // Componente do rodapé
import Ranking from "@/app/components/Ranking"; // Componente que exibe o ranking de usuários
import { useBackgroundImage } from "@/app/hooks/useBackgroundImage";
import { PageWrapper } from "@/app/components/accessibility/PageWrapper";
import { useKeyboardNavigation } from "@/app/hooks/useAccessibility";

export default function RankingPage() {
  const backgroundImage = useBackgroundImage("pages");
  useKeyboardNavigation();

  useLayoutEffect(() => {
    document.title = "Hall da Fama - Estude.My";
  }, []);

  return (
    <PageWrapper
      title="Ranking"
      description="Veja o ranking dos heróis em Campanha, Contra o Tempo, Torre Infinita e Arena dos Mestres"
    >
      <div
        className="min-h-screen bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: `url('${backgroundImage}')`,
          backgroundColor: "var(--bg-page)",
          backgroundAttachment: "local",
        }}
      >
        <div className="relative z-10 flex min-h-screen flex-col justify-between">
          <div>
            <Topo />

            <section
              className="w-full py-4 sm:py-6"
              aria-labelledby="ranking-title"
            >
              <h1 id="ranking-title" className="sr-only">
                Hall da Fama - Ranking de Usuários
              </h1>
              <Ranking />
            </section>
          </div>

          <Footer />
        </div>
      </div>
    </PageWrapper>
  );
}
