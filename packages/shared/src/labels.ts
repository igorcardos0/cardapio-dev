import type { MetodoPagamento, Order, StatusPedido, TipoPedido } from "./types";

export const STATUS_LABEL: Record<StatusPedido, string> = {
  aguardando_pagamento: "Aguardando pagamento",
  novo: "Novo",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  em_entrega: "Em entrega",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export const METODO_LABEL: Record<MetodoPagamento, string> = {
  pix_online: "Pix online",
  cartao_online: "Cartão online",
  dinheiro: "Dinheiro",
  cartao_entrega: "Cartão na entrega",
  pix_entrega: "Pix na entrega",
};

export const TIPO_LABEL: Record<TipoPedido, string> = { entrega: "Entrega", retirada: "Retirada", mesa: "Mesa" };

export const NEXT_STATUS: Partial<Record<StatusPedido, StatusPedido>> = {
  novo: "em_preparo",
  em_preparo: "pronto",
  pronto: "em_entrega",
  em_entrega: "concluido",
};

export function nextStatusFor(o: Pick<Order, "status" | "tipo">): StatusPedido | undefined {
  if (o.status === "pronto" && o.tipo !== "entrega") return "concluido";
  return NEXT_STATUS[o.status];
}
