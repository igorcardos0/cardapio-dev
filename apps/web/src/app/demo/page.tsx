import type { Metadata } from "next";
import { DemoScreen } from "@/components/marketing/demo-screen";
import { MotionStyles } from "@/components/marketing/motion-styles";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";

export const metadata: Metadata = {
  title: "Roteiro de demonstração",
  description: "Simule cliques de anúncio com UTMs reais e siga o roteiro de demonstração do Cardápio Pro.",
  robots: { index: false },
};

export default function DemoPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <MotionStyles />
      <SiteHeader />
      <main className="flex-1">
        <DemoScreen />
      </main>
      <SiteFooter />
    </div>
  );
}
