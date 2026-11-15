"use client";

import { useState } from "react";
import { CalendarClock, CirclePause, Minus, Plus, ShoppingBag, TicketPercent, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { moeda } from "@/lib/format";
import { validateCoupon } from "@/lib/services/products";
import { totalItem, useCart, type CartItem } from "@/lib/store/cart";
import type { DeliveryZone, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCartSummary } from "./hooks";
import { menorTaxa } from "./lib";
import { Media } from "./media";
import { ctaClass, useTemaUI } from "./tema-ui";

export type OrderAvailability = "ok" | "agendar" | "pausado" | "indisponivel";

export function EmptyCart({ compact }: { compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center px-6 text-center", compact ? "py-8" : "py-14")}>
      <div className="relative mb-4">
        <div className="grid size-20 place-items-center rounded-full bg-[var(--brand-soft)]">
          <ShoppingBag className="size-9 text-primary" strokeWidth={1.6} aria-hidden />
        </div>
        <span className="absolute -top-1 -right-1 size-5 rounded-full border-2 border-dashed border-primary/50" aria-hidden />
        <span className="absolute -bottom-1 -left-2 size-3 rounded-full bg-accent" aria-hidden />
      </div>
      <p className="font-semibold">Sua sacola está vazia</p>
      <p className="mt-1 max-w-[16rem] text-sm text-muted-foreground">Escolha algo gostoso no cardápio e adicione aqui.</p>
    </div>
  );
}

function QtyStepper({ item, restaurantId }: { item: CartItem; restaurantId: string }) {
  const setQty = useCart((s) => s.setQty);
  return (
    <div className="flex items-center rounded-full border bg-background">
      <Button
        variant="ghost"
        size="icon-sm"
        className="rounded-full"
        onClick={() => setQty(restaurantId, item.key, item.quantidade - 1)}
        aria-label={item.quantidade === 1 ? `Remover ${item.nome}` : `Diminuir ${item.nome}`}
      >
        {item.quantidade === 1 ? <Trash2 className="text-destructive" /> : <Minus />}
      </Button>
      <span className="w-6 text-center text-sm font-semibold tabular">{item.quantidade}</span>
      <Button variant="ghost" size="icon-sm" className="rounded-full" onClick={() => setQty(restaurantId, item.key, item.quantidade + 1)} aria-label={`Aumentar ${item.nome}`}>
        <Plus />
      </Button>
    </div>
  );
}

export function CartLine({ item, restaurantId, editable = true }: { item: CartItem; restaurantId: string; editable?: boolean }) {
  const remove = useCart((s) => s.remove);
  return (
    <li className="flex gap-3 py-3.5">
      <div className="relative size-14 shrink-0 overflow-hidden rounded-[calc(var(--radius)*0.6)] bg-muted">
        <Media src={item.imagemUrl} alt="" sizes="56px" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm leading-snug font-medium">
            {!editable && <span className="mr-1 font-semibold tabular">{item.quantidade}×</span>}
            {item.nome}
          </p>
          {editable && (
            <button
              type="button"
              onClick={() => remove(restaurantId, item.key)}
              className="-m-1 rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              aria-label={`Remover ${item.nome} da sacola`}
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        {item.adicionais.length > 0 && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{item.adicionais.map((a) => a.nome).join(" · ")}</p>}
        {item.observacao && <p className="mt-0.5 text-xs text-muted-foreground italic">“{item.observacao}”</p>}
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold tabular">{moeda(totalItem(item))}</span>
          {editable && <QtyStepper item={item} restaurantId={restaurantId} />}
        </div>
      </div>
    </li>
  );
}

export function CouponField({ restaurantId }: { restaurantId: string }) {
  const { cupom, cupomInfo, subtotal } = useCartSummary(restaurantId);
  const setCupom = useCart((s) => s.setCupom);
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (cupom) {
    const ok = cupomInfo?.ok;
    return (
      <div className={cn("flex items-center gap-2 rounded-[calc(var(--radius)*0.7)] border border-dashed px-3 py-2.5", ok ? "border-primary/50 bg-[var(--brand-soft)]" : "border-destructive/40 bg-destructive/5")}>
        <TicketPercent className={cn("size-4 shrink-0", ok ? "text-primary" : "text-destructive")} aria-hidden />
        <div className="min-w-0 flex-1 text-sm">
          <span className="font-semibold tracking-wide">{cupom}</span>
          <span className="ml-1.5 text-xs text-muted-foreground">{cupomInfo ? (ok ? `−${moeda(cupomInfo.desconto)}` : cupomInfo.erro) : "validando…"}</span>
        </div>
        <Button variant="ghost" size="icon-sm" onClick={() => setCupom(restaurantId, undefined)} aria-label="Remover cupom">
          <X />
        </Button>
      </div>
    );
  }

  const aplicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codigo.trim()) return;
    setBusy(true);
    try {
      const r = await validateCoupon(restaurantId, codigo, subtotal);
      if (r.ok && r.coupon) {
        setCupom(restaurantId, r.coupon.codigo);
        setErro(undefined);
        setCodigo("");
        toast.success(`Cupom ${r.coupon.codigo} aplicado: −${moeda(r.desconto)}`);
      } else setErro(r.erro ?? "Cupom inválido");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={aplicar}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <TicketPercent className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={codigo}
            onChange={(e) => {
              setCodigo(e.target.value.toUpperCase());
              setErro(undefined);
            }}
            placeholder="Cupom de desconto"
            aria-label="Código do cupom"
            aria-invalid={!!erro}
            className="h-9 bg-card pl-8 uppercase placeholder:normal-case"
          />
        </div>
        <Button type="submit" variant="outline" className="h-9" disabled={busy || !codigo.trim()}>
          Aplicar
        </Button>
      </div>
      {erro && (
        <p className="mt-1.5 text-xs text-destructive" role="alert">
          {erro}
        </p>
      )}
    </form>
  );
}

export function MinimumNotice({ restaurant, subtotal }: { restaurant: Restaurant; subtotal: number }) {
  if (!restaurant.entrega.entregaAtiva || !restaurant.pedidoMinimo || subtotal >= restaurant.pedidoMinimo) return null;
  const falta = restaurant.pedidoMinimo - subtotal;
  const pct = Math.min(100, (subtotal / restaurant.pedidoMinimo) * 100);
  return (
    <div className="rounded-[calc(var(--radius)*0.7)] bg-muted p-3">
      <p className="text-xs">
        Faltam <strong className="tabular">{moeda(falta)}</strong> para o pedido mínimo de entrega ({moeda(restaurant.pedidoMinimo)})
        {restaurant.entrega.retiradaAtiva && ". Na retirada não há mínimo."}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background" aria-hidden>
        <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const CTA_LABEL: Record<OrderAvailability, string> = {
  ok: "Continuar",
  agendar: "Agendar pedido",
  pausado: "Pedidos pausados",
  indisponivel: "Indisponível",
};

/** conteúdo da sacola (usado no Sheet e na coluna lateral do desktop) */
export function CartPanel({
  restaurant,
  zones,
  availability,
  onCheckout,
  variant,
}: {
  restaurant: Restaurant;
  zones: DeliveryZone[];
  availability: OrderAvailability;
  onCheckout: () => void;
  variant: "sheet" | "sidebar";
}) {
  const rid = restaurant.id;
  const estiloBotao = useTemaUI().botao;
  const { items, subtotal, quantidade, desconto, totalSemEntrega } = useCartSummary(rid);
  const clear = useCart((s) => s.clear);
  const taxa = menorTaxa(zones);
  const sidebar = variant === "sidebar";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {items.length === 0 ? (
        <EmptyCart compact={sidebar} />
      ) : (
        <>
          <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", sidebar ? "max-h-[calc(100dvh-26rem)] px-5" : "px-5")}>
            <div className="flex items-center justify-between pt-1">
              <p className="text-xs text-muted-foreground">
                {quantidade} {quantidade === 1 ? "item" : "itens"}
              </p>
              <button type="button" onClick={() => clear(rid)} className="rounded text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
                Limpar
              </button>
            </div>
            <ul className="divide-y">
              {items.map((i) => (
                <CartLine key={i.key} item={i} restaurantId={rid} />
              ))}
            </ul>
          </div>
          <div className="space-y-3 border-t px-5 pt-4 pb-5">
            <CouponField restaurantId={rid} />
            <MinimumNotice restaurant={restaurant} subtotal={subtotal} />
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular">{moeda(subtotal)}</dd>
              </div>
              {desconto > 0 && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Desconto</dt>
                  <dd className="font-medium tabular">−{moeda(desconto)}</dd>
                </div>
              )}
              {restaurant.entrega.entregaAtiva && taxa != null && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Entrega</dt>
                  <dd className="text-muted-foreground">{taxa === 0 ? "grátis em alguns bairros" : `a partir de ${moeda(taxa)}`}</dd>
                </div>
              )}
              <div className="flex justify-between pt-1.5 text-base font-bold">
                <dt>Total</dt>
                <dd className="tabular">{moeda(totalSemEntrega)}</dd>
              </div>
            </dl>
            {availability === "agendar" && (
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <CalendarClock className="mt-px size-3.5 shrink-0" aria-hidden /> Estamos fechados agora. Você pode agendar para a próxima abertura.
              </p>
            )}
            {availability === "pausado" && (
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <CirclePause className="mt-px size-3.5 shrink-0" aria-hidden /> O restaurante pausou os pedidos por alguns minutos. Tente novamente em breve.
              </p>
            )}
            <Button className={cn("h-12 w-full justify-between px-5 text-[15px] font-semibold", ctaClass(estiloBotao))} onClick={onCheckout} disabled={availability === "pausado" || availability === "indisponivel"}>
              <span>{CTA_LABEL[availability]}</span>
              <span className="tabular">{moeda(totalSemEntrega)}</span>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
