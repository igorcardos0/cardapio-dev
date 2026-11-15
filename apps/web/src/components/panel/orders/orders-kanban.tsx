"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { GripVertical } from "lucide-react";
import { PaymentStatusBadge } from "@/components/shared/status-badge";
import { STATUS_LABEL, updateOrderStatus } from "@/lib/services/orders";
import { moeda, relativo } from "@/lib/format";
import type { Order, StatusPagamento, StatusPedido } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChannelBadge } from "./channel-badge";
import { isFresh } from "./order-utils";
import { TIPO_ICON } from "./order-list";

type ColumnId = "novo" | "em_preparo" | "pronto" | "em_entrega" | "concluido";

const COLUMNS: { id: ColumnId; label: string; statuses: StatusPedido[]; dot: string }[] = [
  { id: "novo", label: "Novo", statuses: ["aguardando_pagamento", "novo"], dot: "bg-orange-500" },
  { id: "em_preparo", label: "Em preparo", statuses: ["em_preparo"], dot: "bg-sky-500" },
  { id: "pronto", label: "Pronto", statuses: ["pronto"], dot: "bg-violet-500" },
  { id: "em_entrega", label: "Em entrega", statuses: ["em_entrega"], dot: "bg-indigo-500" },
  { id: "concluido", label: "Concluído", statuses: ["concluido"], dot: "bg-emerald-500" },
];

const DONE_LIMIT = 15;


export function OrdersKanban({ orders, payStatus, now, onOpen }: { orders: Order[]; payStatus: Record<string, StatusPagamento>; now: number; onOpen: (id: string) => void }) {
  // atualização otimista enquanto o service responde
  const [optimistic, setOptimistic] = useState<Record<string, StatusPedido>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  // evita que o "click" do fim do arraste abra o detalhe
  const suppressClick = useRef(false);
  const openIfClick = (id: string) => {
    if (!suppressClick.current) onOpen(id);
  };
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  const effective = orders.filter((o) => o.status !== "cancelado").map((o) => (optimistic[o.id] ? { ...o, status: optimistic[o.id]! } : o));
  const active = activeId ? effective.find((o) => o.id === activeId) : undefined;

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    suppressClick.current = true;
    setTimeout(() => (suppressClick.current = false), 250);
    const order = effective.find((o) => o.id === e.active.id);
    const col = COLUMNS.find((c) => c.id === e.over?.id);
    if (!order || !col || col.statuses.includes(order.status)) return;
    const target: StatusPedido = col.id;
    if (target === "em_entrega" && order.tipo !== "entrega") {
      toast.error(`O pedido #${order.numero} é para ${order.tipo === "mesa" ? "mesa" : "retirada"}`, { description: "Mova direto para Concluído quando o cliente receber." });
      return;
    }
    setOptimistic((m) => ({ ...m, [order.id]: target }));
    try {
      await updateOrderStatus(order.id, target);
      toast.success(`Pedido #${order.numero} → ${STATUS_LABEL[target]}`);
    } catch {
      toast.error("Não foi possível mover o pedido");
    } finally {
      setOptimistic((m) => {
        const { [order.id]: _omit, ...rest } = m;
        void _omit;
        return rest;
      });
    }
  };

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={(e) => void onDragEnd(e)} onDragCancel={() => setActiveId(null)}>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-5 xl:overflow-visible">
        {COLUMNS.map((c) => {
          const all = effective.filter((o) => c.statuses.includes(o.status));
          const items = c.id === "concluido" ? all.slice(0, DONE_LIMIT) : [...all].reverse();
          return (
            <KanbanColumn key={c.id} column={c} count={all.length} hidden={all.length - items.length}>
              {items.map((o) => (
                <KanbanCard key={o.id} order={o} pay={payStatus[o.id]} fresh={isFresh(o, now)} onOpen={openIfClick} />
              ))}
            </KanbanColumn>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>{active ? <CardBody order={active} pay={payStatus[active.id]} dragging /> : null}</DragOverlay>
    </DndContext>
  );
}

function KanbanColumn({ column, count, hidden, children }: { column: (typeof COLUMNS)[number]; count: number; hidden: number; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <section
      ref={setNodeRef}
      aria-label={`Coluna ${column.label}`}
      className={cn("flex w-[78vw] max-w-80 shrink-0 snap-start flex-col rounded-2xl border bg-muted/50 transition-colors sm:w-72 xl:w-auto xl:max-w-none", isOver && "border-primary bg-brand-soft")}
    >
      <header className="flex items-center justify-between px-3 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <span className={cn("size-2 rounded-full", column.dot)} aria-hidden />
          {column.label}
        </h3>
        <span className="rounded-full bg-background px-2 text-xs font-semibold text-muted-foreground tabular">{count}</span>
      </header>
      <div className="flex min-h-40 flex-1 flex-col gap-2 px-2 pb-2">
        {children}
        {count === 0 && <p className="rounded-xl border border-dashed px-3 py-6 text-center text-xs text-muted-foreground">Arraste pedidos para cá</p>}
        {hidden > 0 && <p className="px-2 py-1 text-center text-xs text-muted-foreground">+{hidden} pedidos mais antigos</p>}
      </div>
    </section>
  );
}

function KanbanCard({ order, pay, fresh, onOpen }: { order: Order; pay?: StatusPagamento; fresh: boolean; onOpen: (id: string) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: order.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(order.id)}
      onKeyDown={(e) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter" && !e.defaultPrevented) onOpen(order.id);
      }}
      aria-label={`Pedido #${order.numero} de ${order.cliente.nome}. Espaço para arrastar, Enter para abrir.`}
      className={cn("rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50", isDragging && "opacity-40", fresh && "animate-flash")}
    >
      <CardBody order={order} pay={pay} />
    </div>
  );
}

function CardBody({ order: o, pay, dragging }: { order: Order; pay?: StatusPagamento; dragging?: boolean }) {
  const Icon = TIPO_ICON[o.tipo];
  const online = o.metodoPagamento === "pix_online" || o.metodoPagamento === "cartao_online";
  const qtd = o.itens.reduce((s, it) => s + it.quantidade, 0);
  return (
    <div className={cn("cursor-grab touch-manipulation rounded-xl border bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,0.05)] select-none active:cursor-grabbing", dragging && "rotate-2 shadow-xl")}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-sm font-bold tabular">
          <GripVertical className="size-3.5 text-muted-foreground" aria-hidden />#{o.numero}
        </span>
        <span className="text-sm font-semibold tabular">{moeda(o.total)}</span>
      </div>
      <p className="mt-1 truncate text-sm">{o.cliente.nome}</p>
      <p className="truncate text-xs text-muted-foreground">
        {qtd} {qtd > 1 ? "itens" : "item"} · {o.itens.map((i) => i.nome).join(", ")}
      </p>
      <div className="mt-2 flex items-center gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          <Icon className="size-3" aria-hidden />
          {o.tipo === "entrega" ? (o.endereco?.bairro ?? "Entrega") : o.tipo === "mesa" ? (o.mesa ?? "Mesa") : "Retirada"}
        </span>
        {o.status === "aguardando_pagamento" ? <PaymentStatusBadge status="pendente" /> : online && pay && <PaymentStatusBadge status={pay} />}
        <ChannelBadge order={o} />
        <span className="ml-auto text-[11px] text-muted-foreground">{relativo(o.criadoEm)}</span>
      </div>
    </div>
  );
}
