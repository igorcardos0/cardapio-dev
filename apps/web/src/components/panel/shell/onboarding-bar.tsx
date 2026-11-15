"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, ListChecks, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { etapaDaRota, marcarEtapa, onboardingStatus, requestOnboardingSave, rotaOnboarding } from "./onboarding";

/**
 * Barra da configuração guiada: aparece no topo de qualquer página de etapa aberta com `?onboarding=1`.
 * "Salvar e continuar" pede às páginas que salvem (useOnboardingSave), marca a etapa e vai para a próxima.
 */
export function OnboardingBar({ restaurant, className }: { restaurant?: Restaurant; className?: string }) {
  const params = useSearchParams();
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const ativo = params?.get("onboarding") === "1";
  const etapa = etapaDaRota(pathname);
  if (!ativo || !etapa || !restaurant) return null;

  const { etapas, total } = onboardingStatus(restaurant);
  const atual = etapas[ETAPA_INDEX(etapas, etapa.id)]!;
  const proxima = etapas.slice(atual.index + 1).find((e) => !e.feita) ?? etapas[atual.index + 1];
  const ultima = etapa.id === "publicar";

  const avancar = async (salvar: boolean) => {
    setBusy(true);
    try {
      if (salvar) {
        const ok = await requestOnboardingSave();
        if (!ok) return;
        await marcarEtapa(restaurant, etapa.id, true);
      }
      router.push(proxima ? rotaOnboarding(proxima.rota) : "/painel/configurar");
    } catch {
      toast.error("Não foi possível salvar o progresso");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("border-b bg-zinc-900 text-white", className)} role="region" aria-label="Configuração guiada">
      <div className="mx-auto flex w-full max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="relative grid size-9 shrink-0 place-items-center" aria-hidden>
            <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
              <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeOpacity=".15" strokeWidth="3" />
              <circle cx="18" cy="18" r="15" fill="none" stroke="var(--color-brand, #f97316)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${((atual.index + 1) / total) * 94.2} 94.2`} />
            </svg>
            <span className="text-[11px] font-bold tabular">{atual.index + 1}</span>
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              Etapa {atual.index + 1} de {total} · {atual.titulo}
            </p>
            <p className="truncate text-xs text-white/60">{ultima ? "Última etapa: revise e publique o cardápio." : proxima ? `Próxima: ${proxima.titulo}` : "Depois desta, é só publicar."}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Button variant="ghost" size="sm" className="text-white/80 hover:bg-white/10 hover:text-white" nativeButton={false} render={<Link href="/painel/configurar" />}>
            <ListChecks /> <span className="hidden sm:inline">Checklist</span>
          </Button>
          {!ultima && (
            <>
              <Button variant="ghost" size="sm" className="hidden text-white/80 hover:bg-white/10 hover:text-white sm:inline-flex" disabled={busy} onClick={() => void avancar(false)}>
                Pular
              </Button>
              <Button size="sm" disabled={busy} onClick={() => void avancar(true)}>
                {busy ? <Loader2 className="animate-spin" /> : null} Salvar e continuar <ArrowRight />
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const ETAPA_INDEX = (etapas: { id: string }[], id: string) => Math.max(0, etapas.findIndex((e) => e.id === id));
