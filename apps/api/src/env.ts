/**
 * Carrega o .env (Node >= 20.12) e fixa o fuso. Importe ANTES de qualquer outro módulo.
 * Horários de funcionamento e relatórios por dia usam o horário local de Indaiatuba/SP.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const candidates = [resolve(process.cwd(), ".env"), resolve(__dirname, "../.env")];
for (const file of candidates) {
  if (existsSync(file)) {
    try {
      process.loadEnvFile(file);
    } catch {
      /* ignora */
    }
    break;
  }
}
process.env.TZ ??= "America/Sao_Paulo";

export const env = {
  port: Number(process.env.API_PORT ?? process.env.PORT ?? 4000),
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-troque-em-producao",
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:3000",
  publicWebUrl: (process.env.PUBLIC_WEB_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  demoMode: process.env.DEMO_MODE === "true",
  simulateLiveOrders: process.env.SIMULATE_LIVE_ORDERS === "true",
  /** senha das contas criadas pelo seed e pelo wizard de restaurante (demo) */
  demoPassword: process.env.DEMO_PASSWORD ?? "demo1234",
  /** URL pública desta API (webhooks do Mercado Pago só são registrados quando for https) */
  apiPublicUrl: (process.env.API_PUBLIC_URL ?? "http://localhost:4000").replace(/\/$/, ""),
  /** base da REST API do Mercado Pago (troque só para testes com servidor fake) */
  mercadopagoApiUrl: (process.env.MERCADOPAGO_API_URL ?? "https://api.mercadopago.com").replace(/\/$/, ""),
  /** base da Graph API da Meta (WhatsApp Cloud API) */
  metaGraphUrl: (process.env.META_GRAPH_URL ?? "https://graph.facebook.com/v21.0").replace(/\/$/, ""),
};
