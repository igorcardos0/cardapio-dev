import type { Metadata, Viewport } from "next";
import { Bebas_Neue, DM_Sans, Fredoka, Inter, Lora, Montserrat, Nunito, Oswald, Outfit, Playfair_Display, Plus_Jakarta_Sans, Poppins } from "next/font/google";
import { Providers } from "@/components/shared/providers";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap" });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], display: "swap" });
// fontes extras da personalização do cardápio (preload desligado: só baixam quando um tema as usa)
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], display: "swap", preload: false });
const dmsans = DM_Sans({ variable: "--font-dmsans", subsets: ["latin"], display: "swap", preload: false });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], display: "swap", preload: false });
const lora = Lora({ variable: "--font-lora", subsets: ["latin"], display: "swap", preload: false });
const bebas = Bebas_Neue({ variable: "--font-bebas", subsets: ["latin"], weight: "400", display: "swap", preload: false });
const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], display: "swap", preload: false });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"], display: "swap", preload: false });

const FONT_VARS = [jakarta, inter, poppins, playfair, nunito, montserrat, dmsans, outfit, lora, bebas, fredoka, oswald].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: { default: "Cardápio Pro — Cardápio Digital com PDV integrado", template: "%s · Cardápio Pro" },
  description: "Cardápio digital bonito, PDV integrado, landing page por restaurante e rastreamento de anúncio até a venda. Planos a partir de R$ 149/mês.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ea580c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${FONT_VARS} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-background text-foreground">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
