"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Ban, Bike, CalendarClock, ChefHat, CircleCheck, Clock, CreditCard, LoaderCircle, MapPin, MessageCircle, PackageCheck, Receipt, RefreshCw, ShieldCheck, Store, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { pedidoParaWhatsapp } from "@cardapio/shared/defaults";
import { RestaurantLogo } from "@/components/shared/kit";
import { ThemeScope } from "@/components/shared/theme-scope";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { enderecoLinha, hora, moeda, whatsappLink } from "@/lib/format";
import { getOrder, METODO_LABEL, refreshPayment, type OrderDetail } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import type { Order, Payment, Restaurant, StatusPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { lerWhatsappUrl, WhatsappSendCard } from "./checkout/whatsapp-send";
import { PixPayment, useReorder } from "./pix-payment";

interface Step {
  key: string;
  label: string;
  desc: string;
  icon: LucideIcon;
  statuses: StatusPedido[];
}

function stepsFor(o: Order): Step[] {
  const entrega = o.tipo === "entrega";
  return [
    { key: "recebido", label: "Pedido recebido", desc: "O restaurante já recebeu seu pedido", icon: Receipt, statuses: ["novo"] },
    { key: "preparo", label: "Em preparo", desc: "Seu pedido está sendo preparado com carinho", icon: ChefHat, statuses: ["em_preparo"] },
    entrega
      ? { key: "saiu", label: "Saiu para entrega", desc: "O entregador está a caminho", icon: Bike, statuses: ["em_entrega"] }
      : { key: "pronto", label: o.tipo === "mesa" ? "Pronto para servir" : "Pronto para retirada", desc: o.tipo === "mesa" ? "Já vai chegar à sua mesa" : "Pode vir buscar!", icon: Store, statuses: ["pronto", "em_entrega"] },
    { key: "entregue", label: entrega ? "Entregue" : o.tipo === "mesa" ? "Servido" : "Retirado", desc: "Bom apetite!", icon: PackageCheck, statuses: ["concluido"] },
  ];
}

const ORDEM: StatusPedido[] = ["novo", "em_preparo", "pronto", "em_entrega", "concluido"];

function currentIndex(o: Order) {
  const entrega = o.tipo === "entrega";
  switch (o.status) {
    case "novo":
      return 0;
    case "em_preparo":
      return 1;
    case "pronto":
      return entrega ? 1 : 2;
    case "em_entrega":
      return 2;
    case "concluido":
      return 3;
    default:
      return -1;
  }
}

/** horário em que cada etapa foi atingida (primeira ocorrência de um status da etapa ou posterior) */
function stepTime(o: Order, step: Step) {
  const minRank = Math.min(...step.statuses.map((s) => ORDEM.indexOf(s)));
  const h = o.historico.find((x) => ORDEM.indexOf(x.status) >= minRank && x.status !== "cancelado");
  return h?.em;
}

function estimativa(o: Order, r: Restaurant) {
  const base = new Date(o.historico.find((h) => h.status === "novo")?.em ?? o.criadoEm).getTime();
  const [min, max] = o.tipo === "entrega" ? [r.entrega.tempoEntregaMin, r.entrega.tempoEntregaMax] : [r.tempoPreparo, r.tempoPreparo + 10];
  return `${hora(base + min * 60_000)} – ${hora(base + max * 60_000)}`;
}

export function OrderTracking({ slug, orderId }: { slug: string; orderId: string }) {
  const { data, loading } = useQuery(() => getOrder(orderId), [orderId]);

  if (loading && !data) return <TrackingSkeleton />;
  if (!data || !data.restaurant) return <OrderNotFound slug={slug} />;
  return (
    <ThemeScope tema={data.restaurant.tema} className="min-h-dvh">
      <TrackingContent detail={data as OrderDetail & { restaurant: Restaurant }} />
    </ThemeScope>
  );
}

function TrackingContent({ detail }: { detail: OrderDetail & { restaurant: Restaurant } }) {
  const { order: o, payment, restaurant: r } = detail;
  const reorder = useReorder(r.slug);
  const steps = stepsFor(o);
  const idx = currentIndex(o);
  const aguardando = o.status === "aguardando_pagamento";
  const cancelado = o.status === "cancelado";
  const concluido = o.status === "concluido";
  const motivo = o.historico.findLast((h) => h.status === "cancelado")?.motivo;
  const agendado = o.observacao?.startsWith("Agendado para");
  const wa = whatsappLink(r.whatsapp, `Olá, ${r.nome}! Sobre o meu pedido #${o.numero}.`);

  const cartaoOnline = o.metodoPagamento === "cartao_online";
  const [waSalvo] = useState(() => lerWhatsappUrl(o.id));
  const waPedido = o.canal === "whatsapp" ? (waSalvo ?? whatsappLink(r.whatsapp, pedidoParaWhatsapp(o, r))) : undefined;

  const headline = aguardando
    ? cartaoOnline
      ? { title: "Aguardando pagamento", text: "Conclua o pagamento com cartão no Mercado Pago para o restaurante começar a preparar." }
      : { title: "Aguardando pagamento", text: "Pague o Pix para o restaurante começar a preparar." }
    : cancelado
      ? { title: "Pedido cancelado", text: motivo ?? "Este pedido foi cancelado." }
      : { title: steps[Math.max(0, idx)].label, text: concluido ? "Obrigado pela preferência!" : steps[Math.max(0, idx)].desc };

  return (
    <>
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:h-16">
          <Link href={`/${r.slug}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            <RestaurantLogo src={r.logoUrl} nome={r.nome} size={34} className="ring-1 ring-border" />
            <span className="min-w-0">
              <span className="block truncate text-[15px] leading-tight font-bold">{r.nome}</span>
              <span className="block text-xs text-muted-foreground">Pedido #{o.numero}</span>
            </span>
          </Link>
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Esta página atualiza sozinha">
            <span className="relative size-2 rounded-full bg-emerald-500" aria-hidden>
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/60" />
            </span>
            Ao vivo
          </span>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-6 sm:py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8">
        <main className="min-w-0 space-y-5">
          {/* status principal */}
          <section key={o.status} className="animate-in overflow-hidden rounded-[calc(var(--radius)*1.2)] border bg-card shadow-[0_8px_30px_-18px_rgba(0,0,0,0.3)] duration-500 fade-in-0 slide-in-from-bottom-2" aria-live="polite">
            <div className={cn("p-5 sm:p-6", cancelado ? "bg-destructive/5" : "bg-[var(--brand-soft)]")}>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Pedido #{o.numero}</p>
              <h1 className="mt-1 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                {cancelado ? <Ban className="size-7 text-destructive" aria-hidden /> : concluido ? <CircleCheck className="size-7 text-primary" aria-hidden /> : null}
                {headline.title}
              </h1>
              <p className="mt-1 text-muted-foreground">{headline.text}</p>
              {!aguardando && !cancelado && !concluido && (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-card px-3.5 py-2 text-sm font-semibold ring-1 ring-border">
                  <Clock className="size-4 text-primary" aria-hidden />
                  {agendado ? "Pedido agendado" : `Previsão: ${estimativa(o, r)}`}
                </p>
              )}
            </div>

            {!aguardando && !cancelado && (
              <ol className="relative p-5 sm:p-6" aria-label="Andamento do pedido">
                {steps.map((s, i) => {
                  const done = i < idx || (i === idx && concluido);
                  const on = i === idx && !concluido;
                  const t = i <= idx ? stepTime(o, s) : undefined;
                  const last = i === steps.length - 1;
                  return (
                    <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0" aria-current={on ? "step" : undefined}>
                      {!last && (
                        <span className="absolute top-10 bottom-0 left-[19px] w-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                          <span className={cn("block w-full bg-primary transition-all duration-700", i < idx ? "h-full" : "h-0")} />
                        </span>
                      )}
                      <span
                        className={cn(
                          "relative z-10 grid size-10 shrink-0 place-items-center rounded-full transition-all duration-500",
                          done || on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                          on && "ring-4 ring-[var(--brand-soft)]",
                        )}
                      >
                        {on && <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" aria-hidden />}
                        <s.icon className="relative size-4.5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1 pt-1">
                        <div className="flex items-baseline justify-between gap-3">
                          <p className={cn("font-semibold", !(done || on) && "text-muted-foreground")}>{s.label}</p>
                          {t && <time className="shrink-0 text-sm text-muted-foreground tabular" dateTime={t}>{hora(t)}</time>}
                        </div>
                        {on && <p className="mt-0.5 text-sm text-muted-foreground">{s.desc}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {cancelado && (
              <div className="flex flex-col gap-2 p-5 sm:flex-row sm:p-6">
                <Button className="h-11 rounded-full px-5" onClick={() => reorder(o)}>
                  Refazer pedido
                </Button>
                <Button variant="outline" className="h-11 rounded-full px-5" nativeButton={false} render={<Link href={`/${r.slug}`} />}>
                  Voltar ao cardápio
                </Button>
              </div>
            )}
          </section>

          {aguardando && payment && o.metodoPagamento === "pix_online" && <PixPayment order={o} payment={payment} slug={r.slug} />}
          {aguardando && payment && cartaoOnline && <CardPaymentPending order={o} payment={payment} />}

          {waPedido && !cancelado && !aguardando && <WhatsappSendCard url={waPedido} numero={o.numero} afterPay={o.metodoPagamento === "pix_online" || cartaoOnline} />}

          {agendado && !cancelado && (
            <div className="flex items-start gap-3 rounded-[var(--radius)] border bg-card p-4 text-sm">
              <CalendarClock className="mt-0.5 size-4.5 shrink-0 text-primary" aria-hidden />
              <p>{o.observacao}</p>
            </div>
          )}

          <Button
            variant="outline"
            className="h-12 w-full rounded-full bg-card text-[15px] font-semibold"
            nativeButton={false}
            render={<a href={wa} target="_blank" rel="noopener noreferrer" />}
          >
            <MessageCircle /> Falar com o restaurante no WhatsApp
          </Button>
        </main>

        <aside className="mt-5 lg:mt-0" aria-label="Resumo do pedido">
          <div className="space-y-4 lg:sticky lg:top-24">
            <OrderSummary order={o} restaurant={r} />
          </div>
        </aside>
      </div>
    </>
  );
}

/** cartão no Mercado Pago (Checkout Pro): link para pagar/voltar ao pagamento + "Já paguei, verificar" */
function CardPaymentPending({ order: o, payment }: { order: Order; payment: Payment }) {
  const [checking, setChecking] = useState(false);
  const link = payment.linkPagamento ?? o.linkPagamento;
  const pid = payment.id;
  const verificar = async () => {
    setChecking(true);
    try {
      const res = await refreshPayment(pid);
      if (res.payment?.status === "pago") toast.success("Pagamento confirmado! Seu pedido foi enviado ao restaurante.");
      else if (res.payment?.status === "falhou") toast.error("O pagamento foi recusado. Tente de novo ou fale com o restaurante.");
      else toast.message("Ainda não recebemos a confirmação", { description: "Se você já pagou, aguarde alguns segundos e tente de novo." });
    } catch {
      toast.error("Não foi possível verificar agora. Tente novamente.");
    } finally {
      setChecking(false);
    }
  };

  // voltou do Mercado Pago (?payment_id=…&status=…): consulta o status uma vez (o SSE/useQuery atualiza a tela)
  const voltou = useRef(false);
  useEffect(() => {
    if (voltou.current) return;
    voltou.current = true;
    const q = new URLSearchParams(window.location.search);
    if (q.has("payment_id") || q.has("collection_status") || q.has("status")) void refreshPayment(pid).catch(() => undefined);
  }, [pid]);

  return (
    <div className="overflow-hidden rounded-[var(--radius)] border bg-card">
      <div className="flex items-center gap-2.5 border-b bg-[var(--brand-soft)] px-5 py-3.5">
        <LoaderCircle className="size-4.5 animate-spin text-primary" aria-hidden />
        <p className="font-semibold" aria-live="polite">
          Aguardando confirmação do cartão…
        </p>
      </div>
      <div className="space-y-3 p-5 text-sm">
        <p className="flex items-start gap-2 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          O pagamento é feito na página segura do Mercado Pago. Assim que for aprovado, esta tela atualiza sozinha.
        </p>
        {link && (
          <Button className="h-11 w-full rounded-full text-[15px]" nativeButton={false} render={<a href={link} />}>
            <CreditCard /> Ir para o pagamento
          </Button>
        )}
        <Button variant="outline" className="h-10 w-full rounded-full bg-card" onClick={() => void verificar()} disabled={checking}>
          {checking ? <LoaderCircle className="animate-spin" /> : <RefreshCw />} Já paguei, verificar
        </Button>
      </div>
    </div>
  );
}

function OrderSummary({ order: o, restaurant: r }: { order: Order; restaurant: Restaurant }) {
  return (
    <div className="overflow-hidden rounded-[calc(var(--radius)*1.2)] border bg-card">
      <div className="border-b px-5 py-4">
        <h2 className="font-bold">Resumo</h2>
        <p className="text-xs text-muted-foreground">Feito às {hora(o.criadoEm)}</p>
      </div>
      <ul className="divide-y px-5">
        {o.itens.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-3 text-sm">
            <div className="min-w-0">
              <p className="font-medium">
                <span className="mr-1 tabular">{i.quantidade}×</span>
                {i.nome}
              </p>
              {i.adicionais.length > 0 && <p className="mt-0.5 text-xs text-muted-foreground">{i.adicionais.map((a) => a.nome).join(" · ")}</p>}
              {i.observacao && <p className="mt-0.5 text-xs text-muted-foreground italic">“{i.observacao}”</p>}
            </div>
            <span className="shrink-0 tabular">{moeda(i.precoUnitario * i.quantidade)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1.5 border-t px-5 py-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Subtotal</dt>
          <dd className="tabular">{moeda(o.subtotal)}</dd>
        </div>
        {o.desconto > 0 && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Desconto{o.cupom ? ` (${o.cupom})` : ""}</dt>
            <dd className="tabular">−{moeda(o.desconto)}</dd>
          </div>
        )}
        {o.tipo === "entrega" && (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Entrega</dt>
            <dd className="tabular">{o.taxaEntrega === 0 ? "Grátis" : moeda(o.taxaEntrega)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t pt-2 text-base font-bold">
          <dt>Total</dt>
          <dd className="tabular">{moeda(o.total)}</dd>
        </div>
      </dl>
      <dl className="space-y-3 border-t bg-muted/40 px-5 py-4 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Pagamento</dt>
          <dd className="font-medium">
            {METODO_LABEL[o.metodoPagamento]}
            {o.trocoPara ? ` · troco para ${moeda(o.trocoPara)}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">{o.tipo === "entrega" ? "Entregar em" : o.tipo === "mesa" ? "Mesa" : "Retirar em"}</dt>
          <dd className="flex items-start gap-1.5 font-medium">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            {o.tipo === "entrega" ? enderecoLinha(o.endereco) : o.tipo === "mesa" ? `Mesa ${o.mesa ?? "—"}` : enderecoLinha(r.endereco)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Cliente</dt>
          <dd className="font-medium">{o.cliente.nome}</dd>
        </div>
      </dl>
    </div>
  );
}

function TrackingSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8" aria-busy="true" aria-label="Carregando pedido">
      <Skeleton className="h-10 w-48" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

function OrderNotFound({ slug }: { slug: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-5 grid size-20 place-items-center rounded-full bg-muted">
          <Receipt className="size-9 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        </div>
        <h1 className="text-2xl font-bold">Pedido não encontrado</h1>
        <p className="mt-2 text-muted-foreground">Confira o link do acompanhamento. Se você acabou de pedir, fale com o restaurante.</p>
        <Button className="mt-6 h-11 rounded-full px-6" nativeButton={false} render={<Link href={`/${slug}`} />}>
          Voltar ao cardápio
        </Button>
      </div>
    </main>
  );
}
