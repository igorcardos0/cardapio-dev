"use client";

import { useState } from "react";
import { Bike, ClipboardList, Store, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/kit";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/shared/status-badge";
import { METODO_LABEL } from "@/lib/services/orders";
import { hora, moeda, relativo } from "@/lib/format";
import type { Order, StatusPagamento, TipoPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChannelBadge } from "./channel-badge";
import { isFresh } from "./order-utils";

const PAGE = 30;
export const TIPO_ICON: Record<TipoPedido, typeof Bike> = { entrega: Bike, retirada: Store, mesa: UtensilsCrossed };

export function OrderList({
  orders,
  selectedId,
  onSelect,
  payStatus,
  now,
  groupAwaiting,
}: {
  orders: Order[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  payStatus: Record<string, StatusPagamento>;
  now: number;
  /** separa "aguardando pagamento" num sub-grupo (aba Novos) */
  groupAwaiting?: boolean;
}) {
  const [limit, setLimit] = useState(PAGE);

  if (!orders.length) return <EmptyState icon={ClipboardList} title="Nenhum pedido aqui" description="Ajuste a busca ou os filtros, ou aguarde novos pedidos." />;

  const visible = orders.slice(0, limit);
  const groups: { label?: string; items: Order[] }[] = groupAwaiting
    ? [
        { label: "Novos · aguardando aceite", items: visible.filter((o) => o.status === "novo") },
        { label: "Aguardando pagamento (Pix)", items: visible.filter((o) => o.status === "aguardando_pagamento") },
      ].filter((g) => g.items.length)
    : [{ items: visible }];

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const rows = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-order-row]"));
    if (!rows.length) return;
    e.preventDefault();
    const i = rows.indexOf(document.activeElement as HTMLButtonElement);
    const nextIdx = i < 0 ? 0 : e.key === "ArrowDown" ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
    rows[nextIdx]?.focus();
  };

  return (
    <div onKeyDown={onKeyDown}>
      {groups.map((g, gi) => (
        <div key={gi}>
          {g.label && <p className="sticky top-0 z-[1] border-b bg-muted/80 px-4 py-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase backdrop-blur">{g.label}</p>}
          <ul className="divide-y" aria-label={g.label ?? "Pedidos"}>
            {g.items.map((o) => (
              <li key={o.id}>
                <OrderRow order={o} active={o.id === selectedId} fresh={isFresh(o, now)} pay={payStatus[o.id]} onSelect={onSelect} />
              </li>
            ))}
          </ul>
        </div>
      ))}
      {orders.length > limit && (
        <div className="border-t p-3">
          <Button variant="outline" className="w-full" onClick={() => setLimit((l) => l + PAGE)}>
            Carregar mais ({orders.length - limit} restantes)
          </Button>
        </div>
      )}
    </div>
  );
}

function OrderRow({ order: o, active, fresh, pay, onSelect }: { order: Order; active: boolean; fresh: boolean; pay?: StatusPagamento; onSelect: (id: string) => void }) {
  const Icon = TIPO_ICON[o.tipo];
  const online = o.metodoPagamento === "pix_online" || o.metodoPagamento === "cartao_online";
  return (
    <button
      type="button"
      data-order-row
      aria-current={active ? "true" : undefined}
      onClick={() => onSelect(o.id)}
      className={cn(
        "relative flex w-full items-start gap-3 px-4 py-3 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
        active && "bg-brand-soft hover:bg-brand-soft",
        fresh && "animate-flash",
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary" aria-hidden />}
      <span className={cn("mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl", o.status === "novo" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
        <Icon className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            <span className="text-sm font-bold tabular">#{o.numero}</span>
            <span className="truncate text-sm font-medium">{o.cliente.nome}</span>
          </span>
          <span className="shrink-0 text-sm font-semibold tabular">{moeda(o.total)}</span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {o.tipo === "entrega" && o.endereco ? `${o.endereco.rua}, ${o.endereco.numero} · ${o.endereco.bairro}` : o.tipo === "mesa" ? (o.mesa ?? "Mesa") : "Retirada no balcão"}
        </span>
        <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <OrderStatusBadge status={o.status} />
          {online && pay && <PaymentStatusBadge status={pay} />}
          <ChannelBadge order={o} />
          <span className="text-xs text-muted-foreground">{METODO_LABEL[o.metodoPagamento]}</span>
          <span className="ml-auto text-xs text-muted-foreground tabular" title={hora(o.criadoEm)}>
            {relativo(o.criadoEm)}
          </span>
        </span>
      </span>
    </button>
  );
}
