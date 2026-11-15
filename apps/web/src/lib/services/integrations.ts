/**
 * Integrações da v2 (docs/API.md → "v2 — Operação real"): segredos write-only, Mercado Pago, WhatsApp,
 * agente de impressão e impressão de pedidos.
 */
import { api, seg } from "@/lib/api";
import type { ConfigImpressao, ConfigWhatsapp, ID, ISODate, Impressora, Restaurant, StatusPedido } from "@/lib/types";

// ---------------------------------------------------------------------------
// Configurações (PATCH /restaurants/:id)
// ---------------------------------------------------------------------------
/** o que o painel envia: sem tokens (a API ignora/recusa campos de servidor) */
export type ImpressaoInput = Omit<ConfigImpressao, "agenteConfigurado" | "agenteVistoEm">;
export type WhatsappInput = Omit<ConfigWhatsapp, "meta" | "evolution"> & {
  meta?: { phoneNumberId?: string };
  evolution?: { url?: string; instancia?: string };
};

export async function saveIntegrationSettings(restaurantId: string, patch: { impressao?: ImpressaoInput; whatsappConfig?: WhatsappInput }): Promise<Restaurant> {
  return api<Restaurant>(`/restaurants/${seg(restaurantId)}`, { method: "PATCH", body: patch });
}

// ---------------------------------------------------------------------------
// Segredos (PUT /restaurants/:id/secrets) — string vazia apaga
// ---------------------------------------------------------------------------
export interface SecretsInput {
  mercadopagoAccessToken?: string;
  mercadopagoPublicKey?: string;
  mercadopagoTeste?: boolean;
  metaToken?: string;
  metaPhoneNumberId?: string;
  evolutionUrl?: string;
  evolutionInstancia?: string;
  evolutionApiKey?: string;
}

export async function saveSecrets(restaurantId: string, secrets: SecretsInput): Promise<Restaurant | undefined> {
  return api<Restaurant | undefined>(`/restaurants/${seg(restaurantId)}/secrets`, { method: "PUT", body: secrets });
}

// ---------------------------------------------------------------------------
// Testes de conexão
// ---------------------------------------------------------------------------
export interface MercadoPagoTestResult {
  ok: boolean;
  /** dados básicos da conta (GET /users/me no Mercado Pago) */
  conta?: { id?: number | string; nickname?: string; email?: string; nome?: string } | string;
  erro?: string;
}

export async function testMercadoPago(restaurantId: string): Promise<MercadoPagoTestResult> {
  return api<MercadoPagoTestResult>(`/restaurants/${seg(restaurantId)}/mercadopago/test`, { method: "POST", silent: true });
}

export interface WhatsappTestResult {
  ok: boolean;
  erro?: string;
}

export async function testWhatsapp(restaurantId: string, numero: string): Promise<WhatsappTestResult> {
  return api<WhatsappTestResult>(`/restaurants/${seg(restaurantId)}/whatsapp/test`, { method: "POST", body: { numero } });
}

// ---------------------------------------------------------------------------
// Log de mensagens
// ---------------------------------------------------------------------------
export interface NotificationLog {
  id: ID;
  orderId?: ID;
  para: string;
  texto: string;
  status: "enviado" | "erro" | "manual";
  erro?: string;
  criadoEm: ISODate;
}

export async function listNotifications(restaurantId: string, limit = 30): Promise<NotificationLog[]> {
  return api<NotificationLog[]>(`/restaurants/${seg(restaurantId)}/notifications`, { query: { limit } });
}

// ---------------------------------------------------------------------------
// Agente de impressão
// ---------------------------------------------------------------------------
export async function generateAgentToken(restaurantId: string): Promise<{ token: string }> {
  return api<{ token: string }>(`/restaurants/${seg(restaurantId)}/print-agent/token`, { method: "POST" });
}

export interface PrintJobLine {
  texto: string;
  destaque?: boolean;
  grande?: boolean;
}

export interface PrintJob {
  id: ID;
  orderId?: ID;
  numero?: number;
  impressora: Impressora;
  linhas: PrintJobLine[];
  largura: 58 | 80;
  criadoEm: ISODate;
}

/** página de teste para uma impressora do agente */
export async function printTest(impressoraId: string): Promise<PrintJob | { ok: boolean }> {
  return api<PrintJob | { ok: boolean }>("/agent/jobs/test", { method: "POST", body: { impressoraId } });
}

/** cria os trabalhos de impressão do pedido para o agente (um por impressora/setor/via) */
export async function printOrder(orderId: string, impressoraId?: string): Promise<{ jobs: PrintJob[] }> {
  return api<{ jobs: PrintJob[] }>(`/orders/${seg(orderId)}/print`, { method: "POST", body: { impressoraId }, silent: true });
}

// ---------------------------------------------------------------------------
// WhatsApp do pedido (modo manual)
// ---------------------------------------------------------------------------
export interface OrderWhatsapp {
  url: string;
  texto: string;
}

export async function getOrderWhatsapp(orderId: string, para: "cliente" | "restaurante", status?: StatusPedido): Promise<OrderWhatsapp> {
  return api<OrderWhatsapp>(`/orders/${seg(orderId)}/whatsapp`, { query: { para, status } });
}
