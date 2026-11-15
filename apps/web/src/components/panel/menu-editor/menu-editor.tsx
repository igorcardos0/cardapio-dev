"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { BookOpen, Copy, EllipsisVertical, ExternalLink, EyeOff, GripVertical, Pencil, Plus, Search, Star, Trash2, UtensilsCrossed, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState, PageHeader } from "@/components/shared/kit";
import { CategoryIcon } from "@/components/shared/category-icon";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import {
  deleteCategory,
  deleteProduct,
  duplicateProduct,
  listCategories,
  listProducts,
  reorderCategories,
  reorderProducts,
  saveCategory,
  setProductAvailability,
} from "@/lib/services/products";
import { useQuery } from "@/lib/services/use-query";
import { moeda } from "@/lib/format";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CategoryDialog } from "./category-dialog";
import { ProductDialog } from "./product-dialog";
import { SELO_LABEL } from "./selos";

type Confirm = { kind: "category"; item: Category; count: number } | { kind: "product"; item: Product };

/** aplica uma ordem local otimista (ids) sobre a lista vinda do service */
function applyOrder<T extends { id: string }>(items: T[], order?: string[]) {
  if (!order) return items;
  const idx = new Map(order.map((id, i) => [id, i]));
  return [...items].sort((a, b) => (idx.get(a.id) ?? 1e6) - (idx.get(b.id) ?? 1e6));
}

function useDndSensors() {
  return useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
}

export function MenuEditor() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const { data, loading } = useQuery(
    async () => {
      const [categories, products] = await Promise.all([listCategories(restaurantId!), listProducts(restaurantId!)]);
      return { categories, products };
    },
    [restaurantId],
    { enabled: !!restaurantId },
  );

  const [catOrder, setCatOrder] = useState<string[]>();
  const [prodOrder, setProdOrder] = useState<Record<string, string[]>>({});
  const [filterCat, setFilterCat] = useState<string | "all">("all");
  const [search, setSearch] = useState("");
  const [catDialog, setCatDialog] = useState<{ open: boolean; category?: Category }>({ open: false });
  const [prodDialog, setProdDialog] = useState<{ open: boolean; product?: Product; categoryId?: string }>({ open: false });
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const sensors = useDndSensors();

  const categories = useMemo(() => applyOrder(data?.categories ?? [], catOrder), [data, catOrder]);
  const byCat = useMemo(() => {
    const m = new Map<string, Product[]>();
    for (const c of categories) m.set(c.id, applyOrder((data?.products ?? []).filter((p) => p.categoryId === c.id), prodOrder[c.id]));
    return m;
  }, [categories, data, prodOrder]);

  const q = search.trim().toLowerCase();
  const visibleCats = categories.filter((c) => filterCat === "all" || c.id === filterCat);
  const resetLocalOrder = () => setProdOrder({});

  const onCatDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id || !restaurantId) return;
    const ids = categories.map((c) => c.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    setCatOrder(next);
    void reorderCategories(restaurantId, next).then(() => toast.success("Ordem das categorias salva"));
  };

  const onProdDragEnd = (categoryId: string) => (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = (byCat.get(categoryId) ?? []).map((p) => p.id);
    const next = arrayMove(ids, ids.indexOf(String(e.active.id)), ids.indexOf(String(e.over.id)));
    setProdOrder((m) => ({ ...m, [categoryId]: next }));
    void reorderProducts(categoryId, next).then(() => toast.success("Ordem dos produtos salva"));
  };

  const toggleAvailability = async (p: Product, disponivel: boolean) => {
    await setProductAvailability(p.id, disponivel);
    toast.success(disponivel ? `${p.nome} voltou ao cardápio` : `${p.nome} marcado como esgotado`);
  };

  const duplicate = async (p: Product) => {
    resetLocalOrder();
    const copy = await duplicateProduct(p.id);
    toast.success("Produto duplicado", {
      description: copy.nome,
      action: { label: "Editar", onClick: () => setProdDialog({ open: true, product: copy }) },
    });
  };

  const confirmDelete = async () => {
    if (!confirm) return;
    if (confirm.kind === "category") {
      await deleteCategory(confirm.item.id);
      if (filterCat === confirm.item.id) setFilterCat("all");
      toast.success("Categoria excluída");
    } else {
      await deleteProduct(confirm.item.id);
      toast.success("Produto excluído");
    }
    setConfirm(null);
  };

  const totalProdutos = data?.products.length ?? 0;
  const esgotados = data?.products.filter((p) => !p.disponivel).length ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cardápio"
        description={loading ? "Carregando…" : `${categories.length} categorias · ${totalProdutos} produtos${esgotados ? ` · ${esgotados} esgotados` : ""}`}
        actions={
          <>
            {restaurant && (
              <Button variant="outline" nativeButton={false} render={<a href={`/${restaurant.slug}`} target="_blank" rel="noreferrer" />}>
                <ExternalLink /> Ver cardápio
              </Button>
            )}
            <Button variant="outline" onClick={() => setCatDialog({ open: true })}>
              <Plus /> Categoria
            </Button>
            <Button disabled={!categories.length} onClick={() => setProdDialog({ open: true, categoryId: filterCat === "all" ? undefined : filterCat })}>
              <Plus /> Produto
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* categorias */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="text-[15px] font-semibold">Categorias</h2>
              <span className="text-xs text-muted-foreground">arraste para ordenar</span>
            </div>
            {loading ? (
              <div className="space-y-2 p-3">
                {Array.from({ length: 5 }, (_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <div className="p-2">
                <button
                  type="button"
                  onClick={() => setFilterCat("all")}
                  aria-pressed={filterCat === "all"}
                  className={cn("flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring", filterCat === "all" ? "bg-brand-soft text-brand" : "hover:bg-muted")}
                >
                  <BookOpen className="size-4" aria-hidden />
                  <span className="flex-1">Todas</span>
                  <span className="text-xs tabular opacity-70">{totalProdutos}</span>
                </button>
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onCatDragEnd}>
                  <SortableContext items={categories.map((c) => c.id)} strategy={verticalListSortingStrategy}>
                    <ul className="mt-1 space-y-0.5">
                      {categories.map((c) => (
                        <SortableCategory
                          key={c.id}
                          category={c}
                          count={byCat.get(c.id)?.length ?? 0}
                          active={filterCat === c.id}
                          onSelect={() => setFilterCat(c.id)}
                          onEdit={() => setCatDialog({ open: true, category: c })}
                          onDelete={() => setConfirm({ kind: "category", item: c, count: byCat.get(c.id)?.length ?? 0 })}
                          onToggle={async (ativa) => {
                            await saveCategory({ ...c, ativa });
                            toast.success(ativa ? `${c.nome} visível no cardápio` : `${c.nome} oculta do cardápio`);
                          }}
                        />
                      ))}
                    </ul>
                  </SortableContext>
                </DndContext>
                <Button variant="ghost" size="sm" className="mt-1 w-full justify-start text-muted-foreground" onClick={() => setCatDialog({ open: true })}>
                  <Plus /> Nova categoria
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* produtos */}
        <div className="min-w-0 space-y-5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar produto" aria-label="Buscar produto" className="h-10 bg-card pr-9 pl-9" />
            {search && (
              <button type="button" aria-label="Limpar busca" onClick={() => setSearch("")} className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted">
                <X className="size-3.5" />
              </button>
            )}
          </div>

          {loading ? (
            <Skeleton className="h-96 w-full rounded-2xl" />
          ) : !categories.length ? (
            <div className="rounded-2xl border bg-card">
              <EmptyState icon={BookOpen} title="Seu cardápio está vazio" description="Crie a primeira categoria para começar a cadastrar produtos." action={<Button onClick={() => setCatDialog({ open: true })}>Criar categoria</Button>} />
            </div>
          ) : (
            visibleCats.map((c) => {
              const all = byCat.get(c.id) ?? [];
              const items = q ? all.filter((p) => p.nome.toLowerCase().includes(q) || p.descricao.toLowerCase().includes(q)) : all;
              if (q && !items.length) return null;
              return (
                <section key={c.id} className="rounded-2xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]" aria-label={c.nome}>
                  <header className="flex items-center justify-between gap-2 border-b px-4 py-3 sm:px-5">
                    <h2 className="flex min-w-0 items-center gap-2 text-[15px] font-semibold">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-brand-soft text-brand">
                        <CategoryIcon name={c.icone} className="size-4" />
                      </span>
                      <span className="truncate">{c.nome}</span>
                      {!c.ativa && <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Oculta</span>}
                    </h2>
                    <Button variant="ghost" size="sm" onClick={() => setProdDialog({ open: true, categoryId: c.id })}>
                      <Plus /> Produto
                    </Button>
                  </header>
                  {items.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-muted-foreground">Nenhum produto nesta categoria.</p>
                  ) : (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onProdDragEnd(c.id)}>
                      <SortableContext items={items.map((p) => p.id)} strategy={verticalListSortingStrategy} disabled={!!q}>
                        <ul className="divide-y">
                          {items.map((p) => (
                            <SortableProduct
                              key={p.id}
                              product={p}
                              dragDisabled={!!q}
                              onEdit={() => setProdDialog({ open: true, product: p })}
                              onDuplicate={() => void duplicate(p)}
                              onDelete={() => setConfirm({ kind: "product", item: p })}
                              onAvailability={(v) => void toggleAvailability(p, v)}
                            />
                          ))}
                        </ul>
                      </SortableContext>
                    </DndContext>
                  )}
                </section>
              );
            })
          )}
          {q && !loading && visibleCats.every((c) => !(byCat.get(c.id) ?? []).some((p) => p.nome.toLowerCase().includes(q) || p.descricao.toLowerCase().includes(q))) && (
            <div className="rounded-2xl border bg-card">
              <EmptyState icon={Search} title="Nenhum produto encontrado" description={`Nada corresponde a “${search}”.`} />
            </div>
          )}
        </div>
      </div>

      {restaurantId && (
        <>
          <CategoryDialog open={catDialog.open} onOpenChange={(open) => setCatDialog((s) => ({ ...s, open }))} restaurantId={restaurantId} category={catDialog.category} />
          <ProductDialog
            open={prodDialog.open}
            onOpenChange={(open) => {
              setProdDialog((s) => ({ ...s, open }));
              if (!open) resetLocalOrder();
            }}
            restaurantId={restaurantId}
            categories={categories}
            product={prodDialog.product}
            defaultCategoryId={prodDialog.categoryId}
          />
        </>
      )}

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm?.kind === "category" ? `Excluir a categoria “${confirm.item.nome}”?` : `Excluir “${confirm?.item.nome}”?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "category"
                ? confirm.count
                  ? `Os ${confirm.count} produtos desta categoria também serão excluídos. Essa ação não pode ser desfeita.`
                  : "A categoria está vazia. Essa ação não pode ser desfeita."
                : "O produto sai do cardápio. Se for temporário, prefira marcar como esgotado."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={() => void confirmDelete()}>
              <Trash2 /> Excluir
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SortableCategory({
  category: c,
  count,
  active,
  onSelect,
  onEdit,
  onDelete,
  onToggle,
}: {
  category: Category;
  count: number;
  active: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: (ativa: boolean) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: c.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("group flex items-center gap-1 rounded-lg", active && "bg-brand-soft", isDragging && "relative z-10 bg-card shadow-lg ring-1 ring-border")}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Reordenar ${c.nome}`}
        className="flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
      >
        <GripVertical className="size-4" />
      </button>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-md py-2 pr-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring", active ? "font-semibold text-brand" : "font-medium", !c.ativa && "opacity-55")}
      >
        <CategoryIcon name={c.icone} className="size-4 shrink-0" />
        <span className="truncate">{c.nome}</span>
        <span className="ml-auto text-xs tabular opacity-70">{count}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Ações de ${c.nome}`} className="opacity-70 group-hover:opacity-100" />}>
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil /> Editar
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onToggle(!c.ativa)}>
            <EyeOff /> {c.ativa ? "Ocultar do cardápio" : "Mostrar no cardápio"}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 /> Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

function SortableProduct({
  product: p,
  dragDisabled,
  onEdit,
  onDuplicate,
  onDelete,
  onAvailability,
}: {
  product: Product;
  dragDisabled: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAvailability: (v: boolean) => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: p.id, disabled: dragDisabled });
  const promo = p.precoPromocional && p.precoPromocional < p.preco;
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("flex items-center gap-2 bg-card px-2 py-3 sm:gap-3 sm:px-3", isDragging && "relative z-10 rounded-xl shadow-lg ring-1 ring-border")}>
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        disabled={dragDisabled}
        aria-label={`Reordenar ${p.nome}`}
        className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:cursor-default disabled:opacity-30"
      >
        <GripVertical className="size-4" />
      </button>
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {p.imagemUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imagemUrl} alt="" className={cn("size-14 shrink-0 rounded-xl object-cover", !p.disponivel && "grayscale")} loading="lazy" />
        ) : (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-muted">
            <UtensilsCrossed className="size-5 text-muted-foreground" aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            {p.destaque && <Star className="size-3.5 shrink-0 fill-amber-400 text-amber-400" aria-label="Destaque" />}
            <span className={cn("truncate text-sm font-medium", !p.disponivel && "text-muted-foreground line-through")}>{p.nome}</span>
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{p.descricao || "Sem descrição"}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            {promo ? (
              <>
                <span className="text-sm font-semibold text-brand tabular">{moeda(p.precoPromocional!)}</span>
                <span className="text-xs text-muted-foreground line-through tabular">{moeda(p.preco)}</span>
              </>
            ) : (
              <span className="text-sm font-semibold tabular">{moeda(p.preco)}</span>
            )}
            {p.selos.map((s) => (
              <span key={s} className="hidden rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground sm:inline">
                {SELO_LABEL[s]}
              </span>
            ))}
            {p.grupos.length > 0 && <span className="hidden text-[11px] text-muted-foreground md:inline">· {p.grupos.length} grupos de adicionais</span>}
          </span>
        </span>
      </button>
      <label className="flex shrink-0 flex-col items-center gap-1 text-[11px] font-medium text-muted-foreground sm:flex-row sm:gap-2">
        <span className={cn("order-2 sm:order-1", !p.disponivel && "text-rose-600")}>{p.disponivel ? "Disponível" : "Esgotado"}</span>
        <Switch className="order-1 sm:order-2" checked={p.disponivel} onCheckedChange={onAvailability} aria-label={p.disponivel ? `Marcar ${p.nome} como esgotado` : `Marcar ${p.nome} como disponível`} />
      </label>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Ações de ${p.nome}`} />}>
          <EllipsisVertical />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil /> Editar
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onDuplicate}>
            <Copy /> Duplicar
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 /> Excluir
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
