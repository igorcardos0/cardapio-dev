import { somenteDigitos } from "@/lib/format";
import type { MetodoPagamento, Order, StatusPedido, TipoPedido } from "@/lib/types";

export type OrdersTab = "todos" | "novos" | "preparo" | "entrega" | "concluidos" | "cancelados";
export type OrdersPeriod = "hoje" | "7d" | "30d";
export type OrdersView = "lista" | "kanban";

export const ORDER_TABS: { value: OrdersTab; label: string; statuses?: StatusPedido[] }[] = [
  { value: "todos", label: "Todos" },
  { value: "novos", label: "Novos", statuses: ["aguardando_pagamento", "novo"] },
  { value: "preparo", label: "Em preparo", statuses: ["em_preparo"] },
  { value: "entrega", label: "Em entrega", statuses: ["pronto", "em_entrega"] },
  { value: "concluidos", label: "Concluídos", statuses: ["concluido"] },
  { value: "cancelados", label: "Cancelados", statuses: ["cancelado"] },
];

export const OPEN_STATUSES: StatusPedido[] = ["aguardando_pagamento", "novo", "em_preparo", "pronto", "em_entrega"];

export const PERIOD_OPTIONS: { value: OrdersPeriod; label: string }[] = [
  { value: "hoje", label: "Hoje + abertos" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "30d", label: "Últimos 30 dias" },
];

export const TIPO_ICON_LABEL: Record<TipoPedido, string> = { entrega: "Entrega", retirada: "Retirada", mesa: "Mesa" };

export interface OrderFilters {
  search: string;
  tipo: TipoPedido | "todos";
  metodo: MetodoPagamento | "todos";
}

export function matchesFilters(o: Order, f: OrderFilters) {
  if (f.tipo !== "todos" && o.tipo !== f.tipo) return false;
  if (f.metodo !== "todos" && o.metodoPagamento !== f.metodo) return false;
  const q = f.search.trim().toLowerCase();
  if (!q) return true;
  const digits = somenteDigitos(q);
  if (String(o.numero).includes(q.replace("#", ""))) return true;
  if (o.cliente.nome.toLowerCase().includes(q)) return true;
  if (digits.length >= 3 && o.cliente.telefone.includes(digits)) return true;
  if (o.endereco && `${o.endereco.rua} ${o.endereco.numero} ${o.endereco.bairro}`.toLowerCase().includes(q)) return true;
  if (o.mesa && `mesa ${o.mesa}`.includes(q)) return true;
  return false;
}

export function inTab(o: Order, tab: OrdersTab) {
  const def = ORDER_TABS.find((t) => t.value === tab);
  return !def?.statuses || def.statuses.includes(o.status);
}

/** texto do botão principal para avançar o pedido */
export function actionLabel(o: Pick<Order, "status" | "tipo">, next: StatusPedido) {
  switch (next) {
    case "em_preparo":
      return "Aceitar e iniciar preparo";
    case "pronto":
      return "Marcar pronto";
    case "em_entrega":
      return "Saiu para entrega";
    case "concluido":
      if (o.status === "pronto") return o.tipo === "mesa" ? "Servido · concluir" : "Retirado · concluir";
      return "Concluir";
    default:
      return "Avançar";
  }
}

/** pedido chegou há menos de 1 min (destaque visual) */
export const isFresh = (o: Order, now: number) =>
  now > 0 && (o.status === "novo" || o.status === "aguardando_pagamento") && now - new Date(o.criadoEm).getTime() < 60_000;

export const CANCEL_REASONS = [
  "Cliente desistiu",
  "Item esgotado",
  "Fora da área de entrega",
  "Restaurante fechando",
  "Pagamento não confirmado",
  "Pedido duplicado",
];
