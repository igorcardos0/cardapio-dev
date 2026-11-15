"use client";

import { DashboardView } from "@/components/panel/dashboard/dashboard-view";
import { OnboardingProgressCard } from "@/components/panel/shell/onboarding-card";

export default function PainelDashboardPage() {
  return (
    <>
      <OnboardingProgressCard className="mb-6" />
      <DashboardView />
    </>
  );
}
