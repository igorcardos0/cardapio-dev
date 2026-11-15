"use client";

import { CreditCard, Eye, Megaphone, MousePointerClick, PartyPopper, QrCode, ShoppingBag, ShoppingCart, Store, type LucideIcon } from "lucide-react";
import { getJourney } from "@/lib/services/tracking";
import { useQuery } from "@/lib/services/use-query";
import { hora, dataCurta } from "@/lib/format";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import type { JourneyStep, Order, OrderAttribution } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const ICON: Record<JourneyStep["tipo"], LucideIcon> = {
  clique_anuncio: Megaphone,
  landing_visita: Store,
  landing_clique_pedido: MousePointerClick,
  visita_cardapio: Eye,
  ver_produto: Eye,
  add_sacola: ShoppingCart,
  inicio_checkout: ShoppingBag,
  pagamento_gerado: QrCode,
  pedido_pago: PartyPopper,
};

/** Linha do tempo da sessão: anúncio → landing → cardápio → sacola → pagamento (usada no painel e no admin) */
export function JourneyTimeline({ order, attribution, compact }: { order: Pick<Order, "id" | "origem" | "metodoPagamento">; attribution?: OrderAttribution; compact?: boolean }) {
  const { data, loading } = useQuery(() => getJourney(order.id), [order.id]);
  const o = order.origem;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5 text-xs">
        <Chip>{ORIGEM_LABEL[o.origem]}</Chip>
        {o.utm_medium && <Chip>{o.utm_medium}</Chip>}
        {o.utm_campaign && <Chip strong>{o.utm_campaign}</Chip>}
        <Chip tone={o.passouLanding ? "ok" : "muted"}>{o.passouLanding ? "Passou pela landing" : "Direto no cardápio"}</Chip>
        {attribution && attribution.firstTouch.origem !== attribution.lastTouch.origem && (
          <Chip tone="muted">
            1º toque: {ORIGEM_LABEL[attribution.firstTouch.origem]} · último: {ORIGEM_LABEL[attribution.lastTouch.origem]}
          </Chip>
        )}
      </div>
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-6 w-full" />
          ))}
        </div>
      ) : (
        <ol className={cn("relative space-y-0", compact && "text-sm")}>
          {(data ?? []).map((s, i, arr) => {
            const Icon = s.tipo === "pagamento_gerado" && order.metodoPagamento !== "pix_online" ? CreditCard : ICON[s.tipo];
            const last = i === arr.length - 1;
            return (
              <li key={`${s.tipo}-${i}`} className="relative flex gap-3 pb-3">
                {!last && <span className="absolute top-7 left-[13px] h-[calc(100%-20px)] w-px bg-border" aria-hidden />}
                <span className={cn("z-[1] flex size-7 shrink-0 items-center justify-center rounded-full border bg-background", s.tipo === "pedido_pago" && "border-emerald-300 bg-emerald-50 text-emerald-700", s.tipo === "clique_anuncio" && "border-orange-300 bg-orange-50 text-orange-700")}>
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3 pt-1">
                  <span className="text-sm leading-tight">{s.descricao}</span>
                  <time className="shrink-0 text-xs text-muted-foreground tabular" dateTime={s.em}>
                    {dataCurta(s.em)} {hora(s.em)}
                  </time>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {attribution && (
        <p className="text-xs text-muted-foreground">
          Tempo entre a primeira visita e a compra: <strong className="text-foreground">{attribution.minutosAteCompra < 120 ? `${attribution.minutosAteCompra} min` : `${Math.round(attribution.minutosAteCompra / 60)} h`}</strong> · dispositivo {attribution.dispositivo}
        </p>
      )}
    </div>
  );
}

function Chip({ children, strong, tone }: { children: React.ReactNode; strong?: boolean; tone?: "ok" | "muted" }) {
  return (
    <span
      className={cn(
        "rounded-md border px-1.5 py-0.5",
        strong && "border-orange-200 bg-orange-50 font-mono font-medium text-orange-800",
        tone === "ok" && "border-emerald-200 bg-emerald-50 text-emerald-800",
        tone === "muted" && "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}
