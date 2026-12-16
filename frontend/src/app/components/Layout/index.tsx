"use client";
import { ReactLenis } from "@studio-freight/react-lenis";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { usePathname } from "next/navigation";
import { PropsWithChildren } from "react";
import { ThemeProvider } from "styled-components";

import { BackgroundContainer, GlowEllipse, SVGBackground } from "@app/components/Background/styles";

import { Footer } from "@components/Footer";
import { MobileFooter } from "@components/Footer/mobile";
import { Header } from "@components/Header";
import { MobileHeader } from "@components/MobileHeader";

import { useWindow } from "@hooks/useWindow";

import Fishes from "@assets/images/fish.svg?svgr";
import Waves from "@assets/images/waves.svg?svgr";

import { GlobalStyle } from "@styles/global";
import defaultTheme from "@styles/theme/default";

import {
  Background,
  ContainerForBackground,
  FishesHider,
  LayoutContainer,
  WavesBackgroundMasker,
  WavesContainer,
} from "./styles";

const easeOutCubic = (x: number) => {
  return 1 - Math.pow(1 - x, 3);
};

export default function Layout({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const { innerWidth } = useWindow();

  // O painel administrativo possui um shell próprio (ver @components/AdminLayout)
  const isAdmin = pathname.startsWith("/admin");

  return (
    <ThemeProvider theme={defaultTheme}>
      <ReactLenis
        root
        options={{
          duration: 1.2,
          easing: easeOutCubic,
        }}
      >
        <ContainerForBackground>
          {!isAdmin && (innerWidth <= 768 ? <MobileHeader /> : <Header />)}

          {/* Brilho azul da home no fundo do admin */}
          {isAdmin && (
            <BackgroundContainer>
              <SVGBackground xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <radialGradient id="gradient">
                    <stop offset="0%" stopColor="#0072ed" />
                    <stop offset="90%" stopColor="#0072ed20" />
                    <stop offset="100%" stopColor="#00000000" />
                  </radialGradient>
                </defs>
                <g fill="url(#gradient)">
                  <GlowEllipse cx="175px" cy="450px" rx="650" ry="650" />
                  <GlowEllipse cx="95%" cy="600px" rx="650" ry="650" />
                </g>
              </SVGBackground>
            </BackgroundContainer>
          )}

          {/* Apenas renderizar os peixinhos se estivermos fora da página da SDC (o admin usa o mesmo fundo do site) */}
          {pathname.split("/")[1] !== "sdc" && (
            <>
              <WavesContainer>
                <Waves />
                <WavesBackgroundMasker />
              </WavesContainer>
              <Background limited={pathname === "/"}>
                <Fishes />
                {pathname !== "/" && <FishesHider />}
              </Background>
            </>
          )}

          <LayoutContainer id="main" $isAdmin={isAdmin}>
            <GlobalStyle pathname={pathname} />
            <main>{children}</main>

            <SpeedInsights />
            <Analytics />
          </LayoutContainer>

          {!isAdmin && (innerWidth <= 768 ? <MobileFooter /> : <Footer />)}
        </ContainerForBackground>
      </ReactLenis>
    </ThemeProvider>
  );
}
