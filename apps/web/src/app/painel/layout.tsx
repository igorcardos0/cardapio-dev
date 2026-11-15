"use client";

import { RequireRole } from "@/components/shared/auth-guard";
import { PanelShell } from "@/components/panel/shell/panel-shell";

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="dono">
      <PanelShell>{children}</PanelShell>
    </RequireRole>
  );
}
