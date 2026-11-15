/** Contrato dos provedores de pagamento online (Pix e cartão). */
import type { ProvedorPagamento, Restaurant, StatusPagamento } from "@cardapio/shared/types";

export interface PixInput {
  orderId: string;
  paymentId: string;
  restaurant: Pick<Restaurant, "id" | "nome" | "slug" | "pagamento">;
  valor: number;
  descricao: string;
  /** e-mail do pagador (o Mercado Pago exige; geramos um técnico quando o cliente não informa) */
  email: string;
  expiraEm: Date;
  /** URL do webhook (só enviada quando for https) */
  notificationUrl?: string;
}

export interface PixResult {
  provedorId?: string;
  txid?: string;
  copiaECola: string;
  qrCodeBase64?: string;
  expiraEm: string;
  status: StatusPagamento;
}

export interface CardCheckoutInput {
  orderId: string;
  paymentId: string;
  restaurant: Pick<Restaurant, "id" | "nome" | "slug" | "pagamento">;
  titulo: string;
  total: number;
  parcelasMax: number;
  email: string;
  /** página de acompanhamento do pedido (back_urls) */
  backUrl: string;
  notificationUrl?: string;
  expiraEm: Date;
}

export interface CardCheckoutResult {
  /** id da preferência (Checkout Pro) */
  provedorId: string;
  linkPagamento: string;
}

/** status normalizado de um pagamento no provedor */
export interface ProviderPaymentInfo {
  provedorId: string;
  status: StatusPagamento;
  /** status cru do provedor (approved, pending, rejected...) */
  statusOriginal: string;
  /** external_reference = order.id */
  orderId?: string;
  tipo?: "pix" | "cartao";
  valor?: number;
  bandeira?: string;
  ultimos4?: string;
  parcelas?: number;
  e2eId?: string;
  pagoEm?: string;
}

export interface PaymentProvider {
  readonly id: ProvedorPagamento;
  createPix(input: PixInput): Promise<PixResult>;
  createCardCheckout(input: CardCheckoutInput): Promise<CardCheckoutResult>;
  /** consulta o pagamento no provedor (pelo id do pagamento ou, sem ele, pelo pedido) */
  getStatus(ref: { provedorId?: string; orderId: string; tipo: "pix" | "cartao" }): Promise<ProviderPaymentInfo | undefined>;
}

/** erro de comunicação/validação com o provedor (mensagem já legível) */
export class ProviderError extends Error {
  constructor(message: string, readonly status?: number, readonly detalhe?: unknown) {
    super(message);
  }
}
