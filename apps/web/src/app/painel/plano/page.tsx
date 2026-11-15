"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, Loader2, Lock, Sparkles } from "lucide-react";
import { PLANOS, PLANOS_ORDEM, RECURSO_LABEL, temRecurso, type Recurso } from "@cardapio/shared/plans";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader, Panel } from "@/components/shared/kit";
import { PLANO_ICON, PlanBadge, usePlanPrices } from "@/components/shared/plan";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useAuth } from "@/lib/store/auth";
import { useQuery } from "@/lib/services/use-query";
import { getSubscription } from "@/lib/services/platform";
import { logActivity } from "@/lib/services/restaurants";
import { data as fmtData, moeda } from "@/lib/format";
import type { PlanoId } from "@/lib/types";
import { cn } from "@/lib/utils";

/** recursos que mudam entre os planos (comparativo) */
const COMPARATIVO: Recurso[] = ["cardapio", "pdv", "pagamentos_online", "entregas", "cupons", "relatorios", "landing", "links_rastreados", "funil_atribuicao", "paginas_extras", "roi_campanhas", "gestao_trafego", "suporte_prioritario"];

export default function MeuPlanoPage() {
  const { restaurant, restaurantId } = useCurrentRestaurant();
  const nome = useAuth((s) => s.session?.nome ?? "Dono");
  const { precos } = usePlanPrices();
  const sub = useQuery(() => getSubscription(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  const [pedido, setPedido] = useState<PlanoId | null>(null);
  const [enviando, setEnviando] = useState<PlanoId | null>(null);
  const atual = restaurant?.plano;
  const idxAtual = atual ? PLANOS_ORDEM.indexOf(atual) : -1;

  const solicitar = async (p: PlanoId) => {
    if (!restaurant) return;
    setEnviando(p);
    try {
      await logActivity(restaurant.id, nome, `Pediu mudança para o plano ${PLANOS[p].nome}`);
      setPedido(p);
      toast.success("Pedido enviado", { description: "Nossa equipe confirma a mudança pelo WhatsApp em até 1 dia útil." });
    } catch {
      toast.error("Não foi possível enviar agora");
    } finally {
      setEnviando(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meu plano"
        description={
          atual ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              Você está no plano <PlanBadge plano={atual} />
              {sub.data && <span>· {moeda(sub.data.valor)}/mês · próximo vencimento {fmtData(sub.data.proximoVencimento)}</span>}
            </span>
          ) : (
            "Planos do Cardápio Pro"
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {PLANOS_ORDEM.map((id, i) => {
          const p = PLANOS[id];
          const Icon = PLANO_ICON[id];
          const isAtual = id === atual;
          const up = i > idxAtual;
          return (
            <section
              key={id}
              aria-label={`Plano ${p.nome}`}
              className={cn("relative flex flex-col rounded-2xl border bg-card p-6 shadow-sm", isAtual && "border-primary ring-2 ring-primary/25", p.destaque && !isAtual && "border-primary/40")}
            >
              {p.destaque && <span className="absolute -top-3 left-6 rounded-full bg-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">Mais escolhido</span>}
              <div className="flex items-center gap-2">
                <span className="flex size-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <Icon className="size-4.5" aria-hidden />
                </span>
                <h2 className="text-lg font-bold">{p.nome}</h2>
                {isAtual && <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-brand">Seu plano</span>}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{p.resumo}</p>
              <p className="mt-4 flex items-baseline gap-1">
                <span className="text-3xl font-extrabold tracking-tight tabular">{moeda(precos[id])}</span>
                <span className="text-sm text-muted-foreground">/mês</span>
              </p>
              {p.obs && <p className="mt-1 text-xs text-muted-foreground">{p.obs}</p>}
              <ul className="mt-4 flex-1 space-y-2 text-sm">
                {p.inclui.map((t) => (
                  <li key={t} className="flex gap-2">
                    <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                {!restaurant ? (
                  <Skeleton className="h-9 w-full" />
                ) : isAtual ? (
                  <Button variant="outline" className="w-full" disabled>
                    Plano atual
                  </Button>
                ) : (
                  <Button className="w-full" variant={up ? "default" : "outline"} disabled={!!enviando || pedido === id} onClick={() => void solicitar(id)}>
                    {enviando === id ? <Loader2 className="animate-spin" /> : pedido === id ? <Check /> : <Sparkles />}
                    {pedido === id ? "Pedido enviado" : up ? `Quero o ${p.nome}` : `Mudar para ${p.nome}`}
                  </Button>
                )}
              </div>
            </section>
          );
        })}
      </div>

      <Panel title="Comparativo de recursos" bodyClassName="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="px-5 py-3 font-medium text-muted-foreground">Recurso</th>
                {PLANOS_ORDEM.map((p) => (
                  <th key={p} className={cn("px-4 py-3 text-center font-semibold", p === atual && "text-brand")}>
                    {PLANOS[p].nome}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARATIVO.map((r) => (
                <tr key={r} className="border-b last:border-0">
                  <td className="px-5 py-2.5">{RECURSO_LABEL[r]}</td>
                  {PLANOS_ORDEM.map((p) => (
                    <td key={p} className={cn("px-4 py-2.5 text-center", p === atual && "bg-brand-soft/50")}>
                      {temRecurso(p, r) ? <Check className="mx-auto size-4 text-brand" aria-label="Incluso" /> : <Lock className="mx-auto size-3.5 text-muted-foreground/50" aria-label="Não incluso" />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
