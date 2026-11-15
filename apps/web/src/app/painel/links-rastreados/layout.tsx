"use client";

import { PlanGate } from "@/components/panel/plan/plan-gate";

export default function LinksLayout({ children }: { children: React.ReactNode }) {
  return <PlanGate recurso="links_rastreados">{children}</PlanGate>;
}
