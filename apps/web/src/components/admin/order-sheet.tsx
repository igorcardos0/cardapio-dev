"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, MapPin, Phone, Store } from "lucide-react";
import { getOrder, METODO_LABEL, TIPO_LABEL } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { dataHora, enderecoLinha, moeda, telefone, whatsappLink } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/services/orders";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/shared/status-badge";
import { JourneyTimeline } from "@/components/shared/journey-timeline";
import { RestaurantLogo } from "@/components/shared/kit";
import { PixTimeline } from "./pix-timeline";

/** Drawer de detalhe de pedido (admin): itens, pagamento e jornada */
export function OrderSheet({ orderId, onOpenChange }: { orderId: string | null; onOpenChange: (open: boolean) => void }) {
  // mantém o último pedido renderizado durante a animação de saída
  const [shown, setShown] = useState(orderId);
  if (orderId && orderId !== shown) setShown(orderId);
  return (
    <Sheet open={!!orderId} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 data-[side=right]:sm:max-w-lg">
        {shown && <OrderDetailBody orderId={shown} />}
      </SheetContent>
    </Sheet>
  );
}

export function OrderDetailBody({ orderId, showPixTimeline = true }: { orderId: string; showPixTimeline?: boolean }) {
  const { data, loading } = useQuery(() => getOrder(orderId), [orderId]);

  if (loading)
    return (
      <div className="space-y-4 p-5">
        <SheetHeader className="p-0">
          <SheetTitle>Carregando pedido…</SheetTitle>
        </SheetHeader>
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  if (!data)
    return (
      <SheetHeader>
        <SheetTitle>Pedido não encontrado</SheetTitle>
      </SheetHeader>
    );

  const { order, payment, attribution, restaurant } = data;
  return (
    <div className="flex flex-col">
      <SheetHeader className="border-b p-5 pr-12">
        <div className="flex items-center gap-2">
          <SheetTitle className="text-lg font-semibold">Pedido #{order.numero}</SheetTitle>
          <OrderStatusBadge status={order.status} />
        </div>
        <SheetDescription>
          {dataHora(order.criadoEm)} · {TIPO_LABEL[order.tipo]}
          {order.mesa ? ` ${order.mesa}` : ""}
        </SheetDescription>
        {restaurant && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border bg-muted/40 p-2">
            <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={28} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium">{restaurant.nome}</span>
            <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/admin/restaurantes/${restaurant.id}`} />}>
              <Store /> Ver
            </Button>
          </div>
        )}
      </SheetHeader>

      <div className="space-y-5 p-5">
        <section aria-label="Cliente">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Cliente</h3>
          <p className="font-medium">{order.cliente.nome}</p>
          <a href={whatsappLink(order.cliente.telefone)} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <Phone className="size-3.5" aria-hidden /> {telefone(order.cliente.telefone)}
          </a>
          {order.endereco && (
            <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground">
              <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {enderecoLinha(order.endereco)}
            </p>
          )}
        </section>

        <Separator />

        <section aria-label="Itens">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Itens</h3>
          <ul className="space-y-2.5">
            {order.itens.map((it) => (
              <li key={it.id} className="flex gap-3 text-sm">
                <span className="w-6 shrink-0 font-semibold tabular">{it.quantidade}×</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{it.nome}</p>
                  {it.adicionais.length > 0 && <p className="text-xs text-muted-foreground">{it.adicionais.map((a) => a.nome).join(", ")}</p>}
                  {it.observacao && <p className="text-xs text-amber-700 dark:text-amber-300">Obs.: {it.observacao}</p>}
                </div>
                <span className="shrink-0 tabular">{moeda(it.precoUnitario * it.quantidade)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 rounded-xl bg-muted/50 p-3 text-sm">
            <Row k="Subtotal" v={moeda(order.subtotal)} />
            {order.taxaEntrega > 0 && <Row k="Entrega" v={moeda(order.taxaEntrega)} />}
            {order.desconto > 0 && <Row k={`Desconto${order.cupom ? ` (${order.cupom})` : ""}`} v={`− ${moeda(order.desconto)}`} />}
            <Row k="Total" v={moeda(order.total)} strong />
          </dl>
        </section>

        <Separator />

        <section aria-label="Pagamento">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Pagamento</h3>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="font-medium">{METODO_LABEL[order.metodoPagamento]}</span>
            {payment && <PaymentStatusBadge status={payment.status} />}
          </div>
          {payment && (
            <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <dt>Valor</dt>
              <dd className="text-right text-foreground tabular">{moeda(payment.valor)}</dd>
              <dt>Taxa plataforma</dt>
              <dd className="text-right text-foreground tabular">{moeda(payment.taxaPlataforma)}</dd>
              <dt>Líquido</dt>
              <dd className="text-right text-foreground tabular">{moeda(payment.valorLiquido)}</dd>
              {payment.pagoEm && (
                <>
                  <dt>Pago em</dt>
                  <dd className="text-right text-foreground">{dataHora(payment.pagoEm)}</dd>
                </>
              )}
              {payment.bandeira && (
                <>
                  <dt>Cartão</dt>
                  <dd className="text-right text-foreground">
                    {payment.bandeira} •••• {payment.ultimos4} {payment.parcelas && payment.parcelas > 1 ? `· ${payment.parcelas}x` : ""}
                  </dd>
                </>
              )}
              {payment.txid && (
                <>
                  <dt>txid</dt>
                  <dd className="truncate text-right font-mono text-foreground" title={payment.txid}>
                    {payment.txid}
                  </dd>
                </>
              )}
              {!payment.conciliado && (
                <>
                  <dt>Conciliação</dt>
                  <dd className="text-right font-medium text-rose-600">Divergente</dd>
                </>
              )}
            </dl>
          )}
          {showPixTimeline && payment?.pixEventos && payment.pixEventos.length > 0 && (
            <div className="mt-3">
              <PixTimeline payment={payment} />
            </div>
          )}
        </section>

        <Separator />

        <section aria-label="Jornada do pedido">
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Jornada (anúncio → pagamento)</h3>
          <JourneyTimeline order={order} attribution={attribution} compact />
        </section>

        {order.historico.length > 0 && (
          <>
            <Separator />
            <section aria-label="Histórico de status">
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Histórico de status</h3>
              <ol className="space-y-1 text-sm">
                {order.historico.map((h, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span>
                      {STATUS_LABEL[h.status]}
                      {h.motivo && <span className="text-muted-foreground"> · {h.motivo}</span>}
                    </span>
                    <time className="shrink-0 text-xs text-muted-foreground tabular">{dataHora(h.em)}</time>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}

        {restaurant && (
          <Button variant="outline" className="w-full" nativeButton={false} render={<a href={`/${restaurant.slug}/pedido/${order.id}`} target="_blank" rel="noreferrer" />}>
            <ExternalLink /> Ver acompanhamento do cliente
          </Button>
        )}
      </div>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={strong ? "flex justify-between border-t pt-1.5 font-semibold" : "flex justify-between text-muted-foreground"}>
      <dt>{k}</dt>
      <dd className="tabular">{v}</dd>
    </div>
  );
}
