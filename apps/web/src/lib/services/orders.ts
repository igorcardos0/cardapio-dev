import { api, apiMaybe, seg } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import { useAuth } from "@/lib/store/auth";
import type {
  Endereco,
  MetodoPagamento,
  Order,
  OrderAttribution,
  OrderItemAddon,
  OrigemNormalizada,
  Payment,
  Restaurant,
  StatusPedido,
  TipoPedido,
} from "@/lib/types";

export { CheckoutError, type CheckoutErrorCode } from "@/lib/errors";
export { STATUS_LABEL, METODO_LABEL, TIPO_LABEL, NEXT_STATUS, nextStatusFor } from "@cardapio/shared/labels";

// ---------------------------------------------------------------------------
// Consultas
// ---------------------------------------------------------------------------
export interface OrderFilter {
  restaurantId?: string;
  status?: StatusPedido | StatusPedido[];
  from?: Date;
  to?: Date;
  search?: string;
  metodo?: MetodoPagamento;
  origem?: OrigemNormalizada;
  limit?: number;
}

export async function listOrders(f: OrderFilter = {}): Promise<Order[]> {
  return api<Order[]>("/orders", {
    query: {
      restaurantId: f.restaurantId,
      status: f.status ? (Array.isArray(f.status) ? f.status : [f.status]) : undefined,
      from: f.from,
      to: f.to,
      search: f.search?.trim(),
      metodo: f.metodo,
      origem: f.origem,
      limit: f.limit,
    },
  });
}

export interface OrderDetail {
  order: Order;
  payment?: Payment;
  attribution?: OrderAttribution;
  restaurant?: Restaurant;
}

/** painel/admin usam a rota autenticada; o cliente final (acompanhamento) usa a pública */
export async function getOrder(id: string): Promise<OrderDetail | undefined> {
  const s = useAuth.getState().session;
  if (s?.token && s.role !== "cliente") {
    try {
      return await apiMaybe<OrderDetail>(`/orders/${seg(id)}`);
    } catch (e) {
      // dono abrindo o acompanhamento de um pedido de outro restaurante, por exemplo
      if (!(e instanceof ApiError && e.status === 403)) throw e;
    }
  }
  return apiMaybe<OrderDetail>(`/public/orders/${seg(id)}`, { auth: false });
}

// ---------------------------------------------------------------------------
// Checkout
// ---------------------------------------------------------------------------
export interface CheckoutItemInput {
  productId: string;
  nome: string;
  imagemUrl?: string;
  precoBase: number;
  adicionais: OrderItemAddon[];
  observacao?: string;
  quantidade: number;
}

export interface CheckoutInput {
  restaurantId: string;
  cliente: { nome: string; telefone: string };
  tipo: TipoPedido;
  endereco?: Endereco;
  mesa?: string;
  itens: CheckoutItemInput[];
  cupom?: string;
  metodo: MetodoPagamento;
  trocoPara?: number;
  cartao?: { numero: string; nome: string; validade: string; cvv: string; parcelas: number };
  observacao?: string;
  sessionId?: string;
  agendadoPara?: string;
  /** "whatsapp" = pedido entra no sistema e a resposta traz `whatsappUrl` para o cliente enviar a mensagem pronta */
  canal?: CanalPedido;
}

export type CanalPedido = NonNullable<Order["canal"]>;

export interface CheckoutResult {
  order: Order;
  payment: Payment;
  /** wa.me do restaurante com o pedido formatado (só quando canal = whatsapp) */
  whatsappUrl?: string;
}

/** cria o pedido; checkout inválido (422) vira `CheckoutError` com `.code` */
export async function createOrder(input: CheckoutInput): Promise<CheckoutResult> {
  return api<CheckoutResult>("/public/orders", { method: "POST", body: input, auth: false });
}

/** cliente abriu a tela do QR Code */
export async function markPixViewed(paymentId: string) {
  await api<unknown>(`/public/payments/${seg(paymentId)}/viewed`, { method: "POST", auth: false, silent: true });
}

/** Demo: "Simular pagamento aprovado" — simula o webhook do PSP */
export async function confirmPixPayment(paymentId: string): Promise<Order | undefined> {
  return api<Order | undefined>(`/public/payments/${seg(paymentId)}/simulate-paid`, { method: "POST", auth: false });
}

export async function expirePixPayment(paymentId: string) {
  await api<unknown>(`/public/payments/${seg(paymentId)}/expire`, { method: "POST", auth: false });
}

/** "Já paguei, verificar": consulta o status no provedor (Mercado Pago) — útil quando o webhook não alcança a API */
export async function refreshPayment(paymentId: string): Promise<OrderDetail> {
  return api<OrderDetail>(`/public/payments/${seg(paymentId)}/refresh`, { method: "POST", auth: false });
}

// ---------------------------------------------------------------------------
// Painel
// ---------------------------------------------------------------------------
/** evento da janela disparado quando ESTE painel muda o status de um pedido (impressão automática "ao aceitar") */
export const ORDER_STATUS_EVENT = "cardapio:order-status";
export interface OrderStatusEventDetail {
  orderId: string;
  status: StatusPedido;
  order?: Order;
}

export async function updateOrderStatus(orderId: string, status: StatusPedido, motivo?: string): Promise<Order | undefined> {
  const order = await api<Order | undefined>(`/orders/${seg(orderId)}/status`, { method: "PATCH", body: { status, motivo } });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<OrderStatusEventDetail>(ORDER_STATUS_EVENT, { detail: { orderId, status, order } }));
  }
  return order;
}
