/**
 * Gerador determinístico de dados de exemplo.
 * - Entidades editáveis (restaurantes, cardápio, clientes, links...) e pedidos de HOJE vão para a store persistida.
 * - O histórico (pedidos/pagamentos/atribuições dos dias anteriores + funil agregado) é regenerado em memória
 *   a partir do mesmo `seedAt`, para não estourar o limite do localStorage.
 */
import { addDays, startOfDay, subDays, subMonths, format, getDay } from "date-fns";
import type {
  ActivityLog,
  AdSpend,
  AddonGroup,
  Category,
  Coupon,
  Customer,
  DeliveryZone,
  Dispositivo,
  FunnelDaily,
  FunnelEventType,
  Horario,
  Invoice,
  LandingPage,
  MetodoPagamento,
  Order,
  OrderAttribution,
  OrderItem,
  OrigemNormalizada,
  Payment,
  PlatformSettings,
  Product,
  Restaurant,
  StatusHistorico,
  StatusPedido,
  Subscription,
  TrackedLink,
  TipoPedido,
} from "./types";
import { BAIRROS_INDAIATUBA, CATALOG, NOMES, RUAS, SOBRENOMES, img, type CatalogRestaurant } from "./catalog";
import { chance, hashString, hexId, int, mulberry32, pick, weighted, type Rng } from "./random";
import { e2eIdFrom, pixCopiaECola } from "./pix";
import { iniciais } from "./format";
import { logoSvgDataUrl } from "./theme";
import { PLANOS, type PlanoId } from "./plans";

export const SEED = 20261101;
export const DB_VERSION = 5;
export const DIAS_HISTORICO = 90;

export const PLATFORM_DEFAULT: PlatformSettings = {
  nome: "Cardápio Pro",
  taxaTransacao: 1.99,
  precos: { basico: PLANOS.basico.preco, profissional: PLANOS.profissional.preco, premium: PLANOS.premium.preco },
  diasTrial: 14,
};

export interface DbData {
  version: number;
  seedAt: number;
  platform: PlatformSettings;
  restaurants: Restaurant[];
  categories: Category[];
  products: Product[];
  zones: DeliveryZone[];
  customers: Customer[];
  coupons: Coupon[];
  landingPages: LandingPage[];
  trackedLinks: TrackedLink[];
  subscriptions: Subscription[];
  activity: ActivityLog[];
  orders: Order[];
  payments: Payment[];
  attributions: OrderAttribution[];
  sessions: import("./types").TrackingSession[];
  events: import("./types").FunnelEvent[];
  counters: Record<string, number>;
  adSpend: AdSpend[];
}

export interface History {
  orders: Order[];
  payments: Payment[];
  attributions: OrderAttribution[];
  funnel: FunnelDaily[];
}

// ---------------------------------------------------------------------------
// Catálogo → entidades (também usado pelo wizard "começar com cardápio de exemplo")
// ---------------------------------------------------------------------------
export function catalogToEntities(restaurantId: string, cat: CatalogRestaurant) {
  const categories: Category[] = [];
  const products: Product[] = [];
  let pi = 0;
  cat.categorias.forEach((c, ci) => {
    const categoryId = `${restaurantId}_cat${ci + 1}`;
    categories.push({ id: categoryId, restaurantId, nome: c.nome, icone: c.icone, ordem: ci, ativa: true });
    c.produtos.forEach((p, i) => {
      pi++;
      const grupos: AddonGroup[] = (p.grupos ?? []).map((gr, gi) => ({
        ...gr,
        id: `${restaurantId}_p${pi}_g${gi}`,
        opcoes: gr.opcoes.map((o, oi) => ({ ...o, id: `${restaurantId}_p${pi}_g${gi}_o${oi}` })),
      }));
      products.push({
        id: `${restaurantId}_p${pi}`,
        restaurantId,
        categoryId,
        nome: p.nome,
        descricao: p.descricao,
        preco: p.preco,
        precoPromocional: p.promo,
        imagemUrl: img(p.img),
        selos: p.selos ?? [],
        disponivel: true,
        destaque: !!p.destaque,
        ordem: i,
        grupos,
      });
    });
  });
  return { categories, products };
}

function horariosFor(slug: string): Horario[] {
  const all = (abre: string, fecha: string, fechados: number[] = []): Horario[] =>
    ([0, 1, 2, 3, 4, 5, 6] as const).map((dia) => ({ dia, aberto: !fechados.includes(dia), abre, fecha }));
  switch (slug) {
    case "brasa-burger":
      return all("11:00", "23:30");
    case "sakura-sushi":
      return all("18:00", "23:30", [1]);
    case "nonna-pizzaria":
      return all("18:00", "00:00");
    case "acai-da-praia":
      return all("10:00", "22:00");
    case "marmita-fit":
      return all("10:30", "15:00", [0]);
    case "padaria-pao-quente":
      return all("06:30", "20:00");
    default:
      return all("11:00", "23:00");
  }
}

/** janelas de pedidos [inícioHora, fimHora, peso] */
const JANELAS: Record<string, [number, number, number][]> = {
  "brasa-burger": [[11.5, 14, 0.36], [14, 18.5, 0.06], [18.5, 22.5, 0.52], [22.5, 23.4, 0.06]],
  "sakura-sushi": [[18.2, 18.5, 0.04], [18.5, 22.5, 0.82], [22.5, 23.4, 0.14]],
  "nonna-pizzaria": [[18.2, 18.5, 0.04], [18.5, 22.5, 0.78], [22.5, 23.9, 0.18]],
  "acai-da-praia": [[10, 13, 0.12], [13, 18, 0.44], [18, 21.9, 0.44]],
  "marmita-fit": [[10.5, 11, 0.06], [11, 13.5, 0.82], [13.5, 14.9, 0.12]],
  "padaria-pao-quente": [[6.5, 9.5, 0.55], [9.5, 15, 0.15], [15, 19.8, 0.3]],
};

const DIA_FATOR = [1.15, 0.72, 0.85, 0.9, 1.0, 1.35, 1.45]; // dom..sáb

const ORIGENS: readonly (readonly [OrigemNormalizada, number])[] = [
  ["instagram", 30],
  ["whatsapp", 17],
  ["google", 14],
  ["facebook", 10],
  ["direto", 12],
  ["site_proprio", 6],
  ["tiktok", 6],
  ["qr_mesa", 5],
];

interface LinkTemplate {
  nome: string;
  destino: "landing" | "cardapio" | "produto";
  preset: string;
  source: string;
  medium: string;
  campaign: string;
  content?: string;
  origem: OrigemNormalizada;
  productNome?: string;
}

function linkTemplates(c: CatalogRestaurant): LinkTemplate[] {
  if (c.slug === "brasa-burger") {
    return [
      { nome: "Insta – Combo Casal – Nov", destino: "landing", preset: "instagram_stories", source: "instagram", medium: "stories", campaign: "combo_casal", content: "insta_stories_combo_casal", origem: "instagram" },
      { nome: "Insta Feed – Smash Duplo", destino: "landing", preset: "instagram_feed", source: "instagram", medium: "feed", campaign: "smash_duplo", content: "insta_feed_smash", origem: "instagram" },
      { nome: "Google – hamburguer indaiatuba", destino: "cardapio", preset: "google_ads", source: "google", medium: "cpc", campaign: "google_hamburguer_indaiatuba", origem: "google" },
      { nome: "WhatsApp – Lista VIP", destino: "cardapio", preset: "whatsapp", source: "whatsapp", medium: "broadcast", campaign: "whatsapp_lista_vip", origem: "whatsapp" },
      { nome: "Facebook Ads – Brasa Bacon", destino: "produto", preset: "facebook_ads", source: "facebook", medium: "paid_social", campaign: "brasa_bacon_promo", origem: "facebook", productNome: "Brasa Bacon" },
      { nome: "TikTok – Smash ASMR", destino: "landing", preset: "tiktok", source: "tiktok", medium: "paid_social", campaign: "smash_asmr", origem: "tiktok" },
      { nome: "Site próprio – botão Pedir", destino: "cardapio", preset: "site_proprio", source: "site", medium: "referral", campaign: "site_botao_pedir", origem: "site_proprio" },
      { nome: "QR de mesa – Balcão", destino: "cardapio", preset: "qr_mesa", source: "qrcode", medium: "offline", campaign: "qr_mesa_balcao", origem: "qr_mesa" },
    ];
  }
  const tag = c.slug.split("-")[0]!;
  const destaque = c.categorias[0]!.produtos[0]!.nome;
  const base: LinkTemplate[] = [
    { nome: `Insta Stories – ${destaque}`, destino: "landing", preset: "instagram_stories", source: "instagram", medium: "stories", campaign: `insta_stories_${tag}`, origem: "instagram" },
    { nome: "Bio do Instagram", destino: "landing", preset: "instagram_feed", source: "instagram", medium: "bio", campaign: "bio_instagram", origem: "instagram" },
    { nome: `Google – ${c.segmento} indaiatuba`, destino: "cardapio", preset: "google_ads", source: "google", medium: "cpc", campaign: `google_${c.segmento}_indaiatuba`, origem: "google" },
    { nome: "WhatsApp – Lista VIP", destino: "cardapio", preset: "whatsapp", source: "whatsapp", medium: "broadcast", campaign: "whatsapp_lista_vip", origem: "whatsapp" },
    { nome: `Facebook Ads – ${tag}`, destino: "landing", preset: "facebook_ads", source: "facebook", medium: "paid_social", campaign: `facebook_${tag}_conversao`, origem: "facebook" },
    { nome: `TikTok – ${tag}`, destino: "landing", preset: "tiktok", source: "tiktok", medium: "paid_social", campaign: `tiktok_${tag}`, origem: "tiktok" },
  ];
  const n = { sakura: 6, nonna: 5, acai: 6, marmita: 4, padaria: 4 }[tag] ?? 5;
  return base.slice(0, n);
}

function hourToDate(day: Date, h: number) {
  const d = new Date(day);
  d.setHours(Math.floor(h) % 24, Math.floor((h % 1) * 60), 0, 0);
  return d;
}

const pad = (n: number, l = 2) => String(n).padStart(l, "0");

function sampleHour(r: Rng, slug: string) {
  const janelas = JANELAS[slug] ?? JANELAS["brasa-burger"]!;
  const [a, b] = weighted(r, janelas.map((j) => [[j[0], j[1]] as const, j[2]] as const));
  return a + r() * (b - a);
}

const statusPorIdade = (min: number, tipo: TipoPedido): StatusPedido => {
  if (min < 4) return "novo";
  if (min < 18) return "em_preparo";
  if (min < 26) return "pronto";
  if (tipo !== "entrega") return min < 40 ? "pronto" : "concluido";
  if (min < 50) return "em_entrega";
  return "concluido";
};

const FLUXO: StatusPedido[] = ["novo", "em_preparo", "pronto", "em_entrega", "concluido"];

function buildHistorico(criado: number, status: StatusPedido, tipo: TipoPedido, r: Rng, pixPendente: boolean): StatusHistorico[] {
  const h: StatusHistorico[] = [];
  let t = criado;
  if (pixPendente) {
    h.push({ status: "aguardando_pagamento", em: new Date(t).toISOString() });
    t += int(r, 40, 300) * 1000;
  }
  if (status === "aguardando_pagamento") return h;
  const fluxo = tipo === "entrega" ? FLUXO : FLUXO.filter((s) => s !== "em_entrega");
  const alvo = status === "cancelado" ? fluxo[int(r, 0, 1)]! : status;
  const gaps: Record<string, [number, number]> = { novo: [1, 4], em_preparo: [12, 22], pronto: [2, 8], em_entrega: [12, 28] };
  for (const s of fluxo) {
    h.push({ status: s, em: new Date(t).toISOString() });
    if (s === alvo) break;
    const [a, b] = gaps[s] ?? [3, 6];
    t += int(r, a, b) * 60_000;
  }
  if (status === "cancelado") {
    t += int(r, 2, 10) * 60_000;
    h.push({ status: "cancelado", em: new Date(t).toISOString(), motivo: pick(r, ["Cliente desistiu", "Endereço fora da área", "Produto em falta", "Cliente não atendeu", "Pedido duplicado"]) });
  }
  return h;
}

type Bandeira = "Visa" | "Mastercard" | "Elo" | "Amex" | "Hipercard";

// ---------------------------------------------------------------------------
// Geração completa
// ---------------------------------------------------------------------------
export interface GeneratedAll {
  data: DbData;
  history: History;
}

export function generateAll(seedAt: number): GeneratedAll {
  const now = seedAt;
  const today = startOfDay(new Date(now));
  const platform = { ...PLATFORM_DEFAULT };

  const restaurants: Restaurant[] = [];
  const categories: Category[] = [];
  const products: Product[] = [];
  const zones: DeliveryZone[] = [];
  const customers: Customer[] = [];
  const coupons: Coupon[] = [];
  const landingPages: LandingPage[] = [];
  const trackedLinks: TrackedLink[] = [];
  const subscriptions: Subscription[] = [];
  const activity: ActivityLog[] = [];
  const counters: Record<string, number> = {};
  const adSpend: AdSpend[] = [];
  const PLANO_SEED: Record<string, PlanoId> = {
    "brasa-burger": "premium",
    "sakura-sushi": "profissional",
    "nonna-pizzaria": "profissional",
    "acai-da-praia": "basico",
    "marmita-fit": "basico",
    "padaria-pao-quente": "profissional",
  };

  const allOrders: Order[] = [];
  const allPayments: Payment[] = [];
  const allAttr: OrderAttribution[] = [];
  const funnel: FunnelDaily[] = [];

  const mesesCriacao: Record<string, number> = {
    "brasa-burger": 14,
    "sakura-sushi": 10,
    "nonna-pizzaria": 18,
    "acai-da-praia": 8,
    "marmita-fit": 5,
    "padaria-pao-quente": 0,
  };

  CATALOG.forEach((c, idx) => {
    const rid = `rst_${idx + 1}`;
    const rr = mulberry32(hashString(c.slug) ^ SEED);
    const criado = c.slug === "padaria-pao-quente" ? subDays(today, 9) : subMonths(today, mesesCriacao[c.slug] ?? 6);
    const restaurant: Restaurant = {
      id: rid,
      slug: c.slug,
      nome: c.nome,
      descricao: c.descricao,
      segmento: c.segmento,
      logoUrl: logoSvgDataUrl(iniciais(c.nome), c.tema.primary, c.tema.primaryForeground),
      capaUrl: img(c.capa, 1600),
      tema: { ...c.tema },
      telefone: c.telefone,
      whatsapp: c.telefone,
      email: c.dono.email,
      dono: { nome: c.dono.nome, email: c.dono.email, whatsapp: c.telefone },
      endereco: { rua: c.rua, numero: c.numero, bairro: c.bairro, cidade: "Indaiatuba", uf: "SP", cep: "13330-000" },
      horarios: horariosFor(c.slug),
      status: c.slug === "padaria-pao-quente" ? "trial" : "ativo",
      plano: PLANO_SEED[c.slug] ?? "basico",
      dataCriacao: criado.toISOString(),
      aberturaManual: "auto",
      pedidosPausados: false,
      pedidoMinimo: c.pedidoMinimo,
      tempoPreparo: c.tempoPreparo,
      nota: c.nota,
      avaliacoes: c.avaliacoes,
      entrega: { entregaAtiva: true, retiradaAtiva: true, mesaAtiva: c.segmento !== "marmita", tempoEntregaMin: 30, tempoEntregaMax: 45 },
      pagamento: {
        metodos: { pix_online: true, cartao_online: true, dinheiro: true, cartao_entrega: true, pix_entrega: true },
        chavePix: `${pad(int(rr, 10, 99))}.${pad(int(rr, 100, 999), 3)}.${pad(int(rr, 100, 999), 3)}/0001-${pad(int(rr, 10, 99))}`,
        tipoChavePix: "cnpj",
        contaConectada: c.slug !== "padaria-pao-quente",
        parcelasMax: 3,
      },
      pixels: c.slug === "brasa-burger" ? { metaPixelId: "1234567890123456", ga4Id: "G-BRASA2026", googleAdsId: "AW-998877665" } : c.slug === "sakura-sushi" ? { metaPixelId: "9876543210987654" } : {},
    };
    restaurants.push(restaurant);

    const ents = catalogToEntities(rid, c);
    categories.push(...ents.categories);
    products.push(...ents.products);

    // zonas de entrega
    const nZonas = int(rr, 10, 14);
    const bairros = [...BAIRROS_INDAIATUBA].sort((a, b) => (a[0] === c.bairro ? -1 : b[0] === c.bairro ? 1 : 0)).slice(0, nZonas);
    bairros.forEach(([bairro, taxa, tmin, tmax], i) => {
      zones.push({ id: `${rid}_z${i}`, restaurantId: rid, bairro, taxa: bairro === c.bairro ? 0 : taxa + (c.segmento === "japones" ? 2 : 0), tempoMin: tmin, tempoMax: tmax, ativa: true });
    });
    const rZones = zones.filter((z) => z.restaurantId === rid);

    // landing
    landingPages.push({
      restaurantId: rid,
      ativa: true,
      titulo: c.landing.titulo,
      subtitulo: c.landing.subtitulo,
      imagemFundoUrl: img(c.landing.imagem, 1600),
      textoBotao: "Fazer pedido",
      destaque: c.landing.destaque,
      mostrarHorario: true,
      mostrarEndereco: true,
      mostrarWhatsapp: true,
    });

    // cupons
    const rCoupons: Coupon[] = [
      { id: `${rid}_cp1`, restaurantId: rid, codigo: "BEMVINDO10", tipo: "percentual", valor: 10, minimo: 30, validade: addDays(today, 60).toISOString(), usos: 0, limite: 0, ativo: true, receitaGerada: 0 },
      { id: `${rid}_cp2`, restaurantId: rid, codigo: c.slug === "sakura-sushi" ? "SAKURA10" : "PRIMEIRA5", tipo: c.slug === "sakura-sushi" ? "percentual" : "valor", valor: c.slug === "sakura-sushi" ? 10 : 5, minimo: 40, validade: addDays(today, 30).toISOString(), usos: 0, limite: 500, ativo: true, receitaGerada: 0 },
      { id: `${rid}_cp3`, restaurantId: rid, codigo: "SEXTOU15", tipo: "percentual", valor: 15, minimo: 60, validade: addDays(today, 15).toISOString(), usos: 0, limite: 300, ativo: true, receitaGerada: 0 },
      { id: `${rid}_cp4`, restaurantId: rid, codigo: "BLACK20", tipo: "percentual", valor: 20, minimo: 80, validade: subDays(today, 3).toISOString(), usos: 0, limite: 100, ativo: false, receitaGerada: 0 },
    ];
    coupons.push(...rCoupons);

    // links rastreados
    const tpls = linkTemplates(c);
    const rLinks: TrackedLink[] = tpls.map((t, i) => {
      const id = `${rid}_lk${i + 1}`;
      const prod = t.productNome ? ents.products.find((p) => p.nome === t.productNome) : undefined;
      return {
        id,
        restaurantId: rid,
        nome: t.nome,
        destino: t.destino,
        productId: prod?.id,
        preset: t.preset,
        utm_source: t.source,
        utm_medium: t.medium,
        utm_campaign: t.campaign,
        utm_content: t.content,
        urlFinal: "",
        criadoEm: subDays(today, int(rr, 30, 120)).toISOString(),
        cliques: 0,
        visitasCardapio: 0,
        pedidos: 0,
        receita: 0,
        tendencia: Array(14).fill(0),
      };
    });
    trackedLinks.push(...rLinks);

    // clientes
    const nClientes = Math.round(150 + c.volume * 2);
    const rCustomers: Customer[] = Array.from({ length: nClientes }, (_, i) => {
      const nome = `${pick(rr, NOMES)} ${pick(rr, SOBRENOMES)}`;
      const z = pick(rr, rZones);
      return {
        id: `${rid}_c${i + 1}`,
        restaurantId: rid,
        nome,
        telefone: `199${int(rr, 8100, 9999)}${pad(int(rr, 0, 9999), 4)}`,
        enderecos: [{ rua: pick(rr, RUAS), numero: String(int(rr, 10, 2400)), bairro: z.bairro, cidade: "Indaiatuba", uf: "SP", complemento: chance(rr, 0.3) ? `Apto ${int(rr, 11, 184)}` : undefined }],
        totalPedidos: 0,
        totalGasto: 0,
        ticketMedio: 0,
      };
    });
    customers.push(...rCustomers);

    // ---- pedidos ----
    const rProducts = ents.products;
    const prodWeights = rProducts.map((p) => [p, (p.selos.includes("mais-pedido") ? 4 : 1) * (p.destaque ? 1.6 : 1)] as const);
    const custWeights = rCustomers.map((cu, i) => [cu, 1 / Math.pow(i + 1, 0.55)] as const);
    const rOrders: Order[] = [];
    const funnelAcc = new Map<string, { origem: OrigemNormalizada; campanha?: string; data: string; pagos: number; gerados: number; landing: number; mobile: number }>();

    for (let d = DIAS_HISTORICO - 1; d >= 0; d--) {
      const day = subDays(today, d);
      const dow = getDay(day);
      const horario = restaurant.horarios[dow]!;
      if (!horario.aberto) continue;
      const trend = 0.86 + ((DIAS_HISTORICO - d) / DIAS_HISTORICO) * 0.22;
      const n = Math.max(3, Math.round(c.volume * DIA_FATOR[dow]! * trend * (0.82 + rr() * 0.36)));
      for (let k = 0; k < n; k++) {
        const h = sampleHour(rr, c.slug);
        const criadoDate = hourToDate(day, h);
        criadoDate.setSeconds(int(rr, 0, 59));
        const criado = criadoDate.getTime();
        if (criado > now) continue;

        // origem / tracking
        let origem = weighted(rr, ORIGENS);
        let tipo: TipoPedido = weighted(rr, [["entrega", 78], ["retirada", 17]] as const);
        if (origem === "qr_mesa") tipo = restaurant.entrega.mesaAtiva ? "mesa" : "retirada";
        if (!restaurant.entrega.mesaAtiva && origem === "qr_mesa") origem = "direto";
        const linksOrigem = rLinks.filter((_l, i) => tpls[i]!.origem === origem);
        const link = linksOrigem.length && chance(rr, 0.82) ? pick(rr, linksOrigem) : undefined;
        const ehAnuncio = ["instagram", "facebook", "tiktok", "google"].includes(origem);
        const passouLanding = link ? link.destino === "landing" : ehAnuncio && chance(rr, 0.6);

        // itens
        const nItens = weighted(rr, [[1, 40], [2, 35], [3, 18], [4, 7]] as const);
        const itens: OrderItem[] = [];
        for (let it = 0; it < nItens; it++) {
          const p = weighted(rr, prodWeights);
          const adicionais: OrderItem["adicionais"] = [];
          for (const gr of p.grupos) {
            if (gr.obrigatorio || chance(rr, 0.3)) {
              const qtd = gr.obrigatorio ? gr.min : int(rr, 1, Math.min(2, gr.max));
              const ops = [...gr.opcoes].sort(() => rr() - 0.5).slice(0, qtd);
              ops.forEach((o) => adicionais.push({ grupo: gr.nome, nome: o.nome, preco: o.preco }));
            }
          }
          const base = p.precoPromocional ?? p.preco;
          const precoUnitario = Math.max(0, base + adicionais.reduce((s, a) => s + a.preco, 0));
          const existing = itens.find((x) => x.productId === p.id && x.adicionais.length === 0 && adicionais.length === 0);
          if (existing) existing.quantidade++;
          else
            itens.push({
              id: `it${it}`,
              productId: p.id,
              nome: p.nome,
              imagemUrl: p.imagemUrl,
              precoUnitario: Math.round(precoUnitario * 100) / 100,
              quantidade: chance(rr, 0.12) ? 2 : 1,
              adicionais,
              observacao: chance(rr, 0.12) ? pick(rr, ["Sem cebola", "Capricha no molho", "Sem picles", "Bem quente, por favor", "Separar os molhos"]) : undefined,
            });
        }
        const subtotal = Math.round(itens.reduce((s, i) => s + i.precoUnitario * i.quantidade, 0) * 100) / 100;
        const cliente = weighted(rr, custWeights);
        const endereco = tipo === "entrega" ? cliente.enderecos[0] : undefined;
        const zona = endereco ? rZones.find((z) => z.bairro === endereco.bairro) : undefined;
        let taxaEntrega = zona?.taxa ?? 0;
        if (c.slug === "brasa-burger" && subtotal >= 60) taxaEntrega = 0;
        const cupom = chance(rr, 0.08) ? rCoupons.filter((cp) => cp.ativo && subtotal >= cp.minimo)[0] : undefined;
        const desconto = cupom ? Math.round((cupom.tipo === "percentual" ? (subtotal * cupom.valor) / 100 : cupom.valor) * 100) / 100 : 0;
        const total = Math.round((subtotal + taxaEntrega - desconto) * 100) / 100;

        // pagamento
        const metodo: MetodoPagamento =
          tipo === "mesa"
            ? weighted(rr, [["pix_online", 50], ["cartao_entrega", 50]] as const)
            : weighted(rr, [["pix_online", 55], ["cartao_online", 25], ["dinheiro", 9], ["cartao_entrega", 8], ["pix_entrega", 3]] as const);
        const pixExpirado = metodo === "pix_online" && chance(rr, 0.08);
        const ageMin = (now - criado) / 60_000;
        const pixAguardando = metodo === "pix_online" && !pixExpirado && ageMin < 4 && chance(rr, 0.5);

        let status: StatusPedido;
        if (pixExpirado) status = "cancelado";
        else if (pixAguardando) status = "aguardando_pagamento";
        else if (chance(rr, 0.04)) status = "cancelado";
        else status = d === 0 ? statusPorIdade(ageMin, tipo) : "concluido";

        const oid = `${rid}_o${rOrders.length + 1}`;
        const pid = `${rid}_pay${rOrders.length + 1}`;
        const historico = pixExpirado
          ? [
              { status: "aguardando_pagamento" as const, em: new Date(criado).toISOString() },
              { status: "cancelado" as const, em: new Date(criado + 15 * 60_000).toISOString(), motivo: "Pagamento Pix expirado" },
            ]
          : buildHistorico(criado, status, tipo, rr, metodo === "pix_online");

        const online = metodo === "pix_online" || metodo === "cartao_online";
        const pagoEm = metodo === "pix_online" ? (historico[1]?.em ?? undefined) : online ? new Date(criado).toISOString() : status === "concluido" ? historico[historico.length - 1]!.em : undefined;
        const payStatus: Payment["status"] = pixExpirado
          ? "expirado"
          : pixAguardando
            ? "pendente"
            : online
              ? status === "cancelado"
                ? "estornado"
                : "pago"
              : status === "concluido"
                ? "pago"
                : status === "cancelado"
                  ? "falhou"
                  : "pendente";
        const taxaPlataforma = online && payStatus === "pago" ? Math.round(total * platform.taxaTransacao) / 100 : 0;
        const payment: Payment = {
          id: pid,
          orderId: oid,
          restaurantId: rid,
          metodo,
          status: payStatus,
          valor: total,
          taxaPlataforma,
          valorLiquido: Math.round((total - taxaPlataforma) * 100) / 100,
          gateway: "mockpay",
          criadoEm: new Date(criado).toISOString(),
          pagoEm: payStatus === "pago" ? pagoEm : undefined,
          conciliado: !chance(rr, 0.006),
        };
        if (metodo === "pix_online") {
          const txid = hexId(rr, 32);
          payment.txid = txid;
          payment.copiaECola = pixCopiaECola(restaurant.pagamento.chavePix, total, c.nome, txid);
          payment.expiraEm = new Date(criado + 15 * 60_000).toISOString();
          const ev: NonNullable<Payment["pixEventos"]> = [{ tipo: "gerado", em: new Date(criado).toISOString() }];
          ev.push({ tipo: "visualizado", em: new Date(criado + int(rr, 3, 25) * 1000).toISOString() });
          if (payStatus === "pago" || payStatus === "estornado") {
            const t = new Date(historico[1]?.em ?? criado).getTime();
            payment.e2eId = e2eIdFrom(txid, t);
            ev.push({ tipo: "pago", em: new Date(t).toISOString() }, { tipo: "webhook_recebido", em: new Date(t + int(rr, 1, 4) * 1000).toISOString() });
          } else if (payStatus === "expirado") {
            ev.push({ tipo: "expirado", em: payment.expiraEm });
            if (chance(rr, 0.38)) payment.recuperadoPor = "cartao_online";
          }
          payment.pixEventos = ev;
        } else if (metodo === "cartao_online") {
          payment.bandeira = weighted(rr, [["Visa", 40], ["Mastercard", 38], ["Elo", 14], ["Amex", 5], ["Hipercard", 3]] as const satisfies readonly (readonly [Bandeira, number])[]);
          payment.ultimos4 = pad(int(rr, 0, 9999), 4);
          payment.parcelas = total > 80 && chance(rr, 0.3) ? int(rr, 2, 3) : 1;
        }

        const campanha = link?.utm_campaign ?? (ehAnuncio ? `${origem}_organico` : undefined);
        const order: Order = {
          id: oid,
          numero: 0,
          restaurantId: rid,
          customerId: cliente.id,
          cliente: { nome: cliente.nome, telefone: cliente.telefone },
          itens,
          tipo,
          mesa: tipo === "mesa" ? String(int(rr, 1, 18)) : undefined,
          endereco,
          subtotal,
          taxaEntrega,
          desconto,
          total,
          cupom: cupom?.codigo,
          status,
          historico,
          paymentId: pid,
          metodoPagamento: metodo,
          trocoPara: metodo === "dinheiro" && chance(rr, 0.6) ? Math.ceil(total / 50) * 50 : undefined,
          origem: {
            origem,
            utm_source: link?.utm_source ?? (ehAnuncio ? origem : undefined),
            utm_medium: link?.utm_medium ?? (ehAnuncio ? (origem === "google" ? "organic" : "social") : undefined),
            utm_campaign: campanha,
            utm_content: link?.utm_content,
            linkId: link?.id,
            sessionId: `ses_${hexId(rr, 12)}`,
            passouLanding,
          },
          criadoEm: new Date(criado).toISOString(),
        };
        rOrders.push(order);
        allPayments.push(payment);

        const pago = payStatus === "pago" || (payStatus === "estornado" && metodo === "pix_online") || (!online && status !== "cancelado");
        const dispositivo: Dispositivo = weighted(rr, [["mobile", 82], ["desktop", 15], ["tablet", 3]] as const);
        const minutosAteCompra = passouLanding ? int(rr, 3, 25) : chance(rr, 0.2) ? int(rr, 60, 60 * 48) : int(rr, 2, 18);
        if (status !== "cancelado" || pixExpirado) {
          const multiToque = chance(rr, 0.22);
          const ftOrigem: OrigemNormalizada = multiToque ? weighted(rr, ORIGENS.filter(([o]) => o !== origem && o !== "qr_mesa")) : origem;
          allAttr.push({
            orderId: oid,
            restaurantId: rid,
            sessionId: order.origem.sessionId!,
            firstTouch: { origem: ftOrigem, campanha: multiToque ? `${ftOrigem}_organico` : campanha },
            lastTouch: { origem, campanha },
            passouLanding,
            linkId: link?.id,
            dispositivo,
            primeiraVisita: new Date(criado - minutosAteCompra * 60_000).toISOString(),
            minutosAteCompra,
          });
        }

        // acumuladores
        const key = `${format(day, "yyyy-MM-dd")}|${origem}|${campanha ?? ""}`;
        const acc = funnelAcc.get(key) ?? { origem, campanha, data: format(day, "yyyy-MM-dd"), pagos: 0, gerados: 0, landing: 0, mobile: 0 };
        acc.gerados++;
        if (pago && status !== "cancelado") acc.pagos++;
        if (passouLanding) acc.landing++;
        if (dispositivo === "mobile") acc.mobile++;
        funnelAcc.set(key, acc);

        if (link) {
          if (pago && status !== "cancelado") {
            link.pedidos++;
            link.receita = Math.round((link.receita + total) * 100) / 100;
          }
          if (d < 14) link.tendencia[13 - d] = (link.tendencia[13 - d] ?? 0) + int(rr, 8, 16);
        }
        if (cupom && status !== "cancelado") {
          cupom.usos++;
          cupom.receitaGerada = Math.round((cupom.receitaGerada + total) * 100) / 100;
        }
        if (status !== "cancelado") {
          cliente.totalPedidos++;
          cliente.totalGasto = Math.round((cliente.totalGasto + total) * 100) / 100;
          cliente.ultimoPedido = order.criadoEm;
          cliente.primeiroPedido ??= order.criadoEm;
        }
      }
    }

    // numeração sequencial
    rOrders.sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
    const inicio = c.slug === "brasa-burger" ? 5847 - rOrders.length : 1000 + int(rr, 0, 800);
    rOrders.forEach((o, i) => (o.numero = inicio + i + 1));
    counters[rid] = inicio + rOrders.length;
    allOrders.push(...rOrders);

    // investimento em mídia por campanha/mês (ROI do plano Premium)
    if (restaurant.plano === "premium") {
      const pagos = new Set(["instagram", "facebook", "google", "tiktok"]);
      const porMes = new Map<string, { campanha: string; origem: OrigemNormalizada; mes: string; receita: number }>();
      for (const o of rOrders) {
        if (!o.origem.utm_campaign || !pagos.has(o.origem.origem) || o.origem.utm_campaign.endsWith("_organico") || o.status === "cancelado") continue;
        const mes = o.criadoEm.slice(0, 7);
        const k = `${o.origem.utm_campaign}|${mes}`;
        const cur = porMes.get(k) ?? { campanha: o.origem.utm_campaign, origem: o.origem.origem, mes, receita: 0 };
        cur.receita += o.total;
        porMes.set(k, cur);
      }
      const roasCampanha = new Map<string, number>();
      for (const v of porMes.values()) {
        if (!roasCampanha.has(v.campanha)) roasCampanha.set(v.campanha, 2.6 + rr() * 6.4);
        const roas = roasCampanha.get(v.campanha)! * (0.85 + rr() * 0.3);
        const inicio = new Date(`${v.mes}-01T00:00:00`);
        const fim = new Date(inicio.getFullYear(), inicio.getMonth() + 1, 0, 23, 59, 59);
        adSpend.push({
          id: `${rid}_ad_${v.campanha}_${v.mes}`,
          restaurantId: rid,
          campanha: v.campanha,
          plataforma: v.origem === "instagram" || v.origem === "facebook" ? "meta" : v.origem === "google" ? "google" : "tiktok",
          inicio: inicio.toISOString(),
          fim: fim.toISOString(),
          valor: Math.round((v.receita / roas) * 100) / 100,
        });
      }
    }

    rCustomers.forEach((cu) => (cu.ticketMedio = cu.totalPedidos ? Math.round((cu.totalGasto / cu.totalPedidos) * 100) / 100 : 0));

    // funil agregado
    for (const acc of funnelAcc.values()) {
      const fr = mulberry32(hashString(`${rid}${acc.data}${acc.origem}${acc.campanha}`));
      const gerado = Math.round(acc.gerados * (1.04 + fr() * 0.1));
      const checkout = Math.round(gerado * (1.25 + fr() * 0.25));
      const sacola = Math.round(checkout * (1.55 + fr() * 0.4));
      const verProduto = Math.round(sacola * (2.1 + fr() * 0.8));
      const visitas = Math.round(sacola * (2.8 + fr() * 1.4));
      const landingShare = acc.gerados ? acc.landing / acc.gerados : 0;
      const landingClique = Math.round(visitas * landingShare * (0.92 + fr() * 0.08));
      const landingVisita = Math.round(landingClique * (2.2 + fr() * 1.0));
      const counts: Record<FunnelEventType, number> = {
        landing_visita: landingVisita,
        landing_clique_pedido: landingClique,
        visita_cardapio: visitas,
        ver_produto: verProduto,
        add_sacola: sacola,
        inicio_checkout: checkout,
        pagamento_gerado: gerado,
        pedido_pago: acc.pagos,
      };
      const mobile = Math.round(visitas * (acc.gerados ? acc.mobile / acc.gerados : 0.82));
      funnel.push({ restaurantId: rid, data: acc.data, origem: acc.origem, campanha: acc.campanha, counts, mobile, desktop: visitas - mobile });
    }

    // métricas dos links a partir do funil
    for (const link of rLinks) {
      const rows = funnel.filter((f) => f.restaurantId === rid && f.campanha === link.utm_campaign);
      const visitas = rows.reduce((s, f) => s + f.counts.visita_cardapio, 0);
      const lv = rows.reduce((s, f) => s + f.counts.landing_visita, 0);
      link.visitasCardapio = visitas;
      link.cliques = link.destino === "landing" ? Math.max(lv, visitas) : Math.round(visitas * 1.08);
    }

    // assinatura
    const meses = Math.min(12, mesesCriacao[c.slug] ?? 0);
    const faturas: Invoice[] = [];
    const inadimplente = c.slug === "marmita-fit";
    for (let m = meses; m >= 1; m--) {
      const venc = subMonths(today, m - 1);
      venc.setDate(10);
      const competencia = format(venc, "yyyy-MM");
      const atual = m === 1;
      const status: Invoice["status"] = atual && venc.getTime() > now ? "aberta" : inadimplente && m <= 2 ? "atrasada" : "paga";
      faturas.push({ id: `${rid}_inv${competencia}`, competencia, valor: platform.precos[restaurant.plano], vencimento: venc.toISOString(), status, pagaEm: status === "paga" ? subDays(venc, int(rr, 0, 4)).toISOString() : undefined });
    }
    const proximo = new Date(today);
    proximo.setDate(10);
    if (proximo.getTime() < now) proximo.setMonth(proximo.getMonth() + 1);
    subscriptions.push({
      restaurantId: rid,
      plano: restaurant.plano,
      valor: platform.precos[restaurant.plano],
      status: c.slug === "padaria-pao-quente" ? "trial" : inadimplente ? "inadimplente" : "ativa",
      proximoVencimento: c.slug === "padaria-pao-quente" ? addDays(criado, platform.diasTrial).toISOString() : proximo.toISOString(),
      trialAte: c.slug === "padaria-pao-quente" ? addDays(criado, platform.diasTrial).toISOString() : undefined,
      faturas: faturas.reverse(),
    });

    activity.push(
      { id: `${rid}_a1`, restaurantId: rid, em: criado.toISOString(), autor: "Sistema", acao: "Restaurante criado na plataforma" },
      { id: `${rid}_a2`, restaurantId: rid, em: addDays(criado, 1).toISOString(), autor: c.dono.nome, acao: "Publicou o cardápio" },
      { id: `${rid}_a3`, restaurantId: rid, em: subDays(today, int(rr, 2, 20)).toISOString(), autor: c.dono.nome, acao: "Atualizou a aparência do cardápio" },
      { id: `${rid}_a4`, restaurantId: rid, em: subDays(today, int(rr, 1, 10)).toISOString(), autor: c.dono.nome, acao: "Criou um link rastreado de campanha" },
    );
    if (inadimplente) activity.push({ id: `${rid}_a5`, restaurantId: rid, em: subDays(today, 5).toISOString(), autor: "Sistema", acao: "Fatura em atraso — lembrete enviado" });
  });

  // split hoje × histórico
  const cut = today.getTime();
  const isLive = (iso: string) => new Date(iso).getTime() >= cut;
  const liveOrders = allOrders.filter((o) => isLive(o.criadoEm));
  const liveIds = new Set(liveOrders.map((o) => o.id));

  const data: DbData = {
    version: DB_VERSION,
    seedAt,
    platform,
    restaurants,
    categories,
    products,
    zones,
    customers,
    coupons,
    landingPages,
    trackedLinks,
    subscriptions,
    activity,
    orders: liveOrders,
    payments: allPayments.filter((p) => liveIds.has(p.orderId)),
    attributions: allAttr.filter((a) => liveIds.has(a.orderId)),
    sessions: [],
    events: [],
    counters,
    adSpend,
  };
  const history: History = {
    orders: allOrders.filter((o) => !liveIds.has(o.id)),
    payments: allPayments.filter((p) => !liveIds.has(p.orderId)),
    attributions: allAttr.filter((a) => !liveIds.has(a.orderId)),
    funnel,
  };
  return { data, history };
}

let memo: { seedAt: number; history: History } | null = null;

/** histórico em memória (regenerado deterministicamente a partir do seedAt) */
export function getHistory(seedAt: number): History {
  if (memo?.seedAt === seedAt) return memo.history;
  const { history } = generateAll(seedAt);
  memo = { seedAt, history };
  return history;
}

export function seedFresh(now = Date.now()): DbData {
  const { data, history } = generateAll(now);
  memo = { seedAt: now, history };
  return data;
}

/** Dataset completo (histórico + dia corrente) — usado pelo seed do banco na API */
export function generateFull(seedAt = Date.now()) {
  const { data, history } = generateAll(seedAt);
  return {
    ...data,
    orders: [...history.orders, ...data.orders],
    payments: [...history.payments, ...data.payments],
    attributions: [...history.attributions, ...data.attributions],
    funnel: history.funnel,
  };
}
