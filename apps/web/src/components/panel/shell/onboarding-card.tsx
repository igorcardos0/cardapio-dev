"use client";

import Link from "next/link";
import { ArrowRight, Check, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { cn } from "@/lib/utils";
import { onboardingStatus, rotaOnboarding } from "./onboarding";

/** card de progresso da configuração (dashboard) — some depois de publicar */
export function OnboardingProgressCard({ className }: { className?: string }) {
  const { restaurant } = useCurrentRestaurant();
  if (!restaurant) return null;
  const st = onboardingStatus(restaurant);
  if (st.publicado) return null;
  const pct = Math.round(st.progresso * 100);

  return (
    <section aria-label="Configuração do cardápio" className={cn("relative overflow-hidden rounded-2xl border bg-zinc-900 p-5 text-white sm:p-6", className)}>
      <div className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-orange-500/25 blur-3xl" aria-hidden />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-orange-300 uppercase">
            <ListChecks className="size-4" aria-hidden /> Configuração · {pct}%
          </p>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight">Falta pouco para seu cardápio ir ao ar</h2>
          <p className="mt-1 text-sm text-white/65">
            {st.feitas} de {st.total} etapas concluídas{st.proxima ? ` · próxima: ${st.proxima.titulo}` : ""}.
          </p>
          <ol className="mt-4 flex gap-1.5" aria-hidden>
            {st.etapas.map((e) => (
              <li key={e.id} className={cn("h-1.5 flex-1 rounded-full", e.feita ? "bg-orange-400" : "bg-white/15")} title={e.titulo} />
            ))}
          </ol>
          <ul className="mt-3 hidden flex-wrap gap-x-4 gap-y-1 text-xs text-white/60 sm:flex">
            {st.etapas.map((e) => (
              <li key={e.id} className={cn("flex items-center gap-1", e.feita && "text-white/90")}>
                {e.feita ? <Check className="size-3 text-orange-300" aria-hidden /> : <span className="size-1.5 rounded-full bg-white/30" aria-hidden />}
                {e.titulo}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button variant="ghost" className="text-white/80 hover:bg-white/10 hover:text-white" nativeButton={false} render={<Link href="/painel/configurar" />}>
            Ver checklist
          </Button>
          {st.proxima && (
            <Button nativeButton={false} render={<Link href={rotaOnboarding(st.proxima.rota)} />}>
              Continuar <ArrowRight />
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
