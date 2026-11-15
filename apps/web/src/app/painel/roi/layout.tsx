"use client";

import { PlanGate } from "@/components/panel/plan/plan-gate";

export default function RoiLayout({ children }: { children: React.ReactNode }) {
  return <PlanGate recurso="roi_campanhas">{children}</PlanGate>;
}
