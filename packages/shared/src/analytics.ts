import { differenceInCalendarDays, format, startOfDay, startOfMonth, subDays, subMonths } from "date-fns";
import { ORIGEM_LABEL } from "./tracking";
import type {
  AdSpend, Dispositivo, FunnelDaily, FunnelEvent, FunnelEventType, MetodoPagamento, Order, OrderAttribution, OrigemNormalizada,
  Payment, PlatformSettings, Restaurant, Subscription, TrackedLink, TrackingSession,
} from "./types";
import { METODO_LABEL } from "./labels";

/** Conjunto de dados sobre o qual os relatórios são calculados (a API monta a partir do banco) */
export interface Dataset {
  restaurants: Restaurant[];
  orders: Order[];
  payments: Payment[];
  attributions: OrderAttribution[];
  funnel: FunnelDaily[];
  events: FunnelEvent[];
  sessions: TrackingSession[];
  trackedLinks: TrackedLink[];
  subscriptions: Subscription[];
  platform: PlatformSettings;
  adSpend: AdSpend[];
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const clone = <T,>(v: T): T => v;

export interface Period {
  from: Date;
  to: Date;
}

export const isRevenue = (o: Order) => o.status !== "cancelado" && o.status !== "aguardando_pagamento";
const sum = <T>(arr: T[], f: (x: T) => number) => arr.reduce((s, x) => s + f(x), 0);
const inPeriod = (iso: string, p: Period) => iso >= p.from.toISOString() && iso <= p.to.toISOString();

export const FUNNEL_STEPS: { etapa: FunnelEventType; label: string }[] = [
  { etapa: "landing_visita", label: "Visitas na landing" },
  { etapa: "landing_clique_pedido", label: 'Cliques em "Fazer pedido"' },
  { etapa: "visita_cardapio", label: "Visitas no cardápio" },
  { etapa: "ver_produto", label: "Viram produto" },
  { etapa: "add_sacola", label: "Adicionaram à sacola" },
  { etapa: "inicio_checkout", label: "Iniciaram checkout" },
  { etapa: "pagamento_gerado", label: "Pagamento gerado (Pix/cartão)" },
  { etapa: "pedido_pago", label: "Pedidos pagos" },
];

export type FunnelCounts = Record<FunnelEventType, number>;
const emptyCounts = (): FunnelCounts => ({
  landing_visita: 0,
  landing_clique_pedido: 0,
  visita_cardapio: 0,
  ver_produto: 0,
  add_sacola: 0,
  inicio_checkout: 0,
  pagamento_gerado: 0,
  pedido_pago: 0,
});

/** soma funil histórico agregado + eventos crus ao vivo */
function funnelCounts(ds: Dataset, p: Period, restaurantId?: string, filter?: (origem: OrigemNormalizada, campanha?: string) => boolean): FunnelCounts {
  const c = emptyCounts();
  const fromDay = format(p.from, "yyyy-MM-dd");
  const toDay = format(p.to, "yyyy-MM-dd");
  for (const row of ds.funnel) {
    if (restaurantId && row.restaurantId !== restaurantId) continue;
    if (row.data < fromDay || row.data > toDay) continue;
    if (filter && !filter(row.origem, row.campanha)) continue;
    for (const k of Object.keys(c) as FunnelEventType[]) c[k] += row.counts[k];
  }
  const sessions = new Map(ds.sessions.map((s) => [s.sessionId, s]));
  for (const e of ds.events) {
    if (restaurantId && e.restaurantId !== restaurantId) continue;
    if (!inPeriod(e.em, p)) continue;
    const s = sessions.get(e.sessionId);
    if (filter && !filter(s?.origem ?? "direto", s?.utm_campaign)) continue;
    c[e.tipo]++;
  }
  return c;
}

export function funnelSteps(c: FunnelCounts) {
  const topo = c.landing_visita || c.visita_cardapio || 1;
  return FUNNEL_STEPS.map((s, i) => {
    const valor = c[s.etapa];
    const anterior = i > 0 ? c[FUNNEL_STEPS[i - 1]!.etapa] : valor;
    return { ...s, valor, pctTopo: valor / topo, conversaoEtapa: anterior ? valor / anterior : 0, queda: anterior ? 1 - valor / anterior : 0 };
  });
}

function heatmap(orders: Order[]) {
  const m = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const o of orders) {
    const dt = new Date(o.criadoEm);
    m[dt.getDay()]![dt.getHours()]!++;
  }
  return m;
}

function productRanking(orders: Order[]) {
  const map = new Map<string, { productId: string; nome: string; imagemUrl?: string; quantidade: number; receita: number }>();
  for (const o of orders)
    for (const it of o.itens) {
      const cur = map.get(it.productId) ?? { productId: it.productId, nome: it.nome, imagemUrl: it.imagemUrl, quantidade: 0, receita: 0 };
      cur.quantidade += it.quantidade;
      cur.receita = round2(cur.receita + it.precoUnitario * it.quantidade);
      map.set(it.productId, cur);
    }
  return [...map.values()].sort((a, b) => b.quantidade - a.quantidade);
}

function groupBy<K extends string>(orders: Order[], key: (o: Order) => K | undefined) {
  const map = new Map<K, Order[]>();
  for (const o of orders) {
    const k = key(o);
    if (k === undefined) continue;
    const arr = map.get(k);
    if (arr) arr.push(o);
    else map.set(k, [o]);
  }
  return map;
}

function dailySeries(orders: Order[], p: Period) {
  const days = Math.max(1, differenceInCalendarDays(p.to, p.from) + 1);
  const map = new Map<string, { data: string; label: string; faturamento: number; pedidos: number }>();
  for (let i = 0; i < days; i++) {
    const day = subDays(startOfDay(p.to), days - 1 - i);
    const k = format(day, "yyyy-MM-dd");
    map.set(k, { data: k, label: format(day, "dd/MM"), faturamento: 0, pedidos: 0 });
  }
  for (const o of orders) {
    const k = o.criadoEm.slice(0, 10);
    const local = format(new Date(o.criadoEm), "yyyy-MM-dd");
    const row = map.get(local) ?? map.get(k);
    if (!row) continue;
    row.pedidos++;
    row.faturamento = round2(row.faturamento + o.total);
  }
  return [...map.values()];
}

// ---------------------------------------------------------------------------
// Relatório (dono e admin)
// ---------------------------------------------------------------------------
export interface ReportOptions extends Period {
  restaurantId?: string;
}

export function getReport(ds: Dataset, opts: ReportOptions) {
  const p: Period = { from: opts.from, to: opts.to };
  const ordersAll = ds.orders.filter((o) => (!opts.restaurantId || o.restaurantId === opts.restaurantId) && inPeriod(o.criadoEm, p));
  const orders = ordersAll.filter(isRevenue);
  const cancelados = ordersAll.filter((o) => o.status === "cancelado" && !o.historico.some((h) => h.motivo === "Pagamento Pix expirado"));
  const len = p.to.getTime() - p.from.getTime();
  const prevP: Period = { from: new Date(p.from.getTime() - len), to: new Date(p.from.getTime() - 1) };
  const prev = ds.orders.filter((o) => (!opts.restaurantId || o.restaurantId === opts.restaurantId) && inPeriod(o.criadoEm, prevP) && isRevenue(o));
  const orderIds = new Set(orders.map((o) => o.id));
  const attrs = ds.attributions.filter((a) => orderIds.has(a.orderId));

  const faturamento = round2(sum(orders, (o) => o.total));
  const resumo = {
    faturamento,
    pedidos: orders.length,
    ticketMedio: orders.length ? round2(faturamento / orders.length) : 0,
    cancelados: cancelados.length,
    taxaCancelamento: ordersAll.length ? cancelados.length / (orders.length + cancelados.length || 1) : 0,
    faturamentoAnterior: round2(sum(prev, (o) => o.total)),
    pedidosAnterior: prev.length,
    descontos: round2(sum(orders, (o) => o.desconto)),
    taxasEntrega: round2(sum(orders, (o) => o.taxaEntrega)),
  };

  const porPagamento = [...groupBy(orders, (o) => o.metodoPagamento).entries()]
    .map(([metodo, os]) => ({ metodo, label: METODO_LABEL[metodo as MetodoPagamento], pedidos: os.length, valor: round2(sum(os, (o) => o.total)) }))
    .sort((a, b) => b.valor - a.valor);

  const porOrigem = [...groupBy(orders, (o) => o.origem.origem).entries()]
    .map(([origem, os]) => {
      const receita = round2(sum(os, (o) => o.total));
      return { origem, label: ORIGEM_LABEL[origem as OrigemNormalizada], pedidos: os.length, receita, ticket: os.length ? round2(receita / os.length) : 0, viaLanding: os.filter((o) => o.origem.passouLanding).length / os.length };
    })
    .sort((a, b) => b.receita - a.receita);

  const links = new Map(ds.trackedLinks.map((l) => [l.id, l]));
  const porCampanha = [...groupBy(orders, (o) => o.origem.utm_campaign).entries()]
    .map(([campanha, os]) => {
      const receita = round2(sum(os, (o) => o.total));
      const linkId = os.find((o) => o.origem.linkId)?.origem.linkId;
      return {
        campanha,
        origem: os[0]!.origem.origem,
        origemLabel: ORIGEM_LABEL[os[0]!.origem.origem],
        source: os[0]!.origem.utm_source,
        medium: os[0]!.origem.utm_medium,
        linkNome: linkId ? links.get(linkId)?.nome : undefined,
        pedidos: os.length,
        receita,
        ticket: round2(receita / os.length),
        viaLanding: os.filter((o) => o.origem.passouLanding).length / os.length,
      };
    })
    .sort((a, b) => b.receita - a.receita);

  const counts = funnelCounts(ds, p, opts.restaurantId);
  const funil = funnelSteps(counts);

  const comLanding = orders.filter((o) => o.origem.passouLanding);
  const semLanding = orders.filter((o) => !o.origem.passouLanding);
  const visitasDiretas = Math.max(1, counts.visita_cardapio - counts.landing_clique_pedido);
  const landingVsDireto = [
    { grupo: "Com landing", pedidos: comLanding.length, receita: round2(sum(comLanding, (o) => o.total)), ticket: comLanding.length ? round2(sum(comLanding, (o) => o.total) / comLanding.length) : 0, visitas: counts.landing_visita, conversao: counts.landing_visita ? comLanding.length / counts.landing_visita : 0 },
    { grupo: "Direto no cardápio", pedidos: semLanding.length, receita: round2(sum(semLanding, (o) => o.total)), ticket: semLanding.length ? round2(sum(semLanding, (o) => o.total) / semLanding.length) : 0, visitas: visitasDiretas, conversao: semLanding.length / visitasDiretas },
  ];

  const origens = Object.keys(ORIGEM_LABEL) as OrigemNormalizada[];
  const firstVsLast = origens
    .map((origem) => ({
      origem,
      label: ORIGEM_LABEL[origem],
      firstTouch: attrs.filter((a) => a.firstTouch.origem === origem).length,
      lastTouch: attrs.filter((a) => a.lastTouch.origem === origem).length,
    }))
    .filter((r) => r.firstTouch || r.lastTouch)
    .sort((a, b) => b.lastTouch - a.lastTouch);

  const dispositivos: Record<Dispositivo, number> = { mobile: 0, desktop: 0, tablet: 0 };
  for (const a of attrs) dispositivos[a.dispositivo]++;

  const ranking = productRanking(orders);
  const tempoMedioCompra = attrs.length ? Math.round(sum(attrs, (a) => Math.min(a.minutosAteCompra, 180)) / attrs.length) : 0;

  return clone({
    periodo: p,
    resumo,
    serie: dailySeries(orders, p),
    porPagamento,
    porOrigem,
    porCampanha,
    funil,
    landingVsDireto,
    firstVsLast,
    dispositivos,
    heatmap: heatmap(orders),
    topProdutos: ranking.slice(0, 10),
    bottomProdutos: ranking.slice(-5).reverse(),
    tempoMedioCompra,
  });
}
export type Report = ReturnType<typeof getReport>;

// ---------------------------------------------------------------------------
// Dashboard do dono
// ---------------------------------------------------------------------------
export function getRestaurantDashboard(ds: Dataset, restaurantId: string) {
  const now = new Date();
  const hoje = startOfDay(now).toISOString();
  const ontemIni = subDays(startOfDay(now), 1).toISOString();
  const ontemMesmaHora = subDays(now, 1).toISOString();
  const rOrders = ds.orders.filter((o) => o.restaurantId === restaurantId);
  const today = rOrders.filter((o) => o.criadoEm >= hoje);
  const yesterday = rOrders.filter((o) => o.criadoEm >= ontemIni && o.criadoEm < hoje);
  const yesterdaySoFar = yesterday.filter((o) => o.criadoEm <= ontemMesmaHora);
  const tRev = today.filter(isRevenue);
  const yRev = yesterdaySoFar.filter(isRevenue);
  const fat = round2(sum(tRev, (o) => o.total));
  const fatOntem = round2(sum(yRev, (o) => o.total));

  const porHora = Array.from({ length: 24 }, (_, h) => ({
    hora: `${String(h).padStart(2, "0")}h`,
    hoje: tRev.filter((o) => new Date(o.criadoEm).getHours() === h).length,
    ontem: yesterday.filter(isRevenue).filter((o) => new Date(o.criadoEm).getHours() === h).length,
  }));
  const last30 = rOrders.filter((o) => o.criadoEm >= subDays(now, 30).toISOString() && isRevenue(o));

  return clone({
    hoje: {
      pedidos: tRev.length,
      novos: today.filter((o) => o.status === "novo").length,
      emPreparo: today.filter((o) => o.status === "em_preparo").length,
      prontos: today.filter((o) => o.status === "pronto").length,
      emEntrega: today.filter((o) => o.status === "em_entrega").length,
      aguardandoPagamento: today.filter((o) => o.status === "aguardando_pagamento").length,
      faturamento: fat,
      ticketMedio: tRev.length ? round2(fat / tRev.length) : 0,
    },
    ontem: { pedidos: yRev.length, faturamento: fatOntem, ticketMedio: yRev.length ? round2(fatOntem / yRev.length) : 0, pedidosDiaTodo: yesterday.filter(isRevenue).length },
    variacaoFaturamento: fatOntem ? (fat - fatOntem) / fatOntem : 0,
    porHora,
    ultimos: [...today].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 8),
    maisVendidos: productRanking(last30).slice(0, 5),
  });
}

// ---------------------------------------------------------------------------
// Admin: dashboard global
// ---------------------------------------------------------------------------
export function getPlatformDashboard(ds: Dataset) {
  const now = new Date();
  const hoje = startOfDay(now).toISOString();
  const mes = startOfMonth(now).toISOString();
  const mesAnteriorIni = startOfMonth(subMonths(now, 1)).toISOString();
  const valid = ds.orders.filter(isRevenue);
  const today = valid.filter((o) => o.criadoEm >= hoje);
  const month = valid.filter((o) => o.criadoEm >= mes);
  // mesmo período do mês anterior (mês até hoje × mês anterior até o mesmo dia/hora)
  const mesAnteriorAte = subMonths(now, 1).toISOString();
  const lastMonth = valid.filter((o) => o.criadoEm >= mesAnteriorIni && o.criadoEm <= mesAnteriorAte);
  const paysMonth = ds.payments.filter((p) => p.criadoEm >= mes && p.status === "pago");
  const gmvMes = round2(sum(month, (o) => o.total));
  const subsAtivas = ds.subscriptions.filter((s) => s.status === "ativa" || s.status === "inadimplente");
  const mrr = round2(sum(subsAtivas, (s) => s.valor));

  const ini30 = subDays(startOfDay(now), 29);
  const porDia = Array.from({ length: 30 }, (_, i) => {
    const day = format(subDays(startOfDay(now), 29 - i), "yyyy-MM-dd");
    const row: Record<string, number | string> = { data: day, label: format(subDays(startOfDay(now), 29 - i), "dd/MM") };
    for (const r of ds.restaurants) row[r.id] = 0;
    return row;
  });
  const idx = new Map(porDia.map((r, i) => [r.data as string, i]));
  for (const o of valid) {
    if (o.criadoEm < ini30.toISOString()) continue;
    const i = idx.get(format(new Date(o.criadoEm), "yyyy-MM-dd"));
    if (i === undefined) continue;
    porDia[i]![o.restaurantId] = ((porDia[i]![o.restaurantId] as number) ?? 0) + 1;
  }

  const ranking = ds.restaurants
    .map((r) => {
      const os = month.filter((o) => o.restaurantId === r.id);
      return { restaurantId: r.id, nome: r.nome, slug: r.slug, logoUrl: r.logoUrl, cor: r.tema.primary, pedidos: os.length, gmv: round2(sum(os, (o) => o.total)) };
    })
    .sort((a, b) => b.gmv - a.gmv);

  return clone({
    restaurantes: {
      total: ds.restaurants.length,
      ativos: ds.restaurants.filter((r) => r.status === "ativo").length,
      trial: ds.restaurants.filter((r) => r.status === "trial").length,
      suspensos: ds.restaurants.filter((r) => r.status === "suspenso").length,
    },
    pedidosHoje: today.length,
    pedidosMes: month.length,
    pedidosMesAnterior: lastMonth.length,
    gmvHoje: round2(sum(today, (o) => o.total)),
    gmvMes,
    gmvMesAnterior: round2(sum(lastMonth, (o) => o.total)),
    mrr,
    receitaTaxasMes: round2(sum(paysMonth, (p) => p.taxaPlataforma)),
    ticketMedio: month.length ? round2(gmvMes / month.length) : 0,
    porDia,
    restaurantesCores: ds.restaurants.map((r) => ({ id: r.id, nome: r.nome, cor: r.tema.primary })),
    ranking,
    aoVivo: [...ds.orders].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)).slice(0, 10),
  });
}

/** tabela de restaurantes do admin com saúde */
export function getRestaurantsHealth(ds: Dataset) {
  const mes = startOfMonth(new Date()).toISOString();
  const lastByR = new Map<string, string>();
  for (const o of ds.orders) if ((lastByR.get(o.restaurantId) ?? "") < o.criadoEm) lastByR.set(o.restaurantId, o.criadoEm);
  return clone(
    ds.restaurants.map((r) => {
      const os = ds.orders.filter((o) => o.restaurantId === r.id && o.criadoEm >= mes && isRevenue(o));
      const ultimo = lastByR.get(r.id);
      const dias = ultimo ? differenceInCalendarDays(new Date(), new Date(ultimo)) : Infinity;
      const sub = ds.subscriptions.find((s) => s.restaurantId === r.id);
      return {
        restaurant: r,
        pedidosMes: os.length,
        gmvMes: round2(sum(os, (o) => o.total)),
        ultimaAtividade: ultimo,
        diasSemPedido: Number.isFinite(dias) ? dias : null,
        saude: (r.status === "suspenso" ? "suspenso" : !ultimo || dias >= 3 ? "alerta" : dias >= 1 ? "atencao" : "ok") as "ok" | "atencao" | "alerta" | "suspenso",
        assinatura: sub?.status,
      };
    }),
  );
}

// ---------------------------------------------------------------------------
// Admin: tracking consolidado
// ---------------------------------------------------------------------------
export function getPlatformTracking(ds: Dataset, opts: ReportOptions) {
  const base = getReport(ds, opts);
  const p: Period = { from: opts.from, to: opts.to };
  const restaurants = opts.restaurantId ? ds.restaurants.filter((r) => r.id === opts.restaurantId) : ds.restaurants;
  const porRestaurante = restaurants.map((r) => {
    const c = funnelCounts(ds, p, r.id);
    const os = ds.orders.filter((o) => o.restaurantId === r.id && inPeriod(o.criadoEm, p) && isRevenue(o));
    const viaLanding = os.filter((o) => o.origem.passouLanding).length;
    return {
      restaurantId: r.id,
      nome: r.nome,
      cor: r.tema.primary,
      landingVisitas: c.landing_visita,
      landingCliques: c.landing_clique_pedido,
      ctrLanding: c.landing_visita ? c.landing_clique_pedido / c.landing_visita : 0,
      visitasCardapio: c.visita_cardapio,
      pedidos: os.length,
      pedidosViaLanding: viaLanding,
      conversaoLanding: c.landing_visita ? viaLanding / c.landing_visita : 0,
      conversaoGeral: c.visita_cardapio ? os.length / c.visita_cardapio : 0,
      gmv: round2(sum(os, (o) => o.total)),
    };
  });
  const topLinks = ds.trackedLinks
    .filter((l) => !opts.restaurantId || l.restaurantId === opts.restaurantId)
    .map((l) => ({ ...l, restaurantNome: ds.restaurants.find((r) => r.id === l.restaurantId)?.nome ?? "", conversao: l.cliques ? l.pedidos / l.cliques : 0 }))
    .sort((a, b) => b.receita - a.receita)
    .slice(0, 12);
  return clone({ ...base, porRestaurante, topLinks });
}

// ---------------------------------------------------------------------------
// Admin: Pix trackeado
// ---------------------------------------------------------------------------
export function getPixReport(ds: Dataset, opts: ReportOptions) {
  const p: Period = { from: opts.from, to: opts.to };
  const orders = new Map(ds.orders.map((o) => [o.id, o]));
  const rest = new Map(ds.restaurants.map((r) => [r.id, r]));
  const pix = ds.payments
    .filter((x) => x.metodo === "pix_online" && (!opts.restaurantId || x.restaurantId === opts.restaurantId) && inPeriod(x.criadoEm, p))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const pagos = pix.filter((x) => x.status === "pago" || x.status === "estornado");
  const expirados = pix.filter((x) => x.status === "expirado");
  const tempos = pagos.map((x) => (new Date(x.pagoEm ?? x.criadoEm).getTime() - new Date(x.criadoEm).getTime()) / 1000).filter((t) => t >= 0);
  const porHora = Array.from({ length: 24 }, (_, h) => ({ hora: `${String(h).padStart(2, "0")}h`, gerados: 0, pagos: 0, expirados: 0 }));
  for (const x of pix) {
    const h = new Date(x.criadoEm).getHours();
    porHora[h]!.gerados++;
    if (x.status === "pago" || x.status === "estornado") porHora[h]!.pagos++;
    if (x.status === "expirado") porHora[h]!.expirados++;
  }
  const cobrancas = pix.map((x) => {
    const o = orders.get(x.orderId);
    const r = rest.get(x.restaurantId);
    return {
      payment: x,
      orderNumero: o?.numero,
      orderId: o?.id,
      orderStatus: o?.status,
      origem: o?.origem,
      cliente: o?.cliente.nome,
      restaurantNome: r?.nome ?? "",
      restaurantCor: r?.tema.primary ?? "#999",
      segundosAtePagar: x.pagoEm ? Math.round((new Date(x.pagoEm).getTime() - new Date(x.criadoEm).getTime()) / 1000) : null,
    };
  });
  return clone({
    totais: {
      gerados: pix.length,
      pagos: pagos.length,
      expirados: expirados.length,
      pendentes: pix.filter((x) => x.status === "pendente").length,
      conversao: pix.length ? pagos.length / pix.length : 0,
      valorPago: round2(sum(pagos, (x) => x.valor)),
      tempoMedioSegundos: tempos.length ? Math.round(sum(tempos, (t) => t) / tempos.length) : 0,
      expiradosRecuperados: expirados.filter((x) => x.recuperadoPor).length,
    },
    porHora,
    cobrancas,
  });
}

// ---------------------------------------------------------------------------
// Pagamentos consolidados
// ---------------------------------------------------------------------------
export function getPaymentsOverview(ds: Dataset, opts: ReportOptions) {
  const p: Period = { from: opts.from, to: opts.to };
  const pays = ds.payments.filter((x) => (!opts.restaurantId || x.restaurantId === opts.restaurantId) && inPeriod(x.criadoEm, p));
  const by = <K extends string>(f: (x: Payment) => K) => {
    const m = new Map<K, Payment[]>();
    for (const x of pays) {
      const k = f(x);
      m.set(k, [...(m.get(k) ?? []), x]);
    }
    return m;
  };
  const porMetodo = [...by((x) => x.metodo).entries()].map(([metodo, xs]) => ({
    metodo,
    label: METODO_LABEL[metodo],
    quantidade: xs.length,
    valor: round2(sum(xs.filter((x) => x.status === "pago"), (x) => x.valor)),
    taxas: round2(sum(xs, (x) => x.taxaPlataforma)),
  }));
  const porStatus = [...by((x) => x.status).entries()].map(([status, xs]) => ({ status, quantidade: xs.length, valor: round2(sum(xs, (x) => x.valor)) }));
  const porRestaurante = ds.restaurants
    .filter((r) => !opts.restaurantId || r.id === opts.restaurantId)
    .map((r) => {
      const xs = pays.filter((x) => x.restaurantId === r.id);
      const pagos = xs.filter((x) => x.status === "pago");
      const online = pagos.filter((x) => x.metodo === "pix_online" || x.metodo === "cartao_online");
      return {
        restaurantId: r.id,
        nome: r.nome,
        cor: r.tema.primary,
        valorPago: round2(sum(pagos, (x) => x.valor)),
        online: round2(sum(online, (x) => x.valor)),
        taxas: round2(sum(xs, (x) => x.taxaPlataforma)),
        liquido: round2(sum(online, (x) => x.valorLiquido)),
        estornos: xs.filter((x) => x.status === "estornado").length,
      };
    })
    .sort((a, b) => b.valorPago - a.valorPago);
  const pagos = pays.filter((x) => x.status === "pago");
  return clone({
    totais: {
      transacionado: round2(sum(pagos, (x) => x.valor)),
      online: round2(sum(pagos.filter((x) => x.metodo === "pix_online" || x.metodo === "cartao_online"), (x) => x.valor)),
      taxas: round2(sum(pays, (x) => x.taxaPlataforma)),
      estornos: pays.filter((x) => x.status === "estornado").length,
      valorEstornado: round2(sum(pays.filter((x) => x.status === "estornado"), (x) => x.valor)),
    },
    porMetodo,
    porStatus,
    porRestaurante,
  });
}

/** extrato do restaurante + previsão de repasse (D+1 para Pix, D+30 para cartão — mock) */
export function getRestaurantStatement(ds: Dataset, restaurantId: string, opts: Period) {
  const online = ds.payments
    .filter((x) => x.restaurantId === restaurantId && (x.metodo === "pix_online" || x.metodo === "cartao_online") && inPeriod(x.criadoEm, opts))
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const orders = new Map(ds.orders.map((o) => [o.id, o]));
  const pagos = online.filter((x) => x.status === "pago");
  const now = Date.now();
  const previsao = Array.from({ length: 7 }, (_, i) => {
    const dia = startOfDay(new Date(now + i * 86400_000));
    const label = i === 0 ? "Hoje" : i === 1 ? "Amanhã" : format(dia, "dd/MM");
    return { dia: dia.toISOString(), label, valor: 0 };
  });
  for (const x of ds.payments) {
    if (x.restaurantId !== restaurantId || x.status !== "pago" || !x.pagoEm) continue;
    const prazo = x.metodo === "pix_online" ? 1 : x.metodo === "cartao_online" ? 30 : -1;
    if (prazo < 0) continue;
    const repasse = startOfDay(new Date(new Date(x.pagoEm).getTime() + prazo * 86400_000));
    const i = differenceInCalendarDays(repasse, new Date(now));
    if (i >= 0 && i < 7) previsao[i]!.valor = round2(previsao[i]!.valor + x.valorLiquido);
  }
  return clone({
    totais: {
      bruto: round2(sum(pagos, (x) => x.valor)),
      taxas: round2(sum(pagos, (x) => x.taxaPlataforma)),
      liquido: round2(sum(pagos, (x) => x.valorLiquido)),
      pendente: round2(sum(online.filter((x) => x.status === "pendente"), (x) => x.valor)),
    },
    lancamentos: online.slice(0, 300).map((x) => ({ payment: x, orderNumero: orders.get(x.orderId)?.numero, cliente: orders.get(x.orderId)?.cliente.nome })),
    previsao,
  });
}

// ---------------------------------------------------------------------------
// Assinaturas
// ---------------------------------------------------------------------------
export function getSubscriptionsOverview(ds: Dataset) {
  const rest = new Map<string, Restaurant>(ds.restaurants.map((r) => [r.id, r]));
  const subs = ds.subscriptions.map((s) => ({ ...s, restaurant: rest.get(s.restaurantId) }));
  const pagantes = subs.filter((s) => s.status === "ativa" || s.status === "inadimplente");
  const mrr = round2(sum(pagantes, (s) => s.valor));
  const trials = subs.filter((s) => s.status === "trial");
  const canceladasMes = subs.filter((s) => s.status === "cancelada").length;
  const inadimplentes = subs.filter((s) => s.status === "inadimplente");
  const previsao = Array.from({ length: 6 }, (_, i) => {
    const mes = subMonths(new Date(), -i);
    return { mes: format(mes, "MM/yyyy"), mrr: round2(mrr + trials.length * ds.platform.precos.profissional * 0.6 * Math.min(1, i) + i * ds.platform.precos.profissional * 0.8) };
  });
  return clone({
    mrr,
    arr: round2(mrr * 12),
    pagantes: pagantes.length,
    trials: trials.length,
    inadimplentes: inadimplentes.length,
    valorEmAberto: round2(sum(inadimplentes.flatMap((s) => s.faturas.filter((f) => f.status !== "paga")), (f) => f.valor)),
    churnMes: subs.length ? canceladasMes / subs.length : 0,
    previsao,
    assinaturas: subs,
  });
}

/** períodos prontos para seletores */
export function presetPeriod(preset: "hoje" | "7d" | "30d" | "90d" | "mes"): Period {
  const now = new Date();
  const to = now;
  switch (preset) {
    case "hoje":
      return { from: startOfDay(now), to };
    case "7d":
      return { from: subDays(startOfDay(now), 6), to };
    case "30d":
      return { from: subDays(startOfDay(now), 29), to };
    case "90d":
      return { from: subDays(startOfDay(now), 89), to };
    case "mes":
      return { from: startOfMonth(now), to };
  }
}


// ---------------------------------------------------------------------------
// Premium: ROI por campanha (investimento × vendas atribuídas)
// ---------------------------------------------------------------------------
export interface RoiOptions extends ReportOptions {
  /** margem de contribuição média do restaurante (0.35 = 35%) para estimar o lucro */
  margem?: number;
}

export function getCampaignRoi(ds: Dataset, opts: RoiOptions) {
  const p: Period = { from: opts.from, to: opts.to };
  const margem = opts.margem ?? 0.35;
  const fromMs = p.from.getTime();
  const toMs = p.to.getTime();
  // investimento proporcional aos dias do período
  const invest = new Map<string, { valor: number; plataforma: AdSpend["plataforma"] }>();
  for (const a of ds.adSpend) {
    if (opts.restaurantId && a.restaurantId !== opts.restaurantId) continue;
    const ini = new Date(a.inicio).getTime();
    const fim = new Date(a.fim).getTime();
    const overlap = Math.min(fim, toMs) - Math.max(ini, fromMs);
    if (overlap <= 0) continue;
    const frac = overlap / Math.max(1, fim - ini);
    const cur = invest.get(a.campanha) ?? { valor: 0, plataforma: a.plataforma };
    cur.valor += a.valor * frac;
    invest.set(a.campanha, cur);
  }
  const orders = ds.orders.filter((o) => (!opts.restaurantId || o.restaurantId === opts.restaurantId) && inPeriod(o.criadoEm, p) && isRevenue(o) && o.origem.utm_campaign);
  const byCamp = new Map<string, Order[]>();
  for (const o of orders) {
    const k = o.origem.utm_campaign!;
    byCamp.set(k, [...(byCamp.get(k) ?? []), o]);
  }
  const links = ds.trackedLinks.filter((l) => !opts.restaurantId || l.restaurantId === opts.restaurantId);
  const campanhas = new Set([...invest.keys(), ...byCamp.keys()]);
  const linhas = [...campanhas]
    .map((campanha) => {
      const os = byCamp.get(campanha) ?? [];
      const receita = round2(sum(os, (o) => o.total));
      const inv = round2(invest.get(campanha)?.valor ?? 0);
      const link = links.find((l) => l.utm_campaign === campanha);
      return {
        campanha,
        linkNome: link?.nome,
        origem: os[0]?.origem.origem,
        origemLabel: os[0] ? ORIGEM_LABEL[os[0].origem.origem] : undefined,
        plataforma: invest.get(campanha)?.plataforma,
        investimento: inv,
        pedidos: os.length,
        receita,
        ticket: os.length ? round2(receita / os.length) : 0,
        cpa: os.length && inv ? round2(inv / os.length) : null,
        roas: inv ? round2(receita / inv) : null,
        lucro: round2(receita * margem - inv),
        pago: inv > 0,
      };
    })
    .filter((l) => l.pago || l.pedidos > 0)
    .sort((a, b) => b.investimento - a.investimento || b.receita - a.receita);
  const pagas = linhas.filter((l) => l.pago);
  const investimento = round2(sum(pagas, (l) => l.investimento));
  const receitaPaga = round2(sum(pagas, (l) => l.receita));
  const pedidosPagos = sum(pagas, (l) => l.pedidos);
  return {
    margem,
    totais: {
      investimento,
      receita: receitaPaga,
      pedidos: pedidosPagos,
      roas: investimento ? round2(receitaPaga / investimento) : 0,
      cpa: pedidosPagos ? round2(investimento / pedidosPagos) : 0,
      lucro: round2(receitaPaga * margem - investimento),
    },
    linhas,
  };
}
export type CampaignRoi = ReturnType<typeof getCampaignRoi>;
