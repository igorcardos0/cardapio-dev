import { cn } from "@/lib/utils";
import { METODO_LABEL, STATUS_LABEL } from "@/lib/services/orders";
import type { MetodoPagamento, StatusPagamento, StatusPedido } from "@/lib/types";

const ORDER_STYLE: Record<StatusPedido, string> = {
  aguardando_pagamento: "bg-amber-50 text-amber-700 ring-amber-200",
  novo: "bg-orange-50 text-orange-700 ring-orange-200",
  em_preparo: "bg-sky-50 text-sky-700 ring-sky-200",
  pronto: "bg-violet-50 text-violet-700 ring-violet-200",
  em_entrega: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  concluido: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  cancelado: "bg-zinc-100 text-zinc-600 ring-zinc-200",
};

export const ORDER_STATUS_DOT: Record<StatusPedido, string> = {
  aguardando_pagamento: "bg-amber-500",
  novo: "bg-orange-500",
  em_preparo: "bg-sky-500",
  pronto: "bg-violet-500",
  em_entrega: "bg-indigo-500",
  concluido: "bg-emerald-500",
  cancelado: "bg-zinc-400",
};

export function OrderStatusBadge({ status, className }: { status: StatusPedido; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", ORDER_STYLE[status], className)}>
      <span className={cn("size-1.5 rounded-full", ORDER_STATUS_DOT[status])} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

const PAY_STYLE: Record<StatusPagamento, string> = {
  pendente: "bg-amber-50 text-amber-700 ring-amber-200",
  pago: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  expirado: "bg-zinc-100 text-zinc-600 ring-zinc-200",
  estornado: "bg-rose-50 text-rose-700 ring-rose-200",
  falhou: "bg-red-50 text-red-700 ring-red-200",
};

export const PAY_STATUS_LABEL: Record<StatusPagamento, string> = {
  pendente: "Pendente",
  pago: "Pago",
  expirado: "Expirado",
  estornado: "Estornado",
  falhou: "Falhou",
};

export function PaymentStatusBadge({ status, className }: { status: StatusPagamento; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", PAY_STYLE[status], className)}>
      {PAY_STATUS_LABEL[status]}
    </span>
  );
}

export function PaymentMethodLabel({ metodo }: { metodo: MetodoPagamento }) {
  return <span className="whitespace-nowrap">{METODO_LABEL[metodo]}</span>;
}
