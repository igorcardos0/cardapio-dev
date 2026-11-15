import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { uid } from "@cardapio/shared/random";
import { normalizeOrigem, UTM_KEYS, type TrackingParams } from "@cardapio/shared/tracking";
import { buildLinkUrl } from "@cardapio/shared/journey";
import type { DestinoLink, Dispositivo, FunnelEvent, FunnelEventType, Order, TrackedLink, TrackingSession } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { json, round2, toEvent, toLink, toSession } from "../common/mapper";
import { notFound } from "../common/errors";
import { assertOwns } from "../auth/scope";
import type { AuthUser } from "../auth/auth.decorators";
import { env } from "../env";

type Tx = Prisma.TransactionClient;

export interface StartSessionInput {
  restaurantId: string;
  params: TrackingParams;
  referrer?: string;
  page: "landing" | "cardapio";
  sid?: string;
  dispositivo: Dispositivo;
}

export interface NewLinkInput {
  restaurantId: string;
  nome: string;
  destino: DestinoLink;
  productId?: string;
  preset: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content?: string;
  utm_term?: string;
}

const hasCampaign = (p: TrackingParams) => UTM_KEYS.some((k) => p[k]) || !!p.fbclid || !!p.gclid || !!p.ttclid || !!p.lid;

/** soma 1 clique no link (total e último dia da tendência) */
async function registerClick(tx: Tx, linkId: string) {
  const l = await tx.trackedLink.findUnique({ where: { id: linkId }, select: { tendencia: true } });
  if (!l) return;
  const t = l.tendencia.length ? [...l.tendencia] : Array(14).fill(0);
  t[t.length - 1] = (t[t.length - 1] ?? 0) + 1;
  await tx.trackedLink.update({ where: { id: linkId }, data: { cliques: { increment: 1 }, tendencia: t } });
}

@Injectable()
export class TrackingService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  /** Cria ou continua a sessão (landing → cardápio mantêm o mesmo sessionId) */
  async startSession(input: StartSessionInput): Promise<TrackingSession> {
    const now = new Date();
    const { params } = input;
    const novaCampanha = hasCampaign(params);
    const result = await this.prisma.$transaction(async (tx) => {
      const existingRow = input.sid ? await tx.trackingSession.findFirst({ where: { sessionId: input.sid, restaurantId: input.restaurantId } }) : null;
      const link = params.lid ? await tx.trackedLink.findFirst({ where: { id: params.lid, restaurantId: input.restaurantId } }) : null;
      const origem = normalizeOrigem(params, input.referrer);
      const touch = { origem, campanha: params.utm_campaign };

      if (existingRow) {
        const existing = toSession(existingRow);
        const data: Prisma.TrackingSessionUpdateInput = { ultimaVisita: now };
        if (novaCampanha) {
          const mesmoToque = existing.utm_campaign === params.utm_campaign && existing.utm_source === params.utm_source;
          const next = {
            utm_source: params.utm_source ?? existing.utm_source ?? null,
            utm_medium: params.utm_medium ?? existing.utm_medium ?? null,
            utm_campaign: params.utm_campaign ?? existing.utm_campaign ?? null,
            utm_content: params.utm_content ?? existing.utm_content ?? null,
            utm_term: params.utm_term ?? existing.utm_term ?? null,
            fbclid: params.fbclid ?? existing.fbclid ?? null,
            gclid: params.gclid ?? existing.gclid ?? null,
            ttclid: params.ttclid ?? existing.ttclid ?? null,
            linkId: params.lid ?? existing.linkId ?? null,
            origem: params.utm_source || params.fbclid || params.gclid || params.ttclid ? origem : existing.origem,
          };
          Object.assign(data, next, { lastTouch: json({ origem: next.origem, campanha: next.utm_campaign ?? undefined }) });
          if (link && !(mesmoToque && input.page === "cardapio")) await registerClick(tx, link.id);
        }
        return tx.trackingSession.update({ where: { sessionId: existing.sessionId }, data });
      }

      const utms = Object.fromEntries(UTM_KEYS.filter((k) => params[k]).map((k) => [k, params[k]]));
      const created = await tx.trackingSession.create({
        data: {
          sessionId: input.sid || uid("ses_"),
          restaurantId: input.restaurantId,
          ...utms,
          fbclid: params.fbclid ?? null,
          gclid: params.gclid ?? null,
          ttclid: params.ttclid ?? null,
          referrer: input.referrer || null,
          linkId: link?.id ?? null,
          paginaEntrada: input.page,
          origem,
          dispositivo: input.dispositivo,
          primeiraVisita: now,
          ultimaVisita: now,
          firstTouch: json(touch),
          lastTouch: json(touch),
        },
      });
      if (link) await registerClick(tx, link.id);
      return created;
    });
    const s = toSession(result);
    this.events.emit("tracking", s.restaurantId, s.sessionId);
    if (s.linkId) this.events.emit("links", s.restaurantId, s.linkId);
    return s;
  }

  async getSession(sessionId: string) {
    const s = await this.prisma.trackingSession.findUnique({ where: { sessionId } });
    if (!s) throw notFound("Sessão");
    return toSession(s);
  }

  async trackEvent(e: { restaurantId: string; sessionId: string; tipo: FunnelEventType; meta?: FunnelEvent["meta"] }) {
    const ev = await this.prisma.$transaction(async (tx) => {
      const row = await tx.funnelEvent.create({ data: { id: uid("ev_"), em: new Date(), tipo: e.tipo, sessionId: e.sessionId, restaurantId: e.restaurantId, meta: e.meta ? json(e.meta) : Prisma.DbNull } });
      if (e.tipo === "visita_cardapio") {
        const s = await tx.trackingSession.findUnique({ where: { sessionId: e.sessionId }, select: { linkId: true } });
        if (s?.linkId) await tx.trackedLink.updateMany({ where: { id: s.linkId }, data: { visitasCardapio: { increment: 1 } } });
      }
      return row;
    });
    this.events.emit("tracking", e.restaurantId, ev.id);
    return toEvent(ev);
  }

  async listSessions(restaurantId?: string, limit = 2000) {
    const rows = await this.prisma.trackingSession.findMany({ where: restaurantId ? { restaurantId } : {}, orderBy: { ultimaVisita: "desc" }, take: limit });
    return rows.map(toSession);
  }

  async listEvents(restaurantId?: string, limit = 5000) {
    const rows = await this.prisma.funnelEvent.findMany({ where: restaurantId ? { restaurantId } : {}, orderBy: { em: "desc" }, take: limit });
    return rows.map(toEvent).reverse();
  }

  /** atribuição gravada quando o pagamento é confirmado (dentro da transação do pedido) */
  async writeAttribution(tx: Tx, order: Order) {
    const exists = await tx.orderAttribution.findUnique({ where: { orderId: order.id }, select: { orderId: true } });
    if (exists) return;
    const sRow = order.origem.sessionId ? await tx.trackingSession.findUnique({ where: { sessionId: order.origem.sessionId } }) : null;
    const s = sRow ? toSession(sRow) : undefined;
    const primeira = s?.primeiraVisita ?? order.criadoEm;
    await tx.orderAttribution.create({
      data: {
        orderId: order.id,
        restaurantId: order.restaurantId,
        sessionId: order.origem.sessionId ?? uid("ses_"),
        firstTouch: json(s?.firstTouch ?? { origem: order.origem.origem, campanha: order.origem.utm_campaign }),
        lastTouch: json(s?.lastTouch ?? { origem: order.origem.origem, campanha: order.origem.utm_campaign }),
        passouLanding: order.origem.passouLanding,
        linkId: order.origem.linkId ?? null,
        dispositivo: s?.dispositivo ?? "mobile",
        primeiraVisita: new Date(primeira),
        minutosAteCompra: Math.max(0, Math.round((Date.now() - new Date(primeira).getTime()) / 60_000)),
      },
    });
    if (order.origem.linkId) {
      const link = await tx.trackedLink.findUnique({ where: { id: order.origem.linkId }, select: { receita: true } });
      if (link) await tx.trackedLink.update({ where: { id: order.origem.linkId }, data: { pedidos: { increment: 1 }, receita: round2(link.receita + order.total) } });
    }
  }

  // ---------- links rastreados ----------
  async listLinks(restaurantId?: string) {
    const rows = await this.prisma.trackedLink.findMany({ where: restaurantId ? { restaurantId } : {}, orderBy: { criadoEm: "desc" }, include: { restaurant: { select: { slug: true, nome: true } } } });
    return rows.map(({ restaurant, ...l }) => {
      const link = toLink(l);
      return { ...link, slug: restaurant.slug, restaurantNome: restaurant.nome, urlFinal: buildLinkUrl(link, restaurant.slug, env.publicWebUrl) };
    });
  }

  async createLink(input: NewLinkInput): Promise<TrackedLink> {
    const r = await this.prisma.restaurant.findUnique({ where: { id: input.restaurantId }, select: { slug: true } });
    if (!r) throw notFound("Restaurante");
    const id = uid("lk_");
    const row = await this.prisma.trackedLink.create({
      data: {
        ...input,
        productId: input.productId ?? null,
        utm_content: input.utm_content ?? null,
        utm_term: input.utm_term ?? null,
        id,
        urlFinal: buildLinkUrl({ ...input, id }, r.slug, env.publicWebUrl),
        criadoEm: new Date(),
        cliques: 0,
        visitasCardapio: 0,
        pedidos: 0,
        receita: 0,
        tendencia: Array(14).fill(0),
      },
    });
    this.events.emit("links", input.restaurantId, id);
    return toLink(row);
  }

  async deleteLink(user: AuthUser, id: string) {
    const l = await this.prisma.trackedLink.findUnique({ where: { id }, select: { restaurantId: true } });
    if (!l) throw notFound("Link");
    assertOwns(user, l.restaurantId);
    await this.prisma.trackedLink.delete({ where: { id } });
    this.events.emit("links", l.restaurantId, id);
    return { ok: true };
  }
}
