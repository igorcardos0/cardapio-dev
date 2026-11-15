"use client";

import { Crown, Gem, Sparkles, type LucideIcon } from "lucide-react";
import { PLANOS, PLANOS_ORDEM } from "@cardapio/shared/plans";
import { useQuery } from "@/lib/services/use-query";
import { getPlatformSettings } from "@/lib/services/platform";
import type { PlanoId } from "@/lib/types";
import { cn } from "@/lib/utils";

export { PLANOS, PLANOS_ORDEM };

export const PLANO_ICON: Record<PlanoId, LucideIcon> = { basico: Sparkles, profissional: Crown, premium: Gem };

const PRECOS_PADRAO = Object.fromEntries(PLANOS_ORDEM.map((p) => [p, PLANOS[p].preco])) as Record<PlanoId, number>;

/** preços efetivos (GET /platform/settings `precos`), com os valores de tabela como fallback */
export function usePlanPrices() {
  const q = useQuery(() => getPlatformSettings(), [], { live: false });
  const precos: Record<PlanoId, number> = { ...PRECOS_PADRAO, ...(q.data?.precos ?? {}) };
  return { precos, settings: q.data, loading: q.loading };
}

export const planoNome = (p?: PlanoId) => (p && PLANOS[p] ? PLANOS[p].nome : "—");

const BADGE_TONE: Record<PlanoId, string> = {
  basico: "bg-zinc-100 text-zinc-700 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-700",
  profissional: "bg-brand-soft text-brand ring-brand/20",
  premium: "bg-violet-100 text-violet-700 ring-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:ring-violet-900",
};

export function PlanBadge({ plano, className }: { plano?: PlanoId; className?: string }) {
  if (!plano || !PLANOS[plano]) return null;
  const Icon = PLANO_ICON[plano];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset", BADGE_TONE[plano], className)}>
      <Icon className="size-3" aria-hidden />
      {PLANOS[plano].nome}
    </span>
  );
}
