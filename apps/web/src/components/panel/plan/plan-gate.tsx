"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRight, Check, Lock, ShieldCheck } from "lucide-react";
import { PLANOS, RECURSO_LABEL, planoMinimo, temRecurso, type Recurso } from "@cardapio/shared/plans";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PLANO_ICON, PlanBadge, usePlanPrices } from "@/components/shared/plan";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useAuth } from "@/lib/store/auth";
import { logActivity } from "@/lib/services/restaurants";
import { isPlanoBloqueado } from "@/lib/errors";
import { moeda } from "@/lib/format";
import type { PlanoId } from "@/lib/types";
import { cn } from "@/lib/utils";

/** o que cada recurso bloqueável entrega (texto do card de upgrade) */
const RECURSO_PITCH: Partial<Record<Recurso, string>> = {
  landing: "Uma página de venda com a sua marca, feita para anúncios, que leva o cliente direto ao cardápio — com a jornada rastreada do clique ao Pix.",
  links_rastreados: "Crie links e QR Codes por campanha (Instagram, Google, WhatsApp, panfleto) e veja cliques, pedidos e receita de cada um.",
  funil_atribuicao: "Veja onde os clientes desistem — da landing ao pedido pago — e qual canal trouxe o cliente e qual fechou a venda.",
  roi_campanhas: "Lance quanto investiu em cada campanha e veja ROAS, custo por pedido e lucro estimado de cada real investido em anúncios.",
  paginas_extras: "Novas páginas de venda para promoções e datas especiais.",
  gestao_trafego: "Nossa equipe cuida das suas campanhas no Meta, Google e TikTok.",
};

/** plano do restaurante atual do painel */
export function useRestaurantPlan() {
  const { restaurant, loading } = useCurrentRestaurant();
  const isAdmin = useAuth((s) => s.session?.role === "admin");
  const plano = restaurant?.plano;
  return { plano, restaurant, loading, isAdmin, tem: (r: Recurso) => temRecurso(plano, r) };
}

function useRequestUpgrade() {
  const { restaurant } = useCurrentRestaurant();
  const nome = useAuth((s) => s.session?.nome ?? "Dono");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const request = async (plano: PlanoId) => {
    if (!restaurant) return;
    setPending(true);
    try {
      await logActivity(restaurant.id, nome, `Pediu upgrade para o plano ${PLANOS[plano].nome}`);
      setSent(true);
      toast.success("Pedido de upgrade enviado", { description: "Nossa equipe entra em contato pelo WhatsApp em até 1 dia útil." });
    } catch {
      toast.error("Não foi possível enviar agora", { description: "Tente de novo em instantes." });
    } finally {
      setPending(false);
    }
  };
  return { request, sent, pending };
}

/** Card de upgrade: recurso fora do plano (também usado para o 402 da API) */
export function UpgradeCard({ recurso, planoMin, className, compact }: { recurso: Recurso; planoMin?: PlanoId; className?: string; compact?: boolean }) {
  const alvo = planoMin ?? planoMinimo(recurso);
  const plano = PLANOS[alvo];
  const Icon = PLANO_ICON[alvo];
  const { precos } = usePlanPrices();
  const { plano: atual } = useRestaurantPlan();
  const { request, sent, pending } = useRequestUpgrade();

  if (compact)
    return (
      <div className={cn("flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/40 px-6 py-10 text-center", className)}>
        <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
          <Lock className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-semibold">{RECURSO_LABEL[recurso]} no plano {plano.nome}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">{RECURSO_PITCH[recurso] ?? plano.resumo}</p>
        </div>
        <Button size="sm" nativeButton={false} render={<Link href={`/painel/plano?recurso=${recurso}`} />}>
          Ver planos <ArrowRight />
        </Button>
      </div>
    );

  return (
    <section className={cn("relative overflow-hidden rounded-3xl border bg-card shadow-sm", className)} aria-labelledby={`upgrade-${recurso}`}>
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-brand-soft blur-3xl" aria-hidden />
      <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-semibold text-muted-foreground">
            <Lock className="size-3.5" aria-hidden /> Recurso do plano {plano.nome}
          </span>
          <h1 id={`upgrade-${recurso}`} className="mt-4 text-2xl font-extrabold tracking-tight text-balance sm:text-3xl">
            Libere {RECURSO_LABEL[recurso].toLowerCase()} com o plano {plano.nome}
          </h1>
          <p className="mt-3 max-w-xl text-muted-foreground">{RECURSO_PITCH[recurso] ?? plano.resumo}</p>
          {atual && (
            <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              Seu plano hoje: <PlanBadge plano={atual} />
            </p>
          )}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="lg" disabled={pending || sent} onClick={() => void request(alvo)}>
              {sent ? (
                <>
                  <Check /> Pedido enviado
                </>
              ) : (
                <>
                  Quero o {plano.nome} <ArrowRight />
                </>
              )}
            </Button>
            <Button size="lg" variant="outline" nativeButton={false} render={<Link href="/painel/plano" />}>
              Comparar planos
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border bg-background/80 p-5 backdrop-blur sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <p className="font-bold">{plano.nome}</p>
              <p className="text-xs text-muted-foreground">{plano.paraQuem}</p>
            </div>
          </div>
          <p className="mt-4 flex items-baseline gap-1">
            <span className="text-3xl font-extrabold tracking-tight tabular">{moeda(precos[alvo])}</span>
            <span className="text-sm text-muted-foreground">/mês</span>
          </p>
          {plano.obs && <p className="mt-1 text-xs text-muted-foreground">{plano.obs}</p>}
          <ul className="mt-4 space-y-2 text-sm">
            {plano.inclui.map((i) => (
              <li key={i} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/**
 * Bloqueia a página quando o plano do restaurante não tem o recurso.
 * Admin (impersonando) vê o conteúdo com um aviso — a API também libera o admin.
 */
export function PlanGate({ recurso, children }: { recurso: Recurso; children: React.ReactNode }) {
  const { plano, loading, isAdmin, tem } = useRestaurantPlan();
  if (loading || !plano)
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    );
  if (tem(recurso)) return <>{children}</>;
  if (isAdmin)
    return (
      <>
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <strong>{RECURSO_LABEL[recurso]}</strong> não faz parte do plano {PLANOS[plano].nome} deste restaurante. Como super admin você consegue ver e editar; o dono vê o convite de upgrade.
          </p>
        </div>
        {children}
      </>
    );
  return <UpgradeCard recurso={recurso} />;
}

/** mostra o card de upgrade quando uma consulta voltou 402 da API */
export function PlanErrorFallback({ error, children }: { error: unknown; children: React.ReactNode }) {
  if (isPlanoBloqueado(error)) return <UpgradeCard recurso={error.recurso} planoMin={error.planoMinimo} />;
  return <>{children}</>;
}

/** painel de relatório bloqueado: mantém o título e troca o conteúdo pelo convite de upgrade */
export function LockedSection({ recurso, children }: { recurso: Recurso; children: React.ReactNode }) {
  const { tem, isAdmin, loading } = useRestaurantPlan();
  if (loading || tem(recurso) || isAdmin) return <>{children}</>;
  return <UpgradeCard recurso={recurso} compact />;
}
