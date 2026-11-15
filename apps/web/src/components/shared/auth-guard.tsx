"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/store/auth";
import { verifySession } from "@/lib/services/auth";
import { ApiError } from "@/lib/errors";
import type { Role } from "@/lib/types";

/** valida o token uma vez por carga de página (compartilhado entre guards) */
let verifying: { token: string; p: Promise<void> } | null = null;

/** Guard no client: exige sessão com JWT do papel certo e confere o token com GET /auth/me */
export function RequireRole({ role, children }: { role: Exclude<Role, "cliente">; children: React.ReactNode }) {
  const session = useAuth((s) => s.session);
  const hydrated = useAuth((s) => s.hydrated);
  const verifiedToken = useAuth((s) => s.verifiedToken);
  const router = useRouter();
  const pathname = usePathname();
  // admin também pode ver o painel (impersonação)
  const allowed = !!session?.token && (session.role === role || (role === "dono" && session.role === "admin" && !!session.restaurantId));
  const token = session?.token;
  const verified = !!token && verifiedToken === token;

  useEffect(() => {
    if (hydrated && !allowed) router.replace(`/login?next=${encodeURIComponent(pathname ?? "/")}&papel=${role}`);
  }, [hydrated, allowed, router, pathname, role]);

  useEffect(() => {
    if (!hydrated || !allowed || !token || verified) return;
    if (verifying?.token !== token) verifying = { token, p: verifySession() };
    verifying.p.catch((e: unknown) => {
      // 401 já desloga e redireciona (cliente HTTP); falha de rede não bloqueia — as telas mostram o erro
      if (!(e instanceof ApiError && e.status === 401)) useAuth.getState().markVerified(token);
    });
  }, [hydrated, allowed, token, verified]);

  if (!hydrated || !allowed || !verified)
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-label="Carregando" />
      </div>
    );
  return <>{children}</>;
}
