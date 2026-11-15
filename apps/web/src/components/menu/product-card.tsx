"use client";

import { Plus } from "lucide-react";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Media } from "./media";
import { Highlight, Price, ProductSelos } from "./product-bits";
import { cardSurface, chipClass, HEADING, useTemaUI } from "./tema-ui";

interface CardProps {
  product: Product;
  onOpen: (p: Product) => void;
  term?: string;
}

const cardBase =
  "group relative w-full overflow-hidden rounded-[var(--radius)] text-left text-card-foreground transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed";

function useCardBase() {
  const t = useTemaUI();
  return cn(cardBase, cardSurface(t.estiloCard));
}

/** tamanho da foto no card em lista */
const LIST_FOTO = { pequena: "size-20 sm:size-24", media: "size-28 sm:size-32", grande: "size-32 sm:size-40" } as const;
/** proporção da foto no card em grade */
const GRID_FOTO = { pequena: "aspect-[16/9]", media: "aspect-[4/3]", grande: "aspect-square" } as const;

function SoldOut() {
  return <span className="inline-flex h-5 items-center rounded-full bg-muted px-2 text-[11px] font-semibold text-muted-foreground ring-1 ring-border">Esgotado</span>;
}

function AddChip({ disabled }: { disabled?: boolean }) {
  const t = useTemaUI();
  if (disabled) return null;
  return (
    <span aria-hidden className={cn("grid size-9 place-items-center shadow-md ring-4 ring-card transition-transform duration-200 group-hover:scale-110 group-active:scale-95", chipClass(t.botao))}>
      <Plus className="size-4.5" strokeWidth={2.6} />
    </span>
  );
}

/** card horizontal: texto de um lado, foto quadrada do outro com "+" */
export function ProductListCard({ product, onOpen, term = "" }: CardProps) {
  const off = !product.disponivel;
  const t = useTemaUI();
  const base = useCardBase();
  const esquerda = t.posicaoFoto === "esquerda";
  return (
    <button type="button" className={cn(base, "flex items-stretch gap-3 p-3 sm:p-4", esquerda && "flex-row-reverse", off && "opacity-60 grayscale")} onClick={() => onOpen(product)} disabled={off}>
      <div className="flex min-w-0 flex-1 flex-col">
        <ProductSelos product={product} className="mb-1.5" />
        <h3 className={cn("line-clamp-2 text-[15px] leading-snug font-semibold", HEADING)}>
          <Highlight text={product.nome} term={term} />
        </h3>
        {t.mostrarDescricao && (
          <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">
            <Highlight text={product.descricao} term={term} />
          </p>
        )}
        <div className="mt-auto flex items-center gap-2 pt-3">{off ? <SoldOut /> : <Price product={product} />}</div>
      </div>
      <div className={cn("relative shrink-0", LIST_FOTO[t.tamanhoFoto])}>
        <div className="relative size-full overflow-hidden rounded-[calc(var(--radius)*0.75)] bg-muted">
          <Media src={product.imagemUrl} alt={product.nome} sizes={t.tamanhoFoto === "grande" ? "160px" : "128px"} className="transition-transform duration-500 group-hover:scale-105" />
        </div>
        <div className={cn("absolute -bottom-1", esquerda ? "-left-1" : "-right-1")}>
          <AddChip disabled={off} />
        </div>
      </div>
    </button>
  );
}

/** card vertical (layout "grade") */
export function ProductGridCard({ product, onOpen, term = "" }: CardProps) {
  const off = !product.disponivel;
  const t = useTemaUI();
  const base = useCardBase();
  return (
    <button type="button" className={cn(base, "flex flex-col", off && "opacity-60 grayscale")} onClick={() => onOpen(product)} disabled={off}>
      <div className={cn("relative w-full overflow-hidden bg-muted", GRID_FOTO[t.tamanhoFoto])}>
        <Media src={product.imagemUrl} alt={product.nome} sizes="(min-width:1024px) 260px, 50vw" className="transition-transform duration-500 group-hover:scale-105" />
        <ProductSelos product={product} max={2} className="absolute top-2 left-2" />
        <div className="absolute right-2 bottom-2">
          <AddChip disabled={off} />
        </div>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <h3 className={cn("line-clamp-2 text-sm leading-snug font-semibold", HEADING)}>
          <Highlight text={product.nome} term={term} />
        </h3>
        {t.mostrarDescricao && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            <Highlight text={product.descricao} term={term} />
          </p>
        )}
        <div className="mt-auto pt-2.5">{off ? <SoldOut /> : <Price product={product} size="sm" />}</div>
      </div>
    </button>
  );
}

/** card grande do carrossel de destaques */
export function FeaturedCard({ product, onOpen }: CardProps) {
  const off = !product.disponivel;
  const t = useTemaUI();
  const base = useCardBase();
  return (
    <button type="button" className={cn(base, "flex w-[78vw] max-w-[300px] shrink-0 snap-start flex-col sm:w-[280px]", off && "opacity-60 grayscale")} onClick={() => onOpen(product)} disabled={off}>
      <div className="relative h-40 w-full overflow-hidden bg-muted">
        <Media src={product.imagemUrl} alt={product.nome} sizes="300px" className="transition-transform duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" aria-hidden />
        <ProductSelos product={product} max={2} className="absolute top-2.5 left-2.5" />
        <div className="absolute right-2.5 bottom-2.5">
          <AddChip disabled={off} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <h3 className={cn("line-clamp-1 font-semibold", HEADING)}>{product.nome}</h3>
        {t.mostrarDescricao && <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{product.descricao}</p>}
        <div className="mt-auto pt-1.5">{off ? <SoldOut /> : <Price product={product} />}</div>
      </div>
    </button>
  );
}
