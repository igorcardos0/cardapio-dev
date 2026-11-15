import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginScreen } from "@/components/marketing/login-screen";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Acesse o painel do restaurante ou o admin do Cardápio Pro.",
  robots: { index: false },
};

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LoginScreen />
    </Suspense>
  );
}
