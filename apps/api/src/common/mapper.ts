import { Prisma } from "@prisma/client";
import type {
  ActivityLog, AdSpend, Category, Coupon, Customer, DeliveryZone, FunnelDaily, FunnelEvent, LandingPage, Order,
  OrderAttribution, Payment, PlatformSettings, Product, Restaurant, Subscription, TrackedLink, TrackingSession, User,
} from "@cardapio/shared/types";
import { impressaoDe, whatsappDe } from "@cardapio/shared/defaults";
import { segredosDe } from "./secrets";

/** Saída: Date → ISO string e null → chave removida (recursivo, inclusive dentro de JSONB). */
export function clean<T = unknown>(v: unknown): T {
  if (v === null || v === undefined) return undefined as T;
  if (v instanceof Date) return v.toISOString() as T;
  if (Array.isArray(v)) return v.map((x) => (x === null ? x : clean(x))) as T;
  if (typeof v === "object") {
    if (Prisma.Decimal.isDecimal(v)) return Number(v) as T;
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      if (val === null || val === undefined) continue;
      out[k] = clean(val);
    }
    return out as T;
  }
  return v as T;
}

const omit = <T>(v: Record<string, unknown>, keys: string[]): T => {
  const out = clean<Record<string, unknown>>(v);
  for (const k of keys) delete out[k];
  return out as T;
};

type Row = Record<string, any>;
/**
 * Restaurante para a resposta: `segredos` nunca sai; dele saem só os indicadores
 * `pagamento.mercadopago.tokenConfigurado`, `whatsappConfig.meta/evolution.tokenConfigurado` e `impressao.agenteConfigurado`.
 * `impressao` e `whatsappConfig` saem sempre completos (defaults do shared quando a coluna está vazia).
 */
export function toRestaurant(r: Row): Restaurant {
  const out = omit<Restaurant>(r, ["orderCounter", "segredos"]);
  const s = segredosDe(r);
  const pag = out.pagamento ?? ({} as Restaurant["pagamento"]);
  out.pagamento = { ...pag, provedor: pag.provedor ?? "mock", mercadopago: { ...(pag.mercadopago ?? {}), tokenConfigurado: !!s.mercadopagoAccessToken } };
  const w = whatsappDe(out);
  out.whatsappConfig = { ...w, meta: { ...(w.meta ?? {}), tokenConfigurado: !!s.metaToken }, evolution: { ...(w.evolution ?? {}), tokenConfigurado: !!s.evolutionApiKey } };
  out.impressao = { ...impressaoDe(out), agenteConfigurado: !!s.agenteTokenHash };
  return out;
}

/**
 * Visão pública (visitante do cardápio): sem dados cadastrais, impressoras, ids/URLs de integrações
 * nem modelos de mensagem. Mantém o que o cardápio usa (ex.: `whatsappConfig.modoPedido`).
 */
export function toPublicRestaurant(r: Restaurant): Restaurant {
  const out: Restaurant = { ...r };
  delete out.cadastro;
  delete out.impressao;
  if (out.whatsappConfig) {
    const { modoPedido, provedor } = out.whatsappConfig;
    out.whatsappConfig = { ...whatsappDe({}), modoPedido, provedor, notificarCliente: out.whatsappConfig.notificarCliente, notificarRestaurante: false };
    delete out.whatsappConfig.numeroNotificacao;
  }
  if (out.pagamento) {
    const mp = out.pagamento.mercadopago;
    out.pagamento = { ...out.pagamento, mercadopago: mp?.publicKey ? { publicKey: mp.publicKey, teste: mp.teste } : {} };
  }
  return clean<Restaurant>(out);
}
export const toOrder = (r: Row) => omit<Order>(r, ["origemCanal", "utmCampaign"]);
export const toPayment = (r: Row) => clean<Payment>(r);
export const toCategory = (r: Row) => clean<Category>(r);
export const toProduct = (r: Row) => clean<Product>(r);
export const toZone = (r: Row) => clean<DeliveryZone>(r);
export const toCustomer = (r: Row) => clean<Customer>(r);
export const toCoupon = (r: Row) => clean<Coupon>(r);
export const toLanding = (r: Row) => clean<LandingPage>(r);
export const toLink = (r: Row) => clean<TrackedLink>(r);
export const toSession = (r: Row) => clean<TrackingSession>(r);
export const toEvent = (r: Row) => clean<FunnelEvent>(r);
export const toFunnelDaily = (r: Row) => omit<FunnelDaily>(r, ["id"]);
export const toAttribution = (r: Row) => clean<OrderAttribution>(r);
export const toSubscription = (r: Row) => clean<Subscription>(r);
export const toActivity = (r: Row) => clean<ActivityLog>(r);
export const toAdSpend = (r: Row) => clean<AdSpend>(r);
export const toPlatform = (r: Row) => omit<PlatformSettings>(r, ["id"]);
export const toUser = (r: Row): User => clean<User>({ id: r.id, email: r.email, nome: r.nome, role: r.role, restaurantId: r.restaurantId });

/** Entrada: valor de domínio → coluna JSON (undefined some; null vira JsonNull). */
export const json = (v: unknown): Prisma.InputJsonValue => (v === undefined ? undefined : JSON.parse(JSON.stringify(v))) as Prisma.InputJsonValue;
export const jsonOrNull = (v: unknown) => (v === undefined || v === null ? Prisma.DbNull : json(v));
/** ISO → Date (aceita Date) */
export const toDate = (v: string | Date | undefined | null) => (v === undefined || v === null ? null : v instanceof Date ? v : new Date(v));

/** Domínio → colunas de Order (desnormaliza a origem) */
export function orderToRow(o: Order) {
  return {
    id: o.id,
    numero: o.numero,
    restaurantId: o.restaurantId,
    customerId: o.customerId,
    cliente: json(o.cliente),
    itens: json(o.itens),
    tipo: o.tipo,
    mesa: o.mesa ?? null,
    endereco: o.endereco ? json(o.endereco) : Prisma.DbNull,
    subtotal: o.subtotal,
    taxaEntrega: o.taxaEntrega,
    desconto: o.desconto,
    total: o.total,
    cupom: o.cupom ?? null,
    status: o.status,
    historico: json(o.historico),
    paymentId: o.paymentId,
    metodoPagamento: o.metodoPagamento,
    trocoPara: o.trocoPara ?? null,
    origem: json(o.origem),
    origemCanal: o.origem.origem,
    utmCampaign: o.origem.utm_campaign ?? null,
    criadoEm: new Date(o.criadoEm),
    observacao: o.observacao ?? null,
    aoVivo: !!o.aoVivo,
    canal: o.canal ?? "sistema",
    linkPagamento: o.linkPagamento ?? null,
  };
}

export function paymentToRow(p: Payment) {
  return {
    id: p.id,
    orderId: p.orderId,
    restaurantId: p.restaurantId,
    metodo: p.metodo,
    status: p.status,
    valor: p.valor,
    taxaPlataforma: p.taxaPlataforma,
    valorLiquido: p.valorLiquido,
    gateway: p.gateway,
    criadoEm: new Date(p.criadoEm),
    pagoEm: toDate(p.pagoEm),
    txid: p.txid ?? null,
    e2eId: p.e2eId ?? null,
    copiaECola: p.copiaECola ?? null,
    expiraEm: toDate(p.expiraEm),
    pixEventos: p.pixEventos ? json(p.pixEventos) : Prisma.DbNull,
    recuperadoPor: p.recuperadoPor ?? null,
    bandeira: p.bandeira ?? null,
    ultimos4: p.ultimos4 ?? null,
    parcelas: p.parcelas ?? null,
    conciliado: p.conciliado,
    qrCodeBase64: p.qrCodeBase64 ?? null,
    provedor: p.provedor ?? null,
    provedorId: p.provedorId ?? null,
    linkPagamento: p.linkPagamento ?? null,
  };
}

/** tira os indicadores derivados de `segredos` (não são persistidos nos JSONs) */
function semIndicadores(r: Restaurant) {
  const pagamento = { ...r.pagamento };
  if (pagamento.mercadopago) {
    const { tokenConfigurado: _t, ...mp } = pagamento.mercadopago;
    pagamento.mercadopago = mp;
  }
  let impressao = r.impressao;
  if (impressao) {
    const { agenteConfigurado: _a, ...rest } = impressao;
    impressao = rest;
  }
  let whatsappConfig = r.whatsappConfig;
  if (whatsappConfig) {
    whatsappConfig = { ...whatsappConfig };
    if (whatsappConfig.meta) {
      const { tokenConfigurado: _m, ...meta } = whatsappConfig.meta;
      whatsappConfig.meta = meta;
    }
    if (whatsappConfig.evolution) {
      const { tokenConfigurado: _e, ...evo } = whatsappConfig.evolution;
      whatsappConfig.evolution = evo;
    }
  }
  return { pagamento, impressao, whatsappConfig };
}

export function restaurantToRow(r: Restaurant) {
  const { pagamento, impressao, whatsappConfig } = semIndicadores(r);
  return {
    ...r,
    pagamento: json(pagamento),
    impressao: impressao ? json(impressao) : undefined,
    whatsappConfig: whatsappConfig ? json(whatsappConfig) : undefined,
    cadastro: r.cadastro ? json(r.cadastro) : undefined,
    onboarding: r.onboarding ? json(r.onboarding) : undefined,
    tema: json(r.tema),
    dono: json(r.dono),
    endereco: json(r.endereco),
    horarios: json(r.horarios),
    entrega: json(r.entrega),
    pixels: json(r.pixels ?? {}),
    dataCriacao: new Date(r.dataCriacao),
  };
}

export const round2 = (v: number) => Math.round(v * 100) / 100;
