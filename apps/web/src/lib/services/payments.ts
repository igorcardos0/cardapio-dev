import { api, apiMaybe, seg } from "@/lib/api";
import type { ConfigPagamento, MetodoPagamento, Payment, StatusPagamento } from "@/lib/types";

export interface PaymentFilter {
  restaurantId?: string;
  metodo?: MetodoPagamento | MetodoPagamento[];
  status?: StatusPagamento | StatusPagamento[];
  from?: Date;
  to?: Date;
  limit?: number;
}

const csv = <T extends string>(v?: T | T[]) => (v ? (Array.isArray(v) ? v : [v]) : undefined);

export async function listPayments(f: PaymentFilter = {}): Promise<Payment[]> {
  return api<Payment[]>("/payments", {
    query: { restaurantId: f.restaurantId, metodo: csv(f.metodo), status: csv(f.status), from: f.from, to: f.to, limit: f.limit },
  });
}

export async function getPayment(id: string): Promise<Payment | undefined> {
  return apiMaybe<Payment>(`/payments/${seg(id)}`);
}

/** Atualiza config de pagamentos do restaurante (métodos, chave Pix, conta conectada) */
export async function updatePaymentSettings(restaurantId: string, patch: Partial<ConfigPagamento>) {
  await api<unknown>(`/restaurants/${seg(restaurantId)}/payment-settings`, { method: "PATCH", body: patch });
}

export interface Divergencia {
  payment: Payment;
  orderNumero?: number;
  orderStatus?: string;
  motivo: string;
}

/** Conciliação: pago no gateway × pedido confirmado */
export async function reconciliation(restaurantId?: string, from?: Date): Promise<Divergencia[]> {
  return api<Divergencia[]>("/payments/reconciliation", { query: { restaurantId, from } });
}

export async function refundPayment(paymentId: string) {
  await api<unknown>(`/payments/${seg(paymentId)}/refund`, { method: "POST" });
}

/** "Já paguei, verificar": consulta o status no provedor (implementado em orders.ts) */
export { refreshPayment } from "./orders";
