import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { format, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";
import type { Dataset, Period } from "@cardapio/shared/analytics";
import type { Order } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import {
  toAdSpend, toAttribution, toEvent, toFunnelDaily, toLink, toOrder, toPayment, toPlatform, toRestaurant, toSession, toSubscription,
} from "../common/mapper";

const IN_CHUNK = 5000;

/** Monta o `Dataset` das funções puras de shared/analytics carregando só o necessário para cada relatório */
@Injectable()
export class DatasetService {
  constructor(private prisma: PrismaService) {}

  empty(): Dataset {
    return {
      restaurants: [], orders: [], payments: [], attributions: [], funnel: [], events: [], sessions: [], trackedLinks: [], subscriptions: [], adSpend: [],
      platform: { nome: "Cardápio Pro", taxaTransacao: 0, precos: { basico: 0, profissional: 0, premium: 0 }, diasTrial: 14 },
    };
  }

  private async byIds<T>(ids: string[], fetch: (part: string[]) => Promise<T[]>) {
    const out: T[] = [];
    const uniq = [...new Set(ids)];
    for (let i = 0; i < uniq.length; i += IN_CHUNK) out.push(...(await fetch(uniq.slice(i, i + IN_CHUNK))));
    return out;
  }

  restaurants = async (restaurantId?: string) => (await this.prisma.restaurant.findMany({ where: restaurantId ? { id: restaurantId } : {} })).map(toRestaurant);
  platform = async () => {
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    return ps ? toPlatform(ps) : this.empty().platform;
  };

  async orders(where: Prisma.OrderWhereInput) {
    return (await this.prisma.order.findMany({ where })).map(toOrder);
  }

  async ordersByIds(ids: string[]) {
    return this.byIds(ids, async (part) => (await this.prisma.order.findMany({ where: { id: { in: part } } })).map(toOrder));
  }

  async attributionsFor(orders: Order[], restaurantId?: string) {
    if (!orders.length) return [];
    // por restaurante é mais barato trazer tudo do restaurante do que um IN gigante
    if (restaurantId) {
      const ids = new Set(orders.map((o) => o.id));
      return (await this.prisma.orderAttribution.findMany({ where: { restaurantId } })).map(toAttribution).filter((a) => ids.has(a.orderId));
    }
    return this.byIds(
      orders.map((o) => o.id),
      async (part) => (await this.prisma.orderAttribution.findMany({ where: { orderId: { in: part } } })).map(toAttribution),
    );
  }

  /** funil: agregados diários (FunnelDaily) + eventos crus (FunnelEvent) e as sessões deles */
  async funnel(p: Period, restaurantId?: string) {
    const rid = restaurantId ? { restaurantId } : {};
    const [daily, events] = await Promise.all([
      this.prisma.funnelDaily.findMany({ where: { ...rid, data: { gte: format(p.from, "yyyy-MM-dd"), lte: format(p.to, "yyyy-MM-dd") } } }),
      this.prisma.funnelEvent.findMany({ where: { ...rid, em: { gte: p.from, lte: p.to } } }),
    ]);
    const sessionIds = [...new Set(events.map((e) => e.sessionId))];
    const sessions = await this.byIds(sessionIds, async (part) => (await this.prisma.trackingSession.findMany({ where: { sessionId: { in: part } } })).map(toSession));
    return { funnel: daily.map(toFunnelDaily), events: events.map(toEvent), sessions };
  }

  links = async (restaurantId?: string) => (await this.prisma.trackedLink.findMany({ where: restaurantId ? { restaurantId } : {} })).map(toLink);

  // -------------------------------------------------------------------------
  // datasets por relatório
  // -------------------------------------------------------------------------
  /** getReport / getPlatformTracking: período + período anterior de mesmo tamanho */
  async forReport(p: Period, restaurantId?: string, opts: { funnel?: boolean } = {}): Promise<Dataset> {
    const len = p.to.getTime() - p.from.getTime();
    const rid = restaurantId ? { restaurantId } : {};
    const [orders, restaurants, trackedLinks, platform] = await Promise.all([
      this.orders({ ...rid, criadoEm: { gte: new Date(p.from.getTime() - len - 1), lte: p.to } }),
      this.restaurants(),
      this.links(restaurantId),
      this.platform(),
    ]);
    const inPeriod = orders.filter((o) => o.criadoEm >= p.from.toISOString());
    const withFunnel = opts.funnel !== false;
    const [attributions, f] = await Promise.all([
      withFunnel ? this.attributionsFor(inPeriod, restaurantId) : Promise.resolve([]),
      withFunnel ? this.funnel(p, restaurantId) : Promise.resolve({ funnel: [], events: [], sessions: [] }),
    ]);
    return { ...this.empty(), restaurants, orders, attributions, trackedLinks, platform, ...f };
  }

  async forRestaurantDashboard(restaurantId: string): Promise<Dataset> {
    const since = subDays(startOfDay(new Date()), 31);
    const [orders, restaurants] = await Promise.all([this.orders({ restaurantId, criadoEm: { gte: since } }), this.restaurants(restaurantId)]);
    return { ...this.empty(), orders, restaurants };
  }

  async forPlatformDashboard(): Promise<Dataset> {
    const now = new Date();
    const since = new Date(Math.min(startOfMonth(subMonths(now, 1)).getTime(), subDays(startOfDay(now), 30).getTime()));
    const [orders, payments, restaurants, subscriptions, platform] = await Promise.all([
      this.orders({ criadoEm: { gte: since } }),
      this.prisma.payment.findMany({ where: { criadoEm: { gte: startOfMonth(now) }, status: "pago" } }).then((r) => r.map(toPayment)),
      this.restaurants(),
      this.prisma.subscription.findMany().then((r) => r.map(toSubscription)),
      this.platform(),
    ]);
    return { ...this.empty(), orders, payments, restaurants, subscriptions, platform };
  }

  async forRestaurantsHealth(): Promise<Dataset> {
    const mes = startOfMonth(new Date());
    const [orders, last, restaurants, subscriptions] = await Promise.all([
      this.orders({ criadoEm: { gte: mes } }),
      this.prisma.order.groupBy({ by: ["restaurantId"], _max: { criadoEm: true } }),
      this.restaurants(),
      this.prisma.subscription.findMany().then((r) => r.map(toSubscription)),
    ]);
    // último pedido anterior ao mês: entra como marcador (não conta como receita)
    for (const l of last) {
      const at = l._max.criadoEm;
      if (!at || at >= mes) continue;
      orders.push({ id: `marker_${l.restaurantId}`, restaurantId: l.restaurantId, criadoEm: at.toISOString(), status: "cancelado", historico: [], itens: [], total: 0 } as unknown as Order);
    }
    return { ...this.empty(), orders, restaurants, subscriptions };
  }

  async forPix(p: Period, restaurantId?: string): Promise<Dataset> {
    const payments = (
      await this.prisma.payment.findMany({ where: { metodo: "pix_online", ...(restaurantId ? { restaurantId } : {}), criadoEm: { gte: p.from, lte: p.to } } })
    ).map(toPayment);
    const [orders, restaurants] = await Promise.all([this.ordersByIds(payments.map((x) => x.orderId)), this.restaurants()]);
    return { ...this.empty(), payments, orders, restaurants };
  }

  async forPaymentsOverview(p: Period, restaurantId?: string): Promise<Dataset> {
    const [payments, restaurants] = await Promise.all([
      this.prisma.payment.findMany({ where: { ...(restaurantId ? { restaurantId } : {}), criadoEm: { gte: p.from, lte: p.to } } }).then((r) => r.map(toPayment)),
      this.restaurants(),
    ]);
    return { ...this.empty(), payments, restaurants };
  }

  async forStatement(restaurantId: string, p: Period): Promise<Dataset> {
    const repasseDesde = subDays(startOfDay(new Date()), 31);
    const payments = (
      await this.prisma.payment.findMany({
        where: {
          restaurantId,
          OR: [{ metodo: { in: ["pix_online", "cartao_online"] }, criadoEm: { gte: p.from, lte: p.to } }, { status: "pago", pagoEm: { gte: repasseDesde } }],
        },
      })
    ).map(toPayment);
    const [orders, restaurants] = await Promise.all([this.ordersByIds(payments.map((x) => x.orderId)), this.restaurants(restaurantId)]);
    return { ...this.empty(), payments, orders, restaurants };
  }

  async forSubscriptions(): Promise<Dataset> {
    const [restaurants, subscriptions, platform] = await Promise.all([
      this.restaurants(),
      this.prisma.subscription.findMany().then((r) => r.map(toSubscription)),
      this.platform(),
    ]);
    return { ...this.empty(), restaurants, subscriptions, platform };
  }

  async forRoi(p: Period, restaurantId?: string): Promise<Dataset> {
    const rid = restaurantId ? { restaurantId } : {};
    const [orders, adSpend, trackedLinks, restaurants] = await Promise.all([
      this.orders({ ...rid, criadoEm: { gte: p.from, lte: p.to }, utmCampaign: { not: null } }),
      this.prisma.adSpend.findMany({ where: { ...rid, inicio: { lte: p.to }, fim: { gte: p.from } } }).then((r) => r.map(toAdSpend)),
      this.links(restaurantId),
      this.restaurants(restaurantId),
    ]);
    return { ...this.empty(), orders, adSpend, trackedLinks, restaurants };
  }
}
