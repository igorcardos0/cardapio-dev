import { Controller, Get, Module, Param, Query } from "@nestjs/common";
import {
  funnelSteps, getCampaignRoi, getPaymentsOverview, getPixReport, getPlatformDashboard, getPlatformTracking, getReport, getRestaurantDashboard,
  getRestaurantsHealth, getRestaurantStatement, getSubscriptionsOverview, presetPeriod, type FunnelCounts, type Period,
} from "@cardapio/shared/analytics";
import { temRecurso, type PlanoId } from "@cardapio/shared/plans";
import { PrismaService } from "../prisma/prisma.service";
import { AuthUser, CurrentUser, RequiresFeature, Roles } from "../auth/auth.decorators";
import { scopedRid } from "../auth/scope";
import { badRequest } from "../common/errors";
import { qDate, qStr } from "../common/validation";
import { DatasetService } from "./dataset.service";

type Q = Record<string, unknown>;

function period(q: Q): Period {
  const def = presetPeriod("30d");
  const from = qDate(q.from) ?? def.from;
  const to = qDate(q.to) ?? (q.from ? new Date() : def.to);
  if (from.getTime() > to.getTime()) throw badRequest("`from` precisa ser anterior a `to`");
  return { from, to };
}

const ZERO: FunnelCounts = {
  landing_visita: 0, landing_clique_pedido: 0, visita_cardapio: 0, ver_produto: 0, add_sacola: 0, inicio_checkout: 0, pagamento_gerado: 0, pedido_pago: 0,
};

@Controller("analytics")
export class AnalyticsController {
  constructor(private ds: DatasetService, private prisma: PrismaService) {}

  private async hasFunnel(user: AuthUser, restaurantId?: string) {
    if (user.role === "admin") return true;
    const r = await this.prisma.restaurant.findUnique({ where: { id: restaurantId ?? user.restaurantId ?? "" }, select: { plano: true } });
    return !!r && temRecurso(r.plano as PlanoId, "funil_atribuicao");
  }

  /** getReport — sem 🔒funil_atribuicao (dono), os blocos de funil/atribuição voltam zerados */
  @Get("report")
  async report(@CurrentUser() u: AuthUser, @Query() q: Q) {
    const p = period(q);
    const restaurantId = scopedRid(u, qStr(q.restaurantId));
    const funil = await this.hasFunnel(u, restaurantId);
    const rep = getReport(await this.ds.forReport(p, restaurantId, { funnel: funil }), { ...p, restaurantId });
    if (funil) return rep;
    return {
      ...rep,
      funil: funnelSteps(ZERO),
      landingVsDireto: rep.landingVsDireto.map((l) => ({ ...l, visitas: 0, conversao: 0 })),
      firstVsLast: [],
      dispositivos: { mobile: 0, desktop: 0, tablet: 0 },
      tempoMedioCompra: 0,
    };
  }

  @Get("restaurant-dashboard/:rid")
  async restaurantDashboard(@Param("rid") rid: string) {
    return getRestaurantDashboard(await this.ds.forRestaurantDashboard(rid), rid);
  }

  @Roles("admin")
  @Get("platform-dashboard")
  async platformDashboard() {
    return getPlatformDashboard(await this.ds.forPlatformDashboard());
  }

  @Roles("admin")
  @Get("restaurants-health")
  async restaurantsHealth() {
    return getRestaurantsHealth(await this.ds.forRestaurantsHealth());
  }

  @Roles("admin")
  @Get("platform-tracking")
  async platformTracking(@Query() q: Q) {
    const p = period(q);
    const restaurantId = qStr(q.restaurantId);
    return getPlatformTracking(await this.ds.forReport(p, restaurantId), { ...p, restaurantId });
  }

  @Roles("admin")
  @Get("pix")
  async pix(@Query() q: Q) {
    const p = period(q);
    const restaurantId = qStr(q.restaurantId);
    return getPixReport(await this.ds.forPix(p, restaurantId), { ...p, restaurantId });
  }

  @Roles("admin")
  @Get("payments-overview")
  async paymentsOverview(@Query() q: Q) {
    const p = period(q);
    const restaurantId = qStr(q.restaurantId);
    return getPaymentsOverview(await this.ds.forPaymentsOverview(p, restaurantId), { ...p, restaurantId });
  }

  @Get("statement/:rid")
  async statement(@Param("rid") rid: string, @Query() q: Q) {
    const p = period(q);
    return getRestaurantStatement(await this.ds.forStatement(rid, p), rid, p);
  }

  @Roles("admin")
  @Get("subscriptions")
  async subscriptions() {
    return getSubscriptionsOverview(await this.ds.forSubscriptions());
  }

  @RequiresFeature("roi_campanhas")
  @Get("roi")
  async roi(@CurrentUser() u: AuthUser, @Query() q: Q) {
    const p = period(q);
    const restaurantId = scopedRid(u, qStr(q.restaurantId));
    const m = qStr(q.margem);
    let margem = m !== undefined ? Number(m) : undefined;
    if (margem !== undefined && (!Number.isFinite(margem) || margem < 0)) throw badRequest("margem inválida");
    if (margem !== undefined && margem > 1) margem = margem / 100; // aceita 35 ou 0.35
    return getCampaignRoi(await this.ds.forRoi(p, restaurantId), { ...p, restaurantId, margem });
  }
}

@Module({ providers: [DatasetService], controllers: [AnalyticsController] })
export class AnalyticsModule {}
