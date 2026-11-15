"use client";

import { PlanGate } from "@/components/panel/plan/plan-gate";

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <PlanGate recurso="landing">{children}</PlanGate>;
}
