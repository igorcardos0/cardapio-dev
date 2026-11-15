"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CircleAlert, Minus, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { moeda } from "@/lib/format";
import { useCart } from "@/lib/store/cart";
import { track } from "@/lib/tracking/client";
import type { AddonGroup, OrderItemAddon, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useIsDesktop } from "./hooks";
import { precoFinal } from "./lib";
import { Media } from "./media";
import { Price, ProductSelos } from "./product-bits";
import { ctaClass, HEADING, useTemaUI } from "./tema-ui";

interface Props {
  product: Product | undefined;
  restaurantId: string;
  preview: boolean;
  onClose: () => void;
}

export function ProductDialog({ product, restaurantId, preview, onClose }: Props) {
  const desktop = useIsDesktop();
  const open = !!product;

  // ver_produto ao abrir (inclui ?produto=ID)
  const pid = product?.id;
  const pnome = product?.nome;
  useEffect(() => {
    if (!pid || preview) return;
    void track(restaurantId, "ver_produto", { productId: pid, produto: pnome });
  }, [pid, pnome, preview, restaurantId]);

  const body = product && (
    <>
      <ProductForm key={product.id} product={product} restaurantId={restaurantId} preview={preview} onDone={onClose} desktop={desktop} />
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar"
        className="absolute top-3 right-3 z-20 grid size-9 place-items-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-border backdrop-blur transition-transform outline-none hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <X className="size-4.5" />
      </button>
    </>
  );

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-h-[88vh] gap-0 overflow-hidden p-0 sm:max-w-3xl" showCloseButton={false}>
          {body}
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="max-h-[94dvh] gap-0 overflow-hidden rounded-t-[calc(var(--radius)*1.5)] border-0 p-0" showCloseButton={false}>
        {body}
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------

function groupRule(g: AddonGroup) {
  const min = g.obrigatorio ? Math.max(1, g.min) : g.min;
  if (g.max === 1) return min >= 1 ? "Escolha 1 opção" : "Escolha até 1 opção";
  if (min > 0 && min === g.max) return `Escolha ${min} opções`;
  if (min > 0) return `Escolha de ${min} a ${g.max} opções`;
  return `Escolha até ${g.max} opções`;
}

const minOf = (g: AddonGroup) => (g.obrigatorio ? Math.max(1, g.min) : g.min);

function ProductForm({ product, restaurantId, preview, onDone, desktop }: { product: Product; restaurantId: string; preview: boolean; onDone: () => void; desktop: boolean }) {
  const tema = useTemaUI();
  const [sel, setSel] = useState<Record<string, string[]>>({});
  const [obs, setObs] = useState("");
  const [qtd, setQtd] = useState(1);
  const [tried, setTried] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const add = useCart((s) => s.add);

  const adicionais: OrderItemAddon[] = useMemo(
    () =>
      product.grupos.flatMap((g) =>
        (sel[g.id] ?? []).map((oid) => {
          const o = g.opcoes.find((x) => x.id === oid);
          return { grupo: g.nome, nome: o?.nome ?? "", preco: o?.preco ?? 0 };
        }),
      ),
    [product.grupos, sel],
  );
  const base = precoFinal(product);
  const unit = base + adicionais.reduce((s, a) => s + a.preco, 0);
  const total = unit * qtd;
  const invalid = product.grupos.filter((g) => (sel[g.id]?.length ?? 0) < minOf(g));

  const toggle = (g: AddonGroup, oid: string, checked: boolean) =>
    setSel((s) => {
      const cur = s[g.id] ?? [];
      if (g.max === 1) return { ...s, [g.id]: checked ? [oid] : [] };
      if (checked) return cur.length >= g.max ? s : { ...s, [g.id]: [...cur, oid] };
      return { ...s, [g.id]: cur.filter((x) => x !== oid) };
    });

  const submit = () => {
    if (!product.disponivel) return;
    if (invalid.length) {
      setTried(true);
      const el = scrollRef.current?.querySelector<HTMLElement>(`[data-group="${invalid[0].id}"]`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    add(restaurantId, {
      productId: product.id,
      nome: product.nome,
      imagemUrl: product.imagemUrl,
      precoBase: base,
      adicionais,
      observacao: obs.trim() || undefined,
      quantidade: qtd,
    });
    if (!preview) void track(restaurantId, "add_sacola", { productId: product.id, produto: product.nome, valor: total });
    toast.success(`${qtd}× ${product.nome} na sacola`);
    onDone();
  };

  const Title = desktop ? DialogTitle : SheetTitle;
  const estiloBotao = tema.botao;
  const Desc = desktop ? DialogDescription : SheetDescription;

  return (
    <div className={cn("flex min-h-0 flex-col", desktop && "grid max-h-[88vh] grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]")}>
      <div className={cn("relative shrink-0 bg-muted", desktop ? "min-h-[420px]" : "hidden")}>
        <Media src={product.imagemUrl} alt={product.nome} sizes="(min-width:1024px) 400px, 100vw" priority />
      </div>

      <div className="flex min-h-0 flex-col">
        <div ref={scrollRef} className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", desktop ? "max-h-[calc(88vh-80px)]" : "max-h-[calc(94dvh-84px)]")}>
          {!desktop && (
            <div className="relative h-56 w-full bg-muted">
              <Media src={product.imagemUrl} alt={product.nome} sizes="100vw" priority />
              <div className="absolute inset-x-0 top-2 flex justify-center" aria-hidden>
                <span className="h-1.5 w-10 rounded-full bg-white/80 shadow" />
              </div>
            </div>
          )}
          <div className="p-5 pb-4">
            <ProductSelos product={product} className="mb-2" />
            <Title className={cn("pr-8 text-xl leading-tight font-bold", HEADING)}>{product.nome}</Title>
            <Desc className="mt-2 leading-relaxed">{product.descricao}</Desc>
            <Price product={product} size="lg" className="mt-3" />
          </div>

          {product.grupos.map((g) => {
            const count = sel[g.id]?.length ?? 0;
            const min = minOf(g);
            const missing = tried && count < min;
            const radio = g.max === 1 && min >= 1;
            return (
              <fieldset key={g.id} data-group={g.id} className="border-t">
                <legend className="sr-only">{g.nome}</legend>
                <div className={cn("sticky top-0 z-10 flex items-center justify-between gap-3 bg-muted/95 px-5 py-3 backdrop-blur transition-colors", missing && "bg-destructive/10")}>
                  <div>
                    <p className="font-semibold">{g.nome}</p>
                    <p className={cn("text-xs text-muted-foreground", missing && "font-medium text-destructive")}>
                      {missing ? (
                        <span className="inline-flex items-center gap-1">
                          <CircleAlert className="size-3.5" aria-hidden /> {groupRule(g)} para continuar
                        </span>
                      ) : (
                        groupRule(g)
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {g.max > 1 && (
                      <span className="text-xs text-muted-foreground tabular">
                        {count}/{g.max}
                      </span>
                    )}
                    {min > 0 && (
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                          count >= min ? "bg-[var(--brand-soft)] text-foreground" : "bg-foreground text-background",
                        )}
                      >
                        {count >= min ? "Ok" : "Obrigatório"}
                      </span>
                    )}
                  </div>
                </div>

                {radio ? (
                  <RadioGroup value={sel[g.id]?.[0] ?? null} onValueChange={(v) => typeof v === "string" && toggle(g, v, true)} className="gap-0 divide-y">
                    {g.opcoes.map((o) => (
                      <label key={o.id} className="flex cursor-pointer items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50">
                        <span className="flex-1 text-sm">
                          {o.nome}
                          {o.preco > 0 && <span className="ml-1 text-muted-foreground tabular">+ {moeda(o.preco)}</span>}
                        </span>
                        <RadioGroupItem value={o.id} aria-label={o.nome} className="size-5" />
                      </label>
                    ))}
                  </RadioGroup>
                ) : (
                  <div className="divide-y">
                    {g.opcoes.map((o) => {
                      const checked = sel[g.id]?.includes(o.id) ?? false;
                      const full = !checked && g.max > 1 && count >= g.max;
                      return (
                        <label key={o.id} className={cn("flex cursor-pointer items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50", full && "cursor-not-allowed opacity-50")}>
                          <span className="flex-1 text-sm">
                            {o.nome}
                            {o.preco > 0 && <span className="ml-1 text-muted-foreground tabular">+ {moeda(o.preco)}</span>}
                          </span>
                          <Checkbox checked={checked} disabled={full} onCheckedChange={(c) => toggle(g, o.id, c === true)} aria-label={o.nome} className="size-5" />
                        </label>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            );
          })}

          <div className="border-t px-5 py-4">
            <label htmlFor="obs-produto" className="text-sm font-semibold">
              Alguma observação?
            </label>
            <Textarea
              id="obs-produto"
              value={obs}
              onChange={(e) => setObs(e.target.value.slice(0, 140))}
              placeholder="Ex.: sem cebola, maionese à parte…"
              className="mt-2 min-h-16 resize-none bg-card"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground tabular">{obs.length}/140</p>
          </div>
        </div>

        <div className="flex items-center gap-3 border-t bg-card p-4">
          <div className="flex items-center rounded-full border bg-background p-1">
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setQtd((q) => Math.max(1, q - 1))} disabled={qtd <= 1} aria-label="Diminuir quantidade">
              <Minus />
            </Button>
            <span className="w-8 text-center font-semibold tabular" aria-live="polite">
              {qtd}
            </span>
            <Button variant="ghost" size="icon" className="rounded-full" onClick={() => setQtd((q) => Math.min(50, q + 1))} aria-label="Aumentar quantidade">
              <Plus />
            </Button>
          </div>
          <Button
            className={cn("h-11 flex-1 px-5 text-[15px] font-semibold tabular", ctaClass(estiloBotao), invalid.length > 0 && "opacity-80")}
            onClick={submit}
            disabled={!product.disponivel}
          >
            {product.disponivel ? `Adicionar · ${moeda(total)}` : "Esgotado"}
          </Button>
        </div>
      </div>
    </div>
  );
}
