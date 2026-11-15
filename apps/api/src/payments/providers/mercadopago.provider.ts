/**
 * Mercado Pago via REST oficial (https://api.mercadopago.com) com fetch — sem SDK.
 *  - Pix: POST /v1/payments (payment_method_id "pix") → point_of_interaction.transaction_data.qr_code / qr_code_base64
 *  - Cartão: POST /checkout/preferences (Checkout Pro) → init_point (sandbox_init_point em credenciais de teste)
 *  - Status: GET /v1/payments/{id} · GET /v1/payments/search?external_reference= · GET /merchant_orders/{id}
 */
import { env } from "../../env";
import type { StatusPagamento } from "@cardapio/shared/types";
import { CardCheckoutInput, CardCheckoutResult, PaymentProvider, PixInput, PixResult, ProviderError, ProviderPaymentInfo } from "./payment-provider";

type Json = Record<string, any>;

/** ISO com offset explícito (formato aceito pelo MP em date_of_expiration / expiration_date_to) */
const mpDate = (d: Date) => d.toISOString().replace("Z", "+00:00");

export function statusMercadoPago(s: string | undefined): StatusPagamento {
  switch (s) {
    case "approved":
      return "pago";
    case "rejected":
      return "falhou";
    case "cancelled":
      return "expirado";
    case "refunded":
    case "charged_back":
      return "estornado";
    default:
      return "pendente"; // pending, in_process, authorized, in_mediation
  }
}

const BANDEIRAS: Record<string, string> = { visa: "Visa", master: "Mastercard", elo: "Elo", amex: "Amex", hipercard: "Hipercard", debvisa: "Visa", debmaster: "Mastercard", debelo: "Elo" };

export function paymentInfo(p: Json): ProviderPaymentInfo {
  const pix = p.payment_method_id === "pix" || p.payment_type_id === "bank_transfer";
  const info: ProviderPaymentInfo = {
    provedorId: String(p.id),
    status: statusMercadoPago(p.status),
    statusOriginal: String(p.status ?? ""),
    tipo: pix ? "pix" : "cartao",
  };
  if (p.external_reference) info.orderId = String(p.external_reference);
  if (typeof p.transaction_amount === "number") info.valor = p.transaction_amount;
  if (p.date_approved) info.pagoEm = new Date(p.date_approved).toISOString();
  if (!pix) {
    if (p.payment_method_id) info.bandeira = BANDEIRAS[p.payment_method_id] ?? String(p.payment_method_id);
    if (p.card?.last_four_digits) info.ultimos4 = String(p.card.last_four_digits);
    if (p.installments) info.parcelas = Number(p.installments);
  } else {
    const e2e = p.point_of_interaction?.transaction_data?.e2e_id ?? p.transaction_details?.transaction_id;
    if (e2e) info.e2eId = String(e2e);
  }
  return info;
}

export class MercadoPagoProvider implements PaymentProvider {
  readonly id = "mercadopago" as const;

  constructor(
    private accessToken: string,
    private teste = false,
    private baseUrl = env.mercadopagoApiUrl,
  ) {}

  async request<T = Json>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.accessToken}`, Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (idempotencyKey) headers["X-Idempotency-Key"] = idempotencyKey;
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(20_000) });
    } catch (e) {
      throw new ProviderError(`Não foi possível falar com o Mercado Pago (${(e as Error).message})`);
    }
    const text = await res.text();
    let data: Json = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text.slice(0, 300) };
    }
    if (!res.ok) {
      const causa = Array.isArray(data.cause) && data.cause[0]?.description ? ` — ${data.cause[0].description}` : "";
      const msg = res.status === 401 ? "access token inválido ou expirado" : `${data.message ?? data.error ?? `HTTP ${res.status}`}${causa}`;
      throw new ProviderError(`Mercado Pago: ${msg}`, res.status, data);
    }
    return data as T;
  }

  async createPix(i: PixInput): Promise<PixResult> {
    const body: Json = {
      transaction_amount: Math.round(i.valor * 100) / 100,
      description: i.descricao.slice(0, 250),
      payment_method_id: "pix",
      payer: { email: i.email },
      external_reference: i.orderId,
      date_of_expiration: mpDate(i.expiraEm),
      metadata: { restaurant_id: i.restaurant.id, payment_id: i.paymentId },
    };
    if (i.notificationUrl) body.notification_url = i.notificationUrl;
    const p = await this.request("POST", "/v1/payments", body, i.paymentId);
    const td = p.point_of_interaction?.transaction_data ?? {};
    if (!td.qr_code) throw new ProviderError("Mercado Pago não devolveu o QR Code do Pix (verifique se a conta tem chave Pix cadastrada)", undefined, p);
    return {
      provedorId: String(p.id),
      copiaECola: String(td.qr_code),
      qrCodeBase64: td.qr_code_base64 ? String(td.qr_code_base64) : undefined,
      expiraEm: p.date_of_expiration ? new Date(p.date_of_expiration).toISOString() : i.expiraEm.toISOString(),
      status: statusMercadoPago(p.status),
    };
  }

  async createCardCheckout(i: CardCheckoutInput): Promise<CardCheckoutResult> {
    const descritor = i.restaurant.nome.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 13);
    const body: Json = {
      items: [{ id: i.orderId, title: i.titulo.slice(0, 250), quantity: 1, unit_price: Math.round(i.total * 100) / 100, currency_id: "BRL" }],
      payer: { email: i.email },
      external_reference: i.orderId,
      back_urls: { success: i.backUrl, failure: i.backUrl, pending: i.backUrl },
      payment_methods: {
        excluded_payment_types: [{ id: "ticket" }, { id: "atm" }],
        excluded_payment_methods: [{ id: "pix" }],
        installments: Math.max(1, i.parcelasMax || 1),
      },
      expires: true,
      expiration_date_to: mpDate(i.expiraEm),
      metadata: { restaurant_id: i.restaurant.id, payment_id: i.paymentId },
    };
    if (descritor) body.statement_descriptor = descritor;
    // auto_return exige back_url https (o MP recusa localhost)
    if (i.backUrl.startsWith("https://")) body.auto_return = "approved";
    if (i.notificationUrl) body.notification_url = i.notificationUrl;
    const pref = await this.request("POST", "/checkout/preferences", body, i.paymentId);
    const link = (this.teste ? pref.sandbox_init_point : pref.init_point) ?? pref.init_point ?? pref.sandbox_init_point;
    if (!link) throw new ProviderError("Mercado Pago não devolveu o link de pagamento", undefined, pref);
    return { provedorId: String(pref.id), linkPagamento: String(link) };
  }

  getPayment(id: string) {
    return this.request("GET", `/v1/payments/${encodeURIComponent(id)}`).then(paymentInfo);
  }

  /** merchant_order → pagamento aprovado (ou o mais recente) */
  async getMerchantOrderPayment(id: string): Promise<ProviderPaymentInfo | undefined> {
    const mo = await this.request("GET", `/merchant_orders/${encodeURIComponent(id)}`);
    const pays: Json[] = Array.isArray(mo.payments) ? mo.payments : [];
    const escolhido = pays.find((p) => p.status === "approved") ?? pays[pays.length - 1];
    if (!escolhido) return undefined;
    return this.getPayment(String(escolhido.id));
  }

  async searchByOrder(orderId: string): Promise<ProviderPaymentInfo | undefined> {
    const r = await this.request("GET", `/v1/payments/search?external_reference=${encodeURIComponent(orderId)}&sort=date_created&criteria=desc`);
    const results: Json[] = Array.isArray(r.results) ? r.results : [];
    const escolhido = results.find((p) => p.status === "approved") ?? results[0];
    return escolhido ? paymentInfo(escolhido) : undefined;
  }

  async getStatus(ref: { provedorId?: string; orderId: string; tipo: "pix" | "cartao" }) {
    // Pix: provedorId é o id do pagamento; cartão: provedorId é a preferência até o webhook trocar pelo pagamento
    if (ref.provedorId && /^\d+$/.test(ref.provedorId)) {
      const info = await this.getPayment(ref.provedorId);
      if (info.status !== "falhou" || ref.tipo === "pix") return info;
    }
    return this.searchByOrder(ref.orderId);
  }

  /** valida o token: GET /users/me */
  async me() {
    return this.request<{ id?: number; nickname?: string; email?: string; first_name?: string; last_name?: string; site_id?: string }>("GET", "/users/me");
  }
}
