"use client";

import { RequireRole } from "@/components/shared/auth-guard";
import { AdminOrderAlerts } from "@/components/admin/order-alerts";
import { AdminShell } from "@/components/admin/admin-shell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireRole role="admin">
      <AdminOrderAlerts />
      <AdminShell>{children}</AdminShell>
    </RequireRole>
  );
}
