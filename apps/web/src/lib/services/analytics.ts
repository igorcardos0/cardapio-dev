/**
 * Relatórios: calculados na API com as mesmas funções puras de `@cardapio/shared/analytics`.
 * Aqui só ficam as chamadas HTTP e os utilitários locais (períodos, funil).
 */
import type * as A from "@cardapio/shared/analytics";
import { api, seg } from "@/lib/api";

export { presetPeriod, FUNNEL_STEPS, funnelSteps, isRevenue } from "@cardapio/shared/analytics";
export type { Period, ReportOptions, FunnelCounts, Report, CampaignRoi, RoiOptions } from "@cardapio/shared/analytics";

type Period = A.Period;
type ReportOptions = A.ReportOptions;

/** a API devolve datas em ISO; o `periodo` volta a ser Date como no tipo de domínio */
type WithPeriodo = { periodo: { from: Date | string; to: Date | string } };
function revivePeriodo<T extends WithPeriodo>(r: T): T {
  return { ...r, periodo: { from: new Date(r.periodo.from), to: new Date(r.periodo.to) } };
}

const periodQuery = (o: Partial<ReportOptions>) => ({ restaurantId: o.restaurantId, from: o.from, to: o.to });

export async function getReport(opts: ReportOptions): Promise<A.Report> {
  return revivePeriodo(await api<A.Report>("/analytics/report", { query: periodQuery(opts) }));
}

export async function getRestaurantDashboard(restaurantId: string): Promise<ReturnType<typeof A.getRestaurantDashboard>> {
  return api(`/analytics/restaurant-dashboard/${seg(restaurantId)}`);
}

export async function getPlatformDashboard(): Promise<ReturnType<typeof A.getPlatformDashboard>> {
  return api("/analytics/platform-dashboard");
}

export async function getRestaurantsHealth(): Promise<ReturnType<typeof A.getRestaurantsHealth>> {
  return api("/analytics/restaurants-health");
}

export async function getPlatformTracking(opts: ReportOptions): Promise<ReturnType<typeof A.getPlatformTracking>> {
  return api("/analytics/platform-tracking", { query: periodQuery(opts) });
}

export async function getPixReport(opts: ReportOptions): Promise<ReturnType<typeof A.getPixReport>> {
  return api("/analytics/pix", { query: periodQuery(opts) });
}

export async function getPaymentsOverview(opts: ReportOptions): Promise<ReturnType<typeof A.getPaymentsOverview>> {
  return api("/analytics/payments-overview", { query: periodQuery(opts) });
}

export async function getRestaurantStatement(restaurantId: string, opts: Period): Promise<ReturnType<typeof A.getRestaurantStatement>> {
  return api(`/analytics/statement/${seg(restaurantId)}`, { query: { from: opts.from, to: opts.to } });
}

export async function getSubscriptionsOverview(): Promise<ReturnType<typeof A.getSubscriptionsOverview>> {
  return api("/analytics/subscriptions");
}

/** Premium: ROI por campanha (investimento × receita atribuída) */
export async function getCampaignRoi(opts: A.RoiOptions): Promise<A.CampaignRoi> {
  return api("/analytics/roi", { query: { ...periodQuery(opts), margem: opts.margem } });
}
