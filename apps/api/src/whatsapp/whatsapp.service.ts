/**
 * WhatsApp: envio pelo provedor configurado no restaurante + log (NotificationLog) + SSE "notifications".
 *  - link: não envia nada sozinho; o disparo automático fica registrado como "manual" (o painel tem o botão wa.me)
 *  - meta: WhatsApp Cloud API — POST {graph}/{phoneNumberId}/messages com Bearer token
 *  - evolution: Evolution API — POST {url}/message/sendText/{instancia} com header apikey
 * Falha nunca quebra o pedido: vai para o log com status "erro".
 */
import { Injectable, Logger } from "@nestjs/common";
import { mensagemStatus, MENSAGEM_POR_STATUS, pedidoParaWhatsapp, whatsappDe } from "@cardapio/shared/defaults";
import { somenteDigitos, whatsappLink } from "@cardapio/shared/format";
import { uid } from "@cardapio/shared/random";
import type { Order, Restaurant, StatusPedido } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { clean, toOrder, toRestaurant } from "../common/mapper";
import { segredosDe } from "../common/secrets";
import { badRequest, notFound } from "../common/errors";
import { assertOwns } from "../auth/scope";
import type { AuthUser } from "../auth/auth.decorators";
import { env } from "../env";

export type StatusNotificacao = "enviado" | "erro" | "manual";

export interface NotificationLogOut {
  id: string;
  orderId?: string;
  para: string;
  texto: string;
  status: StatusNotificacao;
  erro?: string;
  criadoEm: string;
}

/** número no formato internacional sem "+": 55 + DDD + número */
export function normalizarNumero(numero: string) {
  let d = somenteDigitos(numero ?? "");
  d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d;
}

type RestaurantRow = Record<string, any>;

@Injectable()
export class WhatsappService {
  private readonly log = new Logger("WhatsApp");

  constructor(
    private prisma: PrismaService,
    private events: EventsService,
  ) {}

  private async restaurantRow(id: string) {
    const row = await this.prisma.restaurant.findUnique({ where: { id } });
    if (!row) throw notFound("Restaurante");
    return row;
  }

  /** envia pelo provedor (sem log) — lança Error com mensagem legível */
  private async deliver(row: RestaurantRow, para: string, texto: string) {
    const r = toRestaurant(row);
    const cfg = whatsappDe(r);
    const s = segredosDe(row);
    const numero = normalizarNumero(para);
    if (numero.length < 12) throw new Error(`Número inválido: ${para || "(vazio)"}`);
    if (cfg.provedor === "meta") {
      const phoneId = cfg.meta?.phoneNumberId;
      if (!phoneId || !s.metaToken) throw new Error("WhatsApp Cloud API não configurada (phone number id e token)");
      await this.post(`${env.metaGraphUrl}/${encodeURIComponent(phoneId)}/messages`, { Authorization: `Bearer ${s.metaToken}` }, {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: numero,
        type: "text",
        text: { preview_url: true, body: texto },
      });
      return;
    }
    if (cfg.provedor === "evolution") {
      const url = cfg.evolution?.url?.replace(/\/$/, "");
      const inst = cfg.evolution?.instancia;
      if (!url || !inst || !s.evolutionApiKey) throw new Error("Evolution API não configurada (URL, instância e API key)");
      await this.post(`${url}/message/sendText/${encodeURIComponent(inst)}`, { apikey: s.evolutionApiKey }, { number: numero, text: texto });
      return;
    }
    throw new Error("Provedor sem envio automático");
  }

  private async post(url: string, headers: Record<string, string>, body: unknown) {
    let res: Response;
    try {
      res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
    } catch (e) {
      throw new Error(`Falha de conexão (${(e as Error).message})`);
    }
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      let msg = t.slice(0, 300);
      try {
        const j = JSON.parse(t);
        msg = j?.error?.message ?? j?.response?.message?.toString?.() ?? j?.message ?? msg;
      } catch {
        /* texto puro */
      }
      throw new Error(`HTTP ${res.status}${msg ? `: ${msg}` : ""}`);
    }
  }

  private async record(restaurantId: string, para: string, texto: string, status: StatusNotificacao, orderId?: string, erro?: string) {
    const row = await this.prisma.notificationLog.create({
      data: { id: uid("ntf_"), restaurantId, orderId: orderId ?? null, canal: "whatsapp", para: normalizarNumero(para) || para, texto, status, erro: erro ?? null },
    });
    this.events.emit("notifications", restaurantId, row.id);
    return this.toLog(row);
  }

  private toLog(row: Record<string, any>): NotificationLogOut {
    const { restaurantId: _r, canal: _c, ...rest } = row;
    return clean<NotificationLogOut>(rest);
  }

  /** dispara conforme o provedor; nunca lança (falha vai para o log) */
  async send(row: RestaurantRow, para: string, texto: string, orderId?: string): Promise<NotificationLogOut | undefined> {
    const cfg = whatsappDe(toRestaurant(row));
    if (cfg.provedor === "desligado") return undefined;
    if (cfg.provedor === "link") return this.record(row.id, para, texto, "manual", orderId);
    try {
      await this.deliver(row, para, texto);
      return await this.record(row.id, para, texto, "enviado", orderId);
    } catch (e) {
      const erro = (e as Error).message;
      this.log.warn(`${row.id} → ${para}: ${erro}`);
      return this.record(row.id, para, texto, "erro", orderId, erro);
    }
  }

  // -------------------------------------------------------------------------
  // Rotas
  // -------------------------------------------------------------------------
  async test(restaurantId: string, numero: string): Promise<{ ok: boolean; erro?: string }> {
    const row = await this.restaurantRow(restaurantId);
    const cfg = whatsappDe(toRestaurant(row));
    const texto = `✅ Teste do Cardápio Pro: as mensagens automáticas do ${row.nome} estão funcionando.`;
    if (cfg.provedor === "desligado" || cfg.provedor === "link")
      return { ok: false, erro: cfg.provedor === "link" ? "No modo \"link\" as mensagens são enviadas manualmente pelo painel (wa.me). Escolha Meta ou Evolution para envio automático." : "WhatsApp desligado" };
    try {
      await this.deliver(row, numero, texto);
      await this.record(restaurantId, numero, texto, "enviado");
      return { ok: true };
    } catch (e) {
      const erro = (e as Error).message;
      await this.record(restaurantId, numero, texto, "erro", undefined, erro);
      return { ok: false, erro };
    }
  }

  async list(restaurantId: string, limit = 50) {
    const rows = await this.prisma.notificationLog.findMany({ where: { restaurantId }, orderBy: { criadoEm: "desc" }, take: Math.min(limit, 500) });
    return rows.map((r) => this.toLog(r));
  }

  /** link wa.me pronto (modo manual) */
  async orderLink(user: AuthUser | undefined, orderId: string, para: "cliente" | "restaurante", status?: StatusPedido) {
    const o = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!o) throw notFound("Pedido");
    assertOwns(user, o.restaurantId);
    const order = toOrder(o);
    const r = toRestaurant(await this.restaurantRow(o.restaurantId));
    const cfg = whatsappDe(r);
    if (para === "restaurante") {
      const texto = pedidoParaWhatsapp(order, r, this.linkPainel());
      return { url: whatsappLink(cfg.numeroNotificacao || r.whatsapp, texto), texto };
    }
    const st = status ?? order.status;
    const texto = mensagemStatus(cfg, st, order, r, env.publicWebUrl);
    if (!texto) throw badRequest(`Não há mensagem para o status "${st}"`);
    return { url: whatsappLink(order.cliente.telefone, texto), texto };
  }

  private linkPainel() {
    return `${env.publicWebUrl}/painel/pedidos`;
  }

  // -------------------------------------------------------------------------
  // Regras automáticas (chamadas pelos hooks de pedido)
  // -------------------------------------------------------------------------
  async onOrderConfirmed(order: Order) {
    if (order.aoVivo) return; // pedidos simulados da demo não disparam mensagens
    const row = await this.restaurantRow(order.restaurantId);
    const r: Restaurant = toRestaurant(row);
    const cfg = whatsappDe(r);
    if (cfg.provedor === "desligado") return;
    if (cfg.notificarRestaurante) {
      const destino = cfg.numeroNotificacao || r.whatsapp;
      if (destino) await this.send(row, destino, pedidoParaWhatsapp(order, r, this.linkPainel()), order.id);
    }
    if (cfg.notificarCliente) {
      const texto = mensagemStatus(cfg, "novo", order, r, env.publicWebUrl);
      if (texto) await this.send(row, order.cliente.telefone, texto, order.id);
    }
  }

  async onStatusChanged(order: Order, status: StatusPedido) {
    if (order.aoVivo || status === "novo" || status === "aguardando_pagamento" || !MENSAGEM_POR_STATUS[status]) return;
    const row = await this.restaurantRow(order.restaurantId);
    const r = toRestaurant(row);
    const cfg = whatsappDe(r);
    if (cfg.provedor === "desligado" || !cfg.notificarCliente) return;
    const texto = mensagemStatus(cfg, status, order, r, env.publicWebUrl);
    if (texto) await this.send(row, order.cliente.telefone, texto, order.id);
  }
}
