"use client";

import { Bike, Clock, Search, ShoppingBasket, Star, Store, X } from "lucide-react";
import { RestaurantLogo } from "@/components/shared/kit";
import { Input } from "@/components/ui/input";
import { moeda, numero } from "@/lib/format";
import type { OpenStatus } from "@/lib/restaurant-status";
import type { DeliveryZone, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CartButton } from "./cart-sheet";
import { menorTaxa, tempoEntregaLabel } from "./lib";
import { Media } from "./media";
import { CAPA_ALTURA, capaFundoStyle, capaOverlayStyle, HEADING, useTemaUI } from "./tema-ui";

export function OpenBadge({ status, className, onDark }: { status: OpenStatus; className?: string; onDark?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
        onDark ? "bg-black/45 text-white ring-1 ring-white/20 backdrop-blur" : "bg-card text-foreground ring-1 ring-border",
        className,
      )}
    >
      <span className={cn("relative size-2 rounded-full", status.aberto ? "bg-emerald-500" : "bg-zinc-400")} aria-hidden>
        {status.aberto && <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/70" />}
      </span>
      {status.label}
    </span>
  );
}

export function SearchBox({ value, onChange, className, id }: { value: string; onChange: (v: string) => void; className?: string; id: string }) {
  return (
    <div className={cn("relative", className)} role="search">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <label htmlFor={id} className="sr-only">
        Buscar no cardápio
      </label>
      <Input
        id={id}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar no cardápio"
        autoComplete="off"
        className="h-11 rounded-full border-transparent bg-muted pr-10 pl-10 text-[15px] shadow-none focus-visible:bg-card [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Limpar busca"
          className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <X className="size-4" />
        </button>
      )}
    </div>
  );
}

/** header fixo do desktop: logo, busca e sacola */
export function DesktopHeader({
  restaurant,
  search,
  onSearch,
  onOpenCart,
}: {
  restaurant: Restaurant;
  search: string;
  onSearch: (v: string) => void;
  onOpenCart: () => void;
}) {
  const t = useTemaUI();
  return (
    <header className="sticky top-0 z-30 hidden h-16 border-b bg-background/85 backdrop-blur-md lg:block">
      <div className="mx-auto flex h-full max-w-6xl items-center gap-6 px-4">
        <a href="#topo" className="flex min-w-0 items-center gap-3 rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={36} className="ring-1 ring-border" />
          <span className={cn("truncate font-bold", HEADING)}>{restaurant.nome}</span>
        </a>
        {t.mostrarBusca ? <SearchBox id="busca-desktop" value={search} onChange={onSearch} className="mx-auto w-full max-w-md" /> : <span className="mx-auto" />}
        <CartButton restaurantId={restaurant.id} onOpen={onOpenCart} className="shrink-0" />
      </div>
    </header>
  );
}

function InfoLine({ restaurant, zones, className }: { restaurant: Restaurant; zones: DeliveryZone[]; className?: string }) {
  const t = useTemaUI();
  const taxa = menorTaxa(zones);
  const items: { icon: typeof Star; label: string; strong?: boolean }[] = [];
  if (t.mostrarNota) items.push({ icon: Star, label: `${restaurant.nota.toFixed(1).replace(".", ",")} (${numero(restaurant.avaliacoes)})`, strong: true });
  if (restaurant.entrega.entregaAtiva) {
    if (t.mostrarTempo) items.push({ icon: Clock, label: tempoEntregaLabel(restaurant) });
    if (taxa != null && t.mostrarTaxa) items.push({ icon: Bike, label: taxa === 0 ? "Entrega grátis" : `Entrega a partir de ${moeda(taxa)}` });
  } else if (restaurant.entrega.retiradaAtiva && t.mostrarTempo) {
    items.push({ icon: Store, label: `Retirada em ~${restaurant.tempoPreparo} min` });
  }
  if (!items.length && !(restaurant.pedidoMinimo > 0 && restaurant.entrega.entregaAtiva)) return null;
  if (restaurant.pedidoMinimo > 0 && restaurant.entrega.entregaAtiva) items.push({ icon: ShoppingBasket, label: `Mínimo ${moeda(restaurant.pedidoMinimo)}` });
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted-foreground", className)}>
      {items.map((it, i) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {i > 0 && <span className="-ml-1.5 mr-0.5 opacity-50" aria-hidden>·</span>}
          <it.icon className={cn("size-3.5", it.strong && "fill-current text-amber-500")} aria-hidden />
          <span className={cn(it.strong && "font-semibold text-foreground")}>{it.label}</span>
        </li>
      ))}
    </ul>
  );
}

/** capa: mobile full-bleed com degradê; desktop larga e arredondada */
export function MenuHero({ restaurant, zones, status }: { restaurant: Restaurant; zones: DeliveryZone[]; status: OpenStatus }) {
  const t = useTemaUI();
  const foto = t.estiloCapa === "foto" && !!restaurant.capaUrl;
  return (
    <section id="topo" aria-label={restaurant.nome} className="lg:mx-auto lg:max-w-6xl lg:px-4 lg:pt-6">
      <div className={cn("relative w-full overflow-hidden bg-muted lg:rounded-[calc(var(--radius)*1.4)]", CAPA_ALTURA[t.capaAltura])} style={foto ? undefined : (capaFundoStyle(t) ?? { background: "var(--primary)" })}>
        {foto && <Media src={restaurant.capaUrl} alt="" sizes="(min-width:1024px) 1152px, 100vw" priority />}
        {!foto && <CapaPattern />}
        <div className="absolute inset-0" style={capaOverlayStyle(foto ? t.capaOverlay : Math.round(t.capaOverlay * 0.6))} aria-hidden />
        <div className="absolute top-3 left-4 lg:hidden">
          <OpenBadge status={status} onDark />
        </div>
        <div className="absolute inset-x-0 bottom-0 hidden items-end gap-5 p-7 lg:flex">
          <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={96} className="shadow-xl ring-4 ring-white/90" />
          <div className="min-w-0 flex-1 pb-1 text-white">
            <OpenBadge status={status} onDark className="mb-2" />
            <h1 className={cn("text-4xl font-extrabold tracking-tight drop-shadow-sm", HEADING)}>{restaurant.nome}</h1>
            <p className="mt-1 line-clamp-1 max-w-2xl text-white/85">{restaurant.descricao}</p>
          </div>
        </div>
      </div>

      {/* mobile: card sobreposto */}
      <div className="relative -mt-12 px-4 lg:hidden">
        <div className="relative rounded-[calc(var(--radius)*1.2)] border bg-card p-4 pt-12 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.25)]">
          <RestaurantLogo src={restaurant.logoUrl} nome={restaurant.nome} size={72} className="absolute -top-0 left-8 -translate-y-1/2 shadow-lg ring-4 ring-card" />
          <h1 className={cn("text-[22px] leading-tight font-extrabold tracking-tight", HEADING)}>{restaurant.nome}</h1>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{restaurant.descricao}</p>
          <InfoLine restaurant={restaurant} zones={zones} className="mt-3" />
        </div>
      </div>

      <div className="hidden lg:block">
        <InfoLine restaurant={restaurant} zones={zones} className="mt-4 px-1 text-sm" />
      </div>
    </section>
  );
}

/** textura sutil para capas de cor sólida/gradiente */
function CapaPattern() {
  return (
    <div
      className="absolute inset-0 opacity-[0.12]"
      style={{ backgroundImage: "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)", backgroundSize: "18px 18px", color: "var(--primary-foreground)" }}
      aria-hidden
    />
  );
}
