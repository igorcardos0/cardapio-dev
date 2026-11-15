"use client";

import { ShoppingBag, X } from "lucide-react";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { moeda } from "@/lib/format";
import type { DeliveryZone, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CartPanel, type OrderAvailability } from "./cart-panel";
import { useCartBump, useCartSummary, useIsDesktop } from "./hooks";
import { ctaClass, useTemaUI } from "./tema-ui";

export function CartSheet({
  open,
  onOpenChange,
  restaurant,
  zones,
  availability,
  onCheckout,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  restaurant: Restaurant;
  zones: DeliveryZone[];
  availability: OrderAvailability;
  onCheckout: () => void;
}) {
  const desktop = useIsDesktop();
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={desktop ? "right" : "bottom"}
        showCloseButton={false}
        className={cn("gap-0 p-0", desktop ? "w-full sm:max-w-md" : "max-h-[90dvh] rounded-t-[calc(var(--radius)*1.5)] border-0")}
      >
        <SheetHeader className="flex-row items-start justify-between gap-3 border-b px-5 pt-5 pb-4">
          <div>
            <SheetTitle className="text-lg font-bold">Sua sacola</SheetTitle>
            <SheetDescription>{restaurant.nome}</SheetDescription>
          </div>
          <SheetClose
            aria-label="Fechar sacola"
            className="-mt-1 -mr-1 grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X className="size-5" />
          </SheetClose>
        </SheetHeader>
        <CartPanel restaurant={restaurant} zones={zones} availability={availability} onCheckout={onCheckout} variant="sheet" />
      </SheetContent>
    </Sheet>
  );
}

/** barra flutuante (mobile): "2 itens · Ver sacola · R$ 69,80" */
export function CartBar({ restaurantId, onOpen }: { restaurantId: string; onOpen: () => void }) {
  const { quantidade, totalSemEntrega } = useCartSummary(restaurantId);
  const bump = useCartBump();
  const estilo = useTemaUI().botao;
  if (!quantidade) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))] lg:hidden">
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          "pointer-events-auto flex h-14 w-full animate-in items-center gap-3 px-4 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.45)] fade-in-0 slide-in-from-bottom-4 outline-none focus-visible:ring-4 focus-visible:ring-ring/50 active:scale-[0.99]",
          ctaClass(estilo),
        )}
      >
        <span key={bump} className={cn("relative grid size-9 place-items-center rounded-full", estilo === "contorno" ? "bg-[var(--brand-soft)]" : "bg-black/15", bump > 0 && "animate-bump")}>
          <ShoppingBag className="size-4.5" aria-hidden />
          <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-background px-1 text-[11px] font-bold text-foreground tabular">{quantidade}</span>
        </span>
        <span className="flex-1 text-left text-sm font-medium">
          {quantidade} {quantidade === 1 ? "item" : "itens"} · <span className="font-semibold">Ver sacola</span>
        </span>
        <span className="font-bold tabular">{moeda(totalSemEntrega)}</span>
      </button>
    </div>
  );
}

/** botão de sacola do header (desktop/tablet) */
export function CartButton({ restaurantId, onOpen, className }: { restaurantId: string; onOpen: () => void; className?: string }) {
  const { quantidade, totalSemEntrega } = useCartSummary(restaurantId);
  const bump = useCartBump();
  const estilo = useTemaUI().botao;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir sacola, ${quantidade} ${quantidade === 1 ? "item" : "itens"}`}
      className={cn(
        "inline-flex h-10 items-center gap-2 pr-4 pl-3 text-sm font-semibold shadow-sm transition-all outline-none hover:brightness-105 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
        ctaClass(estilo),
        className,
      )}
    >
      <span key={bump} className={cn("relative", bump > 0 && "animate-bump")}>
        <ShoppingBag className="size-4.5" aria-hidden />
        {quantidade > 0 && (
          <span className="absolute -top-2 -right-2.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-background px-1 text-[10px] font-bold text-foreground tabular">{quantidade}</span>
        )}
      </span>
      <span className="ml-1 tabular">{quantidade ? moeda(totalSemEntrega) : "Sacola"}</span>
    </button>
  );
}
