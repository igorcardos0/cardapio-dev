"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Ban, Bike, CheckCircle2, Clock, Loader2, MapPin, MessageCircle, Phone, Store, Ticket, UtensilsCrossed, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/kit";
import { JourneyTimeline } from "@/components/shared/journey-timeline";
import { OrderStatusBadge, PaymentStatusBadge, ORDER_STATUS_DOT } from "@/components/shared/status-badge";
import { confirmPixPayment, getOrder, METODO_LABEL, nextStatusFor, STATUS_LABEL, TIPO_LABEL, updateOrderStatus } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { dataHora, enderecoLinha, hora, mapsLink, moeda, relativo, telefone, whatsappLink } from "@/lib/format";
import type { Order, StatusPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CancelOrderDialog } from "./cancel-dialog";
import { actionLabel } from "./order-utils";
import { ChannelBadge } from "./channel-badge";
import { OrderWhatsappActions } from "./order-whatsapp";
import { PrintOrderButton } from "./print-ticket";

export function OrderDetail({ orderId, onClose, className }: { orderId: string; onClose?: () => void; className?: string }) {
  const { data, loading } = useQuery(() => getOrder(orderId), [orderId]);
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (loading)
    return (
      <div className={cn("space-y-4 p-5", className)}>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  if (!data) return <EmptyState icon={UtensilsCrossed} title="Pedido não encontrado" description="Ele pode ter sido removido ao restaurar os dados de exemplo." />;

  const { order, payment, attribution, restaurant } = data;
  const next = order.status === "aguardando_pagamento" ? undefined : nextStatusFor(order);
  const canCancel = order.status !== "concluido" && order.status !== "cancelado";

  const advance = async (to: StatusPedido) => {
    setBusy(true);
    try {
      await updateOrderStatus(order.id, to);
      toast.success(`Pedido #${order.numero}: ${STATUS_LABEL[to]}`);
    } catch {
      toast.error("Não foi possível atualizar o pedido");
    } finally {
      setBusy(false);
    }
  };

  const confirmPayment = async () => {
    setBusy(true);
    try {
      if (payment && payment.metodo === "pix_online" && payment.status === "pendente") await confirmPixPayment(payment.id);
      else await updateOrderStatus(order.id, "novo");
      toast.success(`Pagamento do pedido #${order.numero} confirmado`, { description: "O pedido foi para a fila de novos." });
    } finally {
      setBusy(false);
    }
  };

  const waText = `Olá, ${order.cliente.nome.split(" ")[0]}! Aqui é do ${restaurant?.nome ?? "restaurante"}, sobre o seu pedido #${order.numero}.`;
  const qtd = order.itens.reduce((s, it) => s + it.quantidade, 0);
  const cancelMotivo = [...order.historico].reverse().find((h) => h.status === "cancelado")?.motivo;

  return (
    <div className={cn("flex flex-col", className)}>
      {/* cabeçalho */}
      <div className="flex items-start justify-between gap-3 border-b px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight">Pedido #{order.numero}</h2>
            <OrderStatusBadge status={order.status} />
            <ChannelBadge order={order} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {dataHora(order.criadoEm)} · {relativo(order.criadoEm)} · {TIPO_LABEL[order.tipo]}
            {order.mesa ? ` ${order.mesa}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <PrintOrderButton order={order} restaurant={restaurant} compact />
          {onClose && (
            <Button variant="ghost" size="icon-sm" aria-label="Fechar detalhe" onClick={onClose}>
              <X />
            </Button>
          )}
        </div>
      </div>

      {/* ações */}
      {(next || order.status === "aguardando_pagamento" || canCancel) && (
        <div className="flex flex-wrap gap-2 border-b bg-muted/30 px-5 py-3">
          {order.status === "aguardando_pagamento" && (
            <Button size="lg" disabled={busy} onClick={() => void confirmPayment()} className="flex-1 sm:flex-none">
              {busy ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Confirmar pagamento manualmente
            </Button>
          )}
          {next && (
            <Button size="lg" disabled={busy} onClick={() => void advance(next)} className="flex-1 sm:flex-none">
              {busy ? <Loader2 className="animate-spin" /> : next === "em_entrega" ? <Bike /> : <CheckCircle2 />} {actionLabel(order, next)}
            </Button>
          )}
          <PrintOrderButton order={order} restaurant={restaurant} />
          {canCancel && (
            <Button size="lg" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setCancelOpen(true)}>
              <Ban /> Cancelar
            </Button>
          )}
        </div>
      )}

      <div className="space-y-6 px-5 py-5">
        {order.status === "aguardando_pagamento" && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200 ring-inset">
            Aguardando o cliente pagar o Pix. O pedido entra na fila assim que o pagamento for confirmado.
          </p>
        )}
        {order.status === "cancelado" && (
          <p className="rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-700">
            Cancelado{cancelMotivo ? `: ${cancelMotivo}` : ""}
          </p>
        )}

        {/* cliente */}
        <Section title="Cliente">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{order.cliente.nome}</p>
              <p className="text-sm text-muted-foreground tabular">{telefone(order.cliente.telefone)}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={`tel:${order.cliente.telefone}`} />} aria-label={`Ligar para ${order.cliente.nome}`}>
                <Phone />
              </Button>
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={whatsappLink(order.cliente.telefone, waText)} target="_blank" rel="noreferrer" />} aria-label={`Conversar com ${order.cliente.nome} no WhatsApp`}>
                <MessageCircle />
              </Button>
            </div>
          </div>
        </Section>

        {/* WhatsApp */}
        <Section title="WhatsApp">
          <OrderWhatsappActions order={order} restaurant={restaurant} />
        </Section>

        {/* entrega */}
        <Section title={TIPO_LABEL[order.tipo]}>
          {order.tipo === "entrega" && order.endereco ? (
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 text-sm">
                  <p>{enderecoLinha(order.endereco)}</p>
                  <p className="text-muted-foreground">
                    {order.endereco.cidade} - {order.endereco.uf}
                  </p>
                  {order.endereco.referencia && <p className="mt-1 text-muted-foreground">Ref.: {order.endereco.referencia}</p>}
                </div>
              </div>
              <Button variant="outline" size="sm" nativeButton={false} render={<a href={mapsLink(order.endereco)} target="_blank" rel="noreferrer" />}>
                <MapPin /> Ver no mapa
              </Button>
            </div>
          ) : order.tipo === "mesa" ? (
            <p className="flex items-center gap-2 text-sm">
              <UtensilsCrossed className="size-4 text-muted-foreground" aria-hidden /> Consumo no local · {order.mesa ?? "Mesa"}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-sm">
              <Store className="size-4 text-muted-foreground" aria-hidden /> Cliente retira no balcão
            </p>
          )}
        </Section>

        {/* itens */}
        <Section title={`Itens (${qtd})`}>
          <ul className="divide-y rounded-xl border">
            {order.itens.map((it) => (
              <li key={it.id} className="flex gap-3 p-3">
                {it.imagemUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.imagemUrl} alt="" className="size-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                ) : (
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-muted text-sm font-bold">{it.quantidade}x</span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium">
                      <span className="text-brand tabular">{it.quantidade}×</span> {it.nome}
                    </p>
                    <span className="text-sm font-semibold tabular">{moeda(it.precoUnitario * it.quantidade)}</span>
                  </div>
                  {it.adicionais.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                      {it.adicionais.map((a, i) => (
                        <li key={i}>
                          + {a.nome}
                          {a.preco > 0 && <span className="tabular"> ({moeda(a.preco)})</span>}
                          <span className="opacity-70"> · {a.grupo}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {it.observacao && <p className="mt-1.5 rounded-md bg-amber-50 px-2 py-1 text-xs text-amber-800">Obs.: {it.observacao}</p>}
                </div>
              </li>
            ))}
          </ul>
          {order.observacao && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200 ring-inset">Observação do pedido: {order.observacao}</p>}
        </Section>

        {/* pagamento */}
        <Section title="Pagamento">
          <div className="rounded-xl border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">{METODO_LABEL[order.metodoPagamento]}</span>
              {payment && <PaymentStatusBadge status={payment.status} />}
            </div>
            {payment?.pagoEm && <p className="mt-1 text-xs text-muted-foreground">Pago às {hora(payment.pagoEm)}</p>}
            {payment?.metodo === "pix_online" && payment.status === "pendente" && <p className="mt-1 text-xs text-amber-700">Pix gerado, aguardando pagamento do cliente.</p>}
            {payment?.bandeira && (
              <p className="mt-1 text-xs text-muted-foreground">
                {payment.bandeira} •••• {payment.ultimos4}
                {payment.parcelas && payment.parcelas > 1 ? ` · ${payment.parcelas}x` : ""}
              </p>
            )}
            {order.trocoPara ? (
              <p className="mt-1 text-xs text-muted-foreground">
                Troco para {moeda(order.trocoPara)} · levar <strong className="text-foreground">{moeda(Math.max(0, order.trocoPara - order.total))}</strong>
              </p>
            ) : null}
            <dl className="mt-3 space-y-1 border-t pt-3 text-sm">
              <TotalRow label="Subtotal" value={moeda(order.subtotal)} />
              <TotalRow label="Taxa de entrega" value={order.taxaEntrega ? moeda(order.taxaEntrega) : "Grátis"} />
              {order.desconto > 0 && (
                <TotalRow
                  label={
                    <span className="inline-flex items-center gap-1">
                      <Ticket className="size-3.5" aria-hidden /> Desconto{order.cupom ? ` (${order.cupom})` : ""}
                    </span>
                  }
                  value={`− ${moeda(order.desconto)}`}
                  className="text-emerald-700"
                />
              )}
              <TotalRow label="Total" value={moeda(order.total)} className="pt-1 text-base font-bold" />
            </dl>
          </div>
        </Section>

        {/* histórico */}
        <Section title="Histórico">
          <StatusHistory order={order} />
        </Section>

        {/* jornada */}
        <Section title="Jornada do pedido">
          <JourneyTimeline order={order} attribution={attribution} compact />
        </Section>
      </div>

      <CancelOrderDialog order={order} payment={payment} open={cancelOpen} onOpenChange={setCancelOpen} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

function TotalRow({ label, value, className }: { label: React.ReactNode; value: string; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}

function StatusHistory({ order }: { order: Order }) {
  return (
    <ol className="space-y-2">
      {order.historico.map((h, i) => (
        <li key={i} className="flex items-start gap-3 text-sm">
          <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", ORDER_STATUS_DOT[h.status])} aria-hidden />
          <div className="flex min-w-0 flex-1 items-baseline justify-between gap-3">
            <span>
              {STATUS_LABEL[h.status]}
              {h.motivo && <span className="text-muted-foreground"> · {h.motivo}</span>}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular">
              <Clock className="size-3" aria-hidden /> {hora(h.em)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
