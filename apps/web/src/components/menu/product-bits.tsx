"use client";

import { Flame, Leaf, Sparkles, Tag, ThumbsUp, type LucideIcon } from "lucide-react";
import { moeda } from "@/lib/format";
import { bestForeground } from "@/lib/theme";
import type { Product, Selo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { descontoPct, normalizar, precoFinal, SELO_LABEL } from "./lib";
import { useTemaUI } from "./tema-ui";

const SELO_STYLE: Record<Selo, { icon: LucideIcon; className: string }> = {
  "mais-pedido": { icon: ThumbsUp, className: "bg-primary text-primary-foreground" },
  novo: { icon: Sparkles, className: "bg-foreground text-background" },
  // cor secundária (padrão: destaque)
  promo: { icon: Tag, className: "bg-[var(--secondary-brand)]" },
  vegano: { icon: Leaf, className: "bg-secondary text-secondary-foreground ring-1 ring-border" },
  picante: { icon: Flame, className: "bg-destructive/10 text-destructive ring-1 ring-destructive/20" },
};

export function SeloBadge({ selo, className }: { selo: Selo; className?: string }) {
  const t = useTemaUI();
  const s = SELO_STYLE[selo];
  const Icon = s.icon;
  const style = selo === "promo" ? { color: bestForeground(t.secondary ?? t.accent) } : undefined;
  return (
    <span className={cn("inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] font-semibold leading-none whitespace-nowrap", s.className, className)} style={style}>
      <Icon className="size-3" aria-hidden />
      {SELO_LABEL[selo]}
    </span>
  );
}

export function DiscountBadge({ pct, className }: { pct: number; className?: string }) {
  if (!pct) return null;
  return (
    <span className={cn("inline-flex h-5 items-center rounded-full bg-primary px-2 text-[11px] font-bold leading-none text-primary-foreground tabular", className)}>
      -{pct}%
    </span>
  );
}

/** selos do produto (sem "promo" quando já há o selo de -X%) */
export function ProductSelos({ product, max = 3, className }: { product: Product; max?: number; className?: string }) {
  const pct = descontoPct(product);
  const selos = product.selos.filter((s) => !(s === "promo" && pct > 0)).slice(0, max);
  if (!selos.length && !pct) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {pct > 0 && <DiscountBadge pct={pct} />}
      {selos.map((s) => (
        <SeloBadge key={s} selo={s} />
      ))}
    </div>
  );
}

export function Price({ product, className, size = "md" }: { product: Product; className?: string; size?: "sm" | "md" | "lg" }) {
  const final = precoFinal(product);
  const promo = final < product.preco;
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular", className)}>
      <span className={cn("font-bold text-foreground", size === "lg" ? "text-xl" : size === "sm" ? "text-sm" : "text-base")}>
        {moeda(final)}
      </span>
      {promo && (
        <span className={cn("text-muted-foreground line-through", size === "lg" ? "text-sm" : "text-xs")}>
          <span className="sr-only">de </span>
          {moeda(product.preco)}
        </span>
      )}
    </div>
  );
}

/** destaca o termo buscado (ignora acentos) */
export function Highlight({ text, term }: { text: string; term: string }) {
  const q = normalizar(term.trim());
  if (!q) return <>{text}</>;
  const norm = normalizar(text);
  const parts: React.ReactNode[] = [];
  let i = 0;
  let idx = norm.indexOf(q, i);
  while (idx !== -1) {
    if (idx > i) parts.push(text.slice(i, idx));
    parts.push(
      <mark key={idx} className="rounded-sm bg-[var(--brand-soft)] px-0.5 font-semibold text-foreground underline decoration-primary decoration-2 underline-offset-2">
        {text.slice(idx, idx + q.length)}
      </mark>,
    );
    i = idx + q.length;
    idx = norm.indexOf(q, i);
  }
  if (i < text.length) parts.push(text.slice(i));
  return <>{parts}</>;
}
