"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PLANOS, PLANOS_ORDEM, PLANO_ICON, usePlanPrices } from "@/components/shared/plan";
import type { PlanoId } from "@/lib/types";
import { cn } from "@/lib/utils";

const reais = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });

const CTA: Record<PlanoId, string> = {
  basico: "Começar no Básico",
  profissional: "Quero o Profissional",
  premium: "Falar sobre o Premium",
};

/** Cards de preço dos 3 planos (preços efetivos vêm de GET /platform/settings; fallback = tabela) */
export function PricingCards() {
  const { precos, settings } = usePlanPrices();
  const taxa = settings?.taxaTransacao ?? 1.99;
  return (
    <>
      <div className="mt-14 grid items-stretch gap-6 lg:grid-cols-3">
        {PLANOS_ORDEM.map((id) => {
          const p = PLANOS[id];
          const Icon = PLANO_ICON[id];
          const destaque = !!p.destaque;
          return (
            <article
              key={id}
              aria-labelledby={`plano-${id}`}
              className={cn(
                "relative flex flex-col rounded-[28px] border bg-card p-7 shadow-sm transition-shadow hover:shadow-lg sm:p-8",
                destaque && "border-primary shadow-xl shadow-orange-600/10 ring-4 ring-orange-500/10 lg:-my-3 lg:py-11",
              )}
            >
              {destaque && (
                <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3.5 py-1 text-xs font-bold whitespace-nowrap text-primary-foreground shadow-md">Mais escolhido</span>
              )}
              <div className="flex items-center gap-2.5">
                <span className={cn("grid size-10 place-items-center rounded-xl", destaque ? "bg-primary text-primary-foreground" : "bg-brand-soft text-brand")}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <h3 id={`plano-${id}`} className="text-xl font-bold">
                  {p.nome}
                </h3>
              </div>
              <p className="mt-3 min-h-10 text-sm text-muted-foreground">{p.resumo}</p>
              <p className="mt-6 flex items-end gap-1">
                <span className="pb-1.5 text-base font-semibold text-muted-foreground">R$</span>
                <span className="text-5xl font-extrabold tracking-tight tabular">{reais(precos[id])}</span>
                <span className="pb-1.5 text-muted-foreground">/mês</span>
              </p>
              <p className="mt-2 min-h-10 text-sm text-muted-foreground">
                {id === "basico" ? (
                  <>
                    + implementação de R$ {reais(p.implementacao)} <span className="font-semibold text-foreground">(isenta no plano anual)</span>
                  </>
                ) : id === "premium" ? (
                  <>
                    + verba de anúncios, <span className="font-semibold text-foreground">paga direto às plataformas</span>
                  </>
                ) : (
                  <span className="font-semibold text-foreground">Implementação inclusa</span>
                )}
              </p>
              <p className="mt-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Para quem</p>
              <p className="mt-1 text-sm">{p.paraQuem}</p>
              <ul className="mt-6 flex-1 space-y-3">
                {p.inclui.map((i) => (
                  <li key={i} className="flex gap-3 text-sm">
                    <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full", destaque ? "bg-primary text-primary-foreground" : "bg-brand-soft text-brand")}>
                      <Check className="size-3" strokeWidth={3.5} aria-hidden />
                    </span>
                    {i}
                  </li>
                ))}
              </ul>
              <Button
                size="lg"
                variant={destaque ? "default" : "outline"}
                className={cn("mt-8 h-12 w-full rounded-xl text-base", destaque && "shadow-lg shadow-orange-600/25")}
                nativeButton={false}
                render={<Link href={id === "premium" ? "/demo" : "/login?papel=dono"} />}
              >
                {CTA[id]} <ArrowRight className="size-4" />
              </Button>
            </article>
          );
        })}
      </div>
      <p className="mt-8 text-center text-sm text-muted-foreground">
        Todos os planos: <span className="font-semibold text-foreground">0% de comissão por pedido</span> · taxa de {taxa.toLocaleString("pt-BR")}% só nos pagamentos online · sem fidelidade ·
        avaliação grátis
      </p>
    </>
  );
}
