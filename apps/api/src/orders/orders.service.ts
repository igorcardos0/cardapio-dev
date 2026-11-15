import { Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { detectBandeira, isDeclinedTestCard } from "@cardapio/shared/card";
import { somenteDigitos, whatsappLink } from "@cardapio/shared/format";
import { pedidoParaWhatsapp, whatsappDe } from "@cardapio/shared/defaults";
import { e2eIdFrom, pixCopiaECola } from "@cardapio/shared/pix";
import { NOMES, RUAS, SOBRENOMES } from "@cardapio/shared/catalog";
import { hexId, uid } from "@cardapio/shared/random";
import { getOpenStatus } from "@cardapio/shared/restaurant-status";
import { buildJourney } from "@cardapio/shared/journey";
import type {
  Endereco, FunnelEvent, MetodoPagamento, Order, SetorImpressao, OrderAttribution, OrderItem, OrderItemAddon, OrigemNormalizada, Payment, Restaurant,
  StatusPedido, TipoPedido, TrackingSession,
} from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { TrackingService } from "../tracking/tracking.service";
import {
  json, orderToRow, paymentToRow, round2, toAttribution, toEvent, toLanding, toOrder, toPayment, toProduct, toPublicRestaurant, toRestaurant, toSession,
} from "../common/mapper";
import { segredosDe } from "../common/secrets";
import { providerFor, ProviderError, type ProviderPaymentInfo } from "../payments/providers";
import { OrderHooksService } from "../operations/order-hooks";
import { env } from "../env";
import { CheckoutException, notFound } from "../common/errors";
import { assertOwns } from "../auth/scope";
import type { AuthUser } from "../auth/auth.decorators";

type Tx = Prisma.TransactionClient;

export interface CheckoutItemInput {
  productId: string;
  nome: string;
  imagemUrl?: string;
  precoBase: number;
  adicionais: OrderItemAddon[];
  observacao?: string;
  quantidade: number;
}

export interface CheckoutInput {
  restaurantId: string;
  cliente: { nome: string; telefone: string };
  tipo: TipoPedido;
  endereco?: Endereco;
  mesa?: string;
  itens: CheckoutItemInput[];
  cupom?: string;
  metodo: MetodoPagamento;
  trocoPara?: number;
  cartao?: { numero: string; nome: string; validade: string; cvv: string; parcelas: number };
  observacao?: string;
  sessionId?: string;
  agendadoPara?: string;
  /** por onde o cliente finalizou (whatsapp = abre o WhatsApp do restaurante com a mensagem pronta) */
  canal?: "sistema" | "whatsapp";
  /** e-mail do cliente (opcional; usado como pagador no Mercado Pago) */
  email?: string;
}

/** dados do pagamento confirmado no provedor */
export type ConfirmInfo = Partial<Pick<ProviderPaymentInfo, "provedorId" | "bandeira" | "ultimos4" | "parcelas" | "e2eId" | "pagoEm">>;

export interface OrderFilter {
  restaurantId?: string;
  status?: StatusPedido[];
  from?: Date;
  to?: Date;
  search?: string;
  metodo?: MetodoPagamento;
  origem?: OrigemNormalizada;
  limit?: number;
}

export interface OrderDetail {
  order: Order;
  payment?: Payment;
  attribution?: OrderAttribution;
  restaurant?: Restaurant;
}

const pick = <T>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)]!;
const brl = (v: number) => v.toFixed(2).replace(".", ",");

@Injectable()
export class OrdersService {
  private readonly log = new Logger("Pedidos");
  constructor(
    private prisma: PrismaService,
    private events: EventsService,
    private tracking: TrackingService,
    private hooks: OrderHooksService,
  ) {}

  // -------------------------------------------------------------------------
  // Consultas
  // -------------------------------------------------------------------------
  async list(f: OrderFilter): Promise<Order[]> {
    const where: Prisma.OrderWhereInput = {
      ...(f.restaurantId ? { restaurantId: f.restaurantId } : {}),
      ...(f.status?.length ? { status: { in: f.status } } : {}),
      ...(f.from || f.to ? { criadoEm: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) } } : {}),
      ...(f.metodo ? { metodoPagamento: f.metodo } : {}),
      ...(f.origem ? { origemCanal: f.origem } : {}),
    };
    const q = f.search?.trim().toLowerCase();
    const rows = await this.prisma.order.findMany({ where, orderBy: { criadoEm: "desc" }, take: q ? undefined : f.limit });
    let out = rows.map(toOrder);
    if (q) {
      const digits = somenteDigitos(q);
      out = out.filter(
        (o) =>
          String(o.numero).includes(q.replace("#", "")) ||
          o.cliente.nome.toLowerCase().includes(q) ||
          (!!digits && o.cliente.telefone.includes(digits)) ||
          (!!o.endereco && `${o.endereco.rua} ${o.endereco.bairro}`.toLowerCase().includes(q)),
      );
      if (f.limit) out = out.slice(0, f.limit);
    }
    return out;
  }

  /** `publico` = rota sem login: o restaurante sai na visão pública (sem dados internos), exceto para dono/admin */
  async detail(id: string, user?: AuthUser, publico = false): Promise<OrderDetail> {
    const o = await this.prisma.order.findUnique({ where: { id } });
    if (!o) throw notFound("Pedido");
    if (!publico) assertOwns(user, o.restaurantId);
    const [payment, attribution, restaurant] = await Promise.all([
      this.prisma.payment.findUnique({ where: { id: o.paymentId } }),
      this.prisma.orderAttribution.findUnique({ where: { orderId: id } }),
      this.prisma.restaurant.findUnique({ where: { id: o.restaurantId } }),
    ]);
    const out: OrderDetail = { order: toOrder(o) };
    if (payment) out.payment = toPayment(payment);
    if (attribution) out.attribution = toAttribution(attribution);
    if (restaurant) {
      const full = toRestaurant(restaurant);
      const interno = !publico || user?.role === "admin" || (user?.role === "dono" && user.restaurantId === o.restaurantId);
      out.restaurant = interno ? full : toPublicRestaurant(full);
    }
    return out;
  }

  async journey(id: string, user?: AuthUser) {
    const { order, attribution } = await this.detail(id, user);
    const sid = order.origem.sessionId;
    const [events, session] = sid
      ? await Promise.all([this.prisma.funnelEvent.findMany({ where: { sessionId: sid }, orderBy: { em: "asc" } }), this.prisma.trackingSession.findUnique({ where: { sessionId: sid } })])
      : [[], null];
    return buildJourney(order, attribution, events.map(toEvent), session ? toSession(session) : undefined);
  }

  // -------------------------------------------------------------------------
  // Efeitos
  // -------------------------------------------------------------------------
  private async pushEvent(tx: Tx, order: Order, tipo: FunnelEvent["tipo"], meta: FunnelEvent["meta"] = {}, em = new Date()) {
    if (!order.origem.sessionId) return;
    await tx.funnelEvent.create({ data: { id: uid("ev_"), tipo, em, sessionId: order.origem.sessionId, restaurantId: order.restaurantId, meta: json({ orderId: order.id, ...meta }) } });
  }

  /** pedido confirmado: atribuição, cliente, cupom e evento pedido_pago */
  private async onConfirmed(tx: Tx, order: Order) {
    await this.tracking.writeAttribution(tx, order);
    const c = await tx.customer.findUnique({ where: { id: order.customerId } });
    if (c) {
      const totalPedidos = c.totalPedidos + 1;
      const totalGasto = round2(c.totalGasto + order.total);
      await tx.customer.update({
        where: { id: c.id },
        data: { totalPedidos, totalGasto, ticketMedio: round2(totalGasto / totalPedidos), ultimoPedido: new Date(order.criadoEm), primeiroPedido: c.primeiroPedido ?? new Date(order.criadoEm) },
      });
    }
    if (order.cupom) {
      const cp = await tx.coupon.findUnique({ where: { restaurantId_codigo: { restaurantId: order.restaurantId, codigo: order.cupom } } });
      if (cp) await tx.coupon.update({ where: { id: cp.id }, data: { usos: { increment: 1 }, receitaGerada: round2(cp.receitaGerada + order.total) } });
    }
    await this.pushEvent(tx, order, "pedido_pago", { valor: order.total, metodo: order.metodoPagamento });
  }

  private emitOrder(order: Order, extra = true) {
    this.events.emit("orders", order.restaurantId, order.id);
    this.events.emit("payments", order.restaurantId, order.paymentId);
    if (extra) {
      this.events.emit("customers", order.restaurantId, order.customerId);
      if (order.cupom) this.events.emit("coupons", order.restaurantId);
      if (order.origem.linkId) this.events.emit("links", order.restaurantId, order.origem.linkId);
      if (order.origem.sessionId) this.events.emit("tracking", order.restaurantId, order.origem.sessionId);
    }
  }

  private async platformTaxa(tx: Tx | PrismaService = this.prisma) {
    const ps = await tx.platformSettings.findUnique({ where: { id: 1 }, select: { taxaTransacao: true } });
    return ps?.taxaTransacao ?? 0;
  }

  // -------------------------------------------------------------------------
  // Checkout
  // -------------------------------------------------------------------------
  async createOrder(input: CheckoutInput): Promise<{ order: Order; payment: Payment; whatsappUrl?: string }> {
    const rRow = await this.prisma.restaurant.findUnique({ where: { id: input.restaurantId } });
    if (!rRow) throw new CheckoutException("Restaurante não encontrado", "invalido");
    const r = toRestaurant(rRow);
    if (r.status === "suspenso") throw new CheckoutException("Restaurante indisponível no momento", "fechado");
    if (r.pedidosPausados) throw new CheckoutException("O restaurante pausou o recebimento de pedidos", "pausado");
    if (!getOpenStatus(r).aberto && !input.agendadoPara) throw new CheckoutException("O restaurante está fechado agora", "fechado");
    if (!input.itens.length) throw new CheckoutException("Sua sacola está vazia", "invalido");
    if (input.metodo && r.pagamento?.metodos && r.pagamento.metodos[input.metodo] === false) throw new CheckoutException("Forma de pagamento indisponível neste restaurante", "invalido");
    const canal = input.canal ?? "sistema";
    if (canal === "whatsapp" && whatsappDe(r).modoPedido === "sistema") throw new CheckoutException("Este restaurante não recebe pedidos pelo WhatsApp", "invalido");

    // provedor do pagamento online (mock = simulado; mercadopago = Pix/Checkout Pro reais)
    const online = input.metodo === "pix_online" || input.metodo === "cartao_online";
    const provider = online ? providerFor(r, segredosDe(rRow)) : undefined;
    if (online && !provider) throw new CheckoutException("Pagamento online indisponível: o restaurante ainda não conectou o Mercado Pago", "invalido");
    const usaMp = online && provider?.id === "mercadopago";

    // recalcula preços a partir do cardápio (não confia no cliente)
    const prodRows = await this.prisma.product.findMany({ where: { restaurantId: r.id, id: { in: input.itens.map((i) => i.productId) } } });
    const products = new Map(prodRows.map((p) => [p.id, toProduct(p)]));
    const itens: OrderItem[] = input.itens.map((it, i) => {
      const p = products.get(it.productId);
      const base = p ? (p.precoPromocional ?? p.preco) : it.precoBase;
      const item: OrderItem = {
        id: `it${i}`,
        productId: it.productId,
        nome: p?.nome ?? it.nome,
        precoUnitario: round2(base + (it.adicionais ?? []).reduce((s, a) => s + a.preco, 0)),
        quantidade: it.quantidade,
        adicionais: it.adicionais ?? [],
      };
      const imagemUrl = p?.imagemUrl ?? it.imagemUrl;
      if (imagemUrl) item.imagemUrl = imagemUrl;
      if (it.observacao) item.observacao = it.observacao;
      if (p?.setor) item.setor = p.setor as SetorImpressao;
      return item;
    });
    const subtotal = round2(itens.reduce((s, i) => s + i.precoUnitario * i.quantidade, 0));
    if (subtotal < r.pedidoMinimo && input.tipo === "entrega") throw new CheckoutException(`Pedido mínimo de R$ ${brl(r.pedidoMinimo)}`, "minimo");

    let taxaEntrega = 0;
    if (input.tipo === "entrega") {
      const zona = await this.prisma.deliveryZone.findFirst({ where: { restaurantId: r.id, ativa: true, bairro: input.endereco?.bairro ?? "§" } });
      if (!zona) throw new CheckoutException("Ainda não entregamos neste bairro", "fora_area");
      taxaEntrega = zona.taxa;
      const landing = await this.prisma.landingPage.findUnique({ where: { restaurantId: r.id } });
      const freteGratis = (landing ? toLanding(landing).destaque : undefined)?.match(/frete grátis acima de R\$ ?(\d+)/i);
      if (freteGratis && subtotal >= Number(freteGratis[1])) taxaEntrega = 0;
    }

    let desconto = 0;
    let cupom: string | undefined;
    if (input.cupom) {
      const c = await this.prisma.coupon.findUnique({ where: { restaurantId_codigo: { restaurantId: r.id, codigo: input.cupom.trim().toUpperCase() } } });
      if (c && c.ativo && c.validade.getTime() > Date.now() && subtotal >= c.minimo && (c.limite === 0 || c.usos < c.limite)) {
        desconto = round2(c.tipo === "percentual" ? (subtotal * c.valor) / 100 : Math.min(c.valor, subtotal));
        cupom = c.codigo;
      }
    }
    const total = round2(subtotal + taxaEntrega - desconto);

    // cartão online no mock: aprovação simulada (final 0002 = recusado). No Mercado Pago o cartão é digitado no Checkout Pro.
    if (input.metodo === "cartao_online" && !usaMp) {
      if (!input.cartao || input.cartao.numero.replace(/\D/g, "").length < 13) throw new CheckoutException("Dados do cartão inválidos", "invalido");
      if (isDeclinedTestCard(input.cartao.numero)) throw new CheckoutException("Pagamento recusado pela operadora. Tente outro cartão.", "recusado");
    }

    const sessionRow = input.sessionId ? await this.prisma.trackingSession.findUnique({ where: { sessionId: input.sessionId } }) : null;
    const session: TrackingSession | undefined = sessionRow && sessionRow.restaurantId === r.id ? toSession(sessionRow) : undefined;
    const passouLanding = session
      ? session.paginaEntrada === "landing" || (await this.prisma.funnelEvent.count({ where: { sessionId: session.sessionId, tipo: "landing_clique_pedido" } })) > 0
      : false;
    const now = new Date();
    const iso = now.toISOString();
    const orderId = uid("ord_");
    const paymentId = uid("pay_");
    const aguardando = input.metodo === "pix_online" || (input.metodo === "cartao_online" && usaMp);
    const status: StatusPedido = aguardando ? "aguardando_pagamento" : "novo";
    const taxaTransacao = await this.platformTaxa();
    const cartaoAprovado = input.metodo === "cartao_online" && !usaMp;
    const taxaPlat = cartaoAprovado ? round2((total * taxaTransacao) / 100) : 0;

    // cobrança no provedor ANTES de gravar (falha = nada é criado e o cliente recebe 422)
    const notificationUrl = env.apiPublicUrl.startsWith("https://") ? `${env.apiPublicUrl}/webhooks/mercadopago/${encodeURIComponent(r.id)}` : undefined;
    const email = input.email?.includes("@") ? input.email.trim() : `pedido+${orderId}@cliente.cardapio.pro`;
    const pix =
      input.metodo === "pix_online" && provider
        ? await provider
            .createPix({ orderId, paymentId, restaurant: r, valor: total, descricao: `Pedido ${r.nome}`, email, expiraEm: new Date(now.getTime() + 15 * 60_000), notificationUrl })
            .catch((e) => this.providerFailure(e))
        : undefined;
    const checkout =
      input.metodo === "cartao_online" && usaMp && provider
        ? await provider
            .createCardCheckout({
              orderId,
              paymentId,
              restaurant: r,
              titulo: `Pedido ${r.nome}`,
              total,
              parcelasMax: r.pagamento.parcelasMax,
              email,
              backUrl: `${env.publicWebUrl}/${r.slug}/pedido/${orderId}`,
              notificationUrl,
              expiraEm: new Date(now.getTime() + 60 * 60_000),
            })
            .catch((e) => this.providerFailure(e))
        : undefined;

    const result = await this.prisma.$transaction(async (tx) => {
      const tel = somenteDigitos(input.cliente.telefone);
      const custRow = await tx.customer.findFirst({ where: { restaurantId: r.id, telefone: tel } });
      const enderecos = (custRow?.enderecos as unknown as Endereco[] | undefined) ?? [];
      if (input.endereco && !enderecos.some((e) => e.rua === input.endereco!.rua && e.numero === input.endereco!.numero)) enderecos.unshift(input.endereco);
      const cust = custRow
        ? await tx.customer.update({ where: { id: custRow.id }, data: { nome: input.cliente.nome, enderecos: json(enderecos) } })
        : await tx.customer.create({ data: { id: uid("cus_"), restaurantId: r.id, nome: input.cliente.nome, telefone: tel, enderecos: json(enderecos), totalPedidos: 0, totalGasto: 0, ticketMedio: 0 } });

      const { orderCounter: numero } = await tx.restaurant.update({ where: { id: r.id }, data: { orderCounter: { increment: 1 } }, select: { orderCounter: true } });
      const observacao = input.agendadoPara
        ? `Agendado para ${new Date(input.agendadoPara).toLocaleString("pt-BR")}${input.observacao ? ` · ${input.observacao}` : ""}`
        : input.observacao;
      const order: Order = {
        id: orderId,
        numero,
        restaurantId: r.id,
        customerId: cust.id,
        cliente: { nome: input.cliente.nome, telefone: tel },
        itens,
        tipo: input.tipo,
        mesa: input.mesa,
        endereco: input.tipo === "entrega" ? input.endereco : undefined,
        subtotal,
        taxaEntrega,
        desconto,
        total,
        cupom,
        status,
        historico: [{ status, em: iso }],
        paymentId,
        metodoPagamento: input.metodo,
        trocoPara: input.trocoPara,
        origem: {
          origem: session?.origem ?? "direto",
          utm_source: session?.utm_source,
          utm_medium: session?.utm_medium,
          utm_campaign: session?.utm_campaign,
          utm_content: session?.utm_content,
          utm_term: session?.utm_term,
          linkId: session?.linkId,
          sessionId: session?.sessionId ?? input.sessionId,
          passouLanding,
        },
        criadoEm: iso,
        observacao,
        canal,
        linkPagamento: checkout?.linkPagamento,
      };
      const payment: Payment = {
        id: paymentId,
        orderId,
        restaurantId: r.id,
        metodo: input.metodo,
        status: cartaoAprovado ? "pago" : "pendente",
        valor: total,
        taxaPlataforma: taxaPlat,
        valorLiquido: round2(total - taxaPlat),
        gateway: usaMp ? "mercadopago" : "mockpay",
        criadoEm: iso,
        pagoEm: cartaoAprovado ? iso : undefined,
        conciliado: true,
        provedor: online ? provider!.id : undefined,
      };
      if (pix) {
        payment.txid = pix.txid;
        payment.copiaECola = pix.copiaECola;
        payment.qrCodeBase64 = pix.qrCodeBase64;
        payment.provedorId = pix.provedorId;
        payment.expiraEm = pix.expiraEm;
        payment.pixEventos = [{ tipo: "gerado", em: iso }];
      }
      if (checkout) {
        payment.provedorId = checkout.provedorId;
        payment.linkPagamento = checkout.linkPagamento;
        payment.expiraEm = new Date(now.getTime() + 60 * 60_000).toISOString();
      }
      if (cartaoAprovado && input.cartao) {
        const n = input.cartao.numero.replace(/\D/g, "");
        payment.bandeira = detectBandeira(n);
        payment.ultimos4 = n.slice(-4);
        payment.parcelas = input.cartao.parcelas;
      }
      await tx.order.create({ data: orderToRow(order) });
      await tx.payment.create({ data: paymentToRow(payment) });
      await this.pushEvent(tx, order, "pagamento_gerado", { valor: total, metodo: input.metodo }, now);
      if (status === "novo") await this.onConfirmed(tx, order);
      return { order, payment };
    });
    this.emitOrder(result.order);
    const saved = await this.reload(result.order.id);
    if (status === "novo") this.hooks.orderConfirmed(saved.order);
    if (canal === "whatsapp") return { ...saved, whatsappUrl: whatsappLink(r.whatsapp || r.telefone, pedidoParaWhatsapp(saved.order, r)) };
    return saved;
  }

  private providerFailure(e: unknown): never {
    const msg = e instanceof ProviderError ? e.message : (e as Error).message;
    this.log.warn(`provedor de pagamento: ${msg}`);
    throw new CheckoutException(`Não foi possível gerar o pagamento online agora. ${msg}`, "recusado");
  }

  private async reload(orderId: string) {
    const o = await this.prisma.order.findUniqueOrThrow({ where: { id: orderId } });
    const p = await this.prisma.payment.findUniqueOrThrow({ where: { id: o.paymentId } });
    return { order: toOrder(o), payment: toPayment(p) };
  }

  // -------------------------------------------------------------------------
  // Pix
  // -------------------------------------------------------------------------
  /** cliente abriu a tela do QR Code */
  async markPixViewed(paymentId: string) {
    const p = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p) throw notFound("Pagamento");
    const pay = toPayment(p);
    if (pay.pixEventos && !pay.pixEventos.some((e) => e.tipo === "visualizado")) {
      const saved = await this.prisma.payment.update({ where: { id: paymentId }, data: { pixEventos: json([...pay.pixEventos, { tipo: "visualizado", em: new Date().toISOString() }]) } });
      this.events.emit("payments", p.restaurantId, p.id);
      return toPayment(saved);
    }
    return pay;
  }

  /** Demo: "Simular pagamento aprovado" — o webhook do PSP */
  confirmPixPayment(paymentId: string): Promise<Order> {
    return this.confirmPayment(paymentId);
  }

  /** pagamento aprovado (simulado ou confirmado no provedor): mesma rotina para Pix e cartão do Checkout Pro */
  async confirmPayment(paymentId: string, info: ConfirmInfo = {}): Promise<Order> {
    const p0 = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p0) throw notFound("Pagamento");
    const o0 = await this.prisma.order.findUnique({ where: { id: p0.orderId } });
    if (!o0) throw notFound("Pedido");
    if (p0.status === "pago") return toOrder(o0);
    const taxaTransacao = await this.platformTaxa();
    let confirmado = false;
    const order = await this.prisma.$transaction(async (tx) => {
      const p = toPayment(p0);
      const o = toOrder(o0);
      const now = info.pagoEm ? new Date(info.pagoEm) : new Date();
      const iso = now.toISOString();
      const taxaPlataforma = round2((p.valor * taxaTransacao) / 100);
      const pix = p.metodo === "pix_online";
      await tx.payment.update({
        where: { id: p.id },
        data: {
          status: "pago",
          pagoEm: now,
          taxaPlataforma,
          valorLiquido: round2(p.valor - taxaPlataforma),
          ...(info.provedorId ? { provedorId: info.provedorId } : {}),
          ...(pix
            ? {
                e2eId: info.e2eId ?? e2eIdFrom(p.txid ?? hexId(Math.random, 32), now.getTime()),
                pixEventos: json([...(p.pixEventos ?? []), { tipo: "pago", em: iso }, { tipo: "webhook_recebido", em: new Date(Date.now() + 1200).toISOString() }]),
              }
            : {
                ...(info.bandeira ? { bandeira: info.bandeira } : {}),
                ...(info.ultimos4 ? { ultimos4: info.ultimos4 } : {}),
                ...(info.parcelas ? { parcelas: info.parcelas } : {}),
              }),
        },
      });
      const prev = o.status;
      // pedido ainda aguardando (ou cancelado por expiração) volta para "novo"; já aceito manualmente, mantém o status
      const pendente = prev === "aguardando_pagamento" || prev === "cancelado";
      if (pendente) {
        o.status = "novo";
        o.historico.push({ status: "novo", em: new Date().toISOString() });
        await tx.order.update({ where: { id: o.id }, data: { status: o.status, historico: json(o.historico) } });
        await this.onConfirmed(tx, o);
        confirmado = true;
      }
      return o;
    });
    this.emitOrder(order);
    const saved = toOrder(await this.prisma.order.findUniqueOrThrow({ where: { id: order.id } }));
    if (confirmado) this.hooks.orderConfirmed(saved);
    return saved;
  }

  async expirePixPayment(paymentId: string, em?: Date) {
    const p0 = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p0) throw notFound("Pagamento");
    if (p0.status !== "pendente") return toPayment(p0);
    const when = (em ?? new Date()).toISOString();
    const out = await this.prisma.$transaction(async (tx) => {
      const p = toPayment(p0);
      const saved = await tx.payment.update({ where: { id: p.id }, data: { status: "expirado", pixEventos: p.pixEventos ? json([...p.pixEventos, { tipo: "expirado", em: when }]) : undefined } });
      const oRow = await tx.order.findUnique({ where: { id: p.orderId } });
      if (oRow && oRow.status === "aguardando_pagamento") {
        const o = toOrder(oRow);
        o.historico.push({ status: "cancelado", em: when, motivo: p.metodo === "pix_online" ? "Pagamento Pix expirado" : "Pagamento online não concluído" });
        await tx.order.update({ where: { id: o.id }, data: { status: "cancelado", historico: json(o.historico) } });
      }
      return saved;
    });
    this.events.emit("payments", out.restaurantId, out.id);
    this.events.emit("orders", out.restaurantId, out.orderId);
    return toPayment(out);
  }

  /** pagamento recusado no provedor → falhou + pedido cancelado (se ainda aguardando) */
  async failPayment(paymentId: string, motivo = "Pagamento recusado") {
    const p0 = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p0) throw notFound("Pagamento");
    if (p0.status !== "pendente") return toPayment(p0);
    const out = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.payment.update({ where: { id: p0.id }, data: { status: "falhou" } });
      const oRow = await tx.order.findUnique({ where: { id: p0.orderId } });
      if (oRow && oRow.status === "aguardando_pagamento") {
        const o = toOrder(oRow);
        o.historico.push({ status: "cancelado", em: new Date().toISOString(), motivo });
        await tx.order.update({ where: { id: o.id }, data: { status: "cancelado", historico: json(o.historico) } });
      }
      return saved;
    });
    this.events.emit("payments", out.restaurantId, out.id);
    this.events.emit("orders", out.restaurantId, out.orderId);
    return toPayment(out);
  }

  /** estorno/chargeback no provedor */
  async markRefunded(paymentId: string) {
    const p = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!p || p.status === "estornado") return;
    await this.prisma.payment.update({ where: { id: paymentId }, data: { status: "estornado" } });
    this.events.emit("payments", p.restaurantId, p.id);
    this.events.emit("orders", p.restaurantId, p.orderId);
  }

  /** job: Pix pendentes com prazo vencido → expirado + pedido cancelado */
  async expireDuePix() {
    const due = await this.prisma.payment.findMany({ where: { status: "pendente", expiraEm: { lt: new Date() } }, select: { id: true, expiraEm: true } });
    for (const p of due) {
      try {
        await this.expirePixPayment(p.id, p.expiraEm ?? undefined);
      } catch (e) {
        this.log.warn(`Falha ao expirar ${p.id}: ${(e as Error).message}`);
      }
    }
    return due.length;
  }

  // -------------------------------------------------------------------------
  // Status (painel)
  // -------------------------------------------------------------------------
  async updateStatus(user: AuthUser | undefined, orderId: string, status: StatusPedido, motivo?: string): Promise<Order> {
    const o0 = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!o0) throw notFound("Pedido");
    assertOwns(user, o0.restaurantId);
    const o = toOrder(o0);
    if (o.status === status) return o;
    const prev = o.status;
    await this.prisma.$transaction(async (tx) => {
      const nowIso = new Date().toISOString();
      o.status = status;
      o.historico.push(motivo ? { status, em: nowIso, motivo } : { status, em: nowIso });
      await tx.order.update({ where: { id: o.id }, data: { status, historico: json(o.historico) } });
      const p = await tx.payment.findUnique({ where: { id: o.paymentId } });
      if (p) {
        if (status === "cancelado" && p.status === "pago" && (p.metodo === "pix_online" || p.metodo === "cartao_online")) {
          await tx.payment.update({ where: { id: p.id }, data: { status: "estornado" } });
        } else if (status === "cancelado" && p.status === "pendente") {
          await tx.payment.update({ where: { id: p.id }, data: { status: "falhou" } });
        } else if (status === "concluido" && p.status === "pendente" && p.metodo !== "pix_online") {
          await tx.payment.update({ where: { id: p.id }, data: { status: "pago", pagoEm: new Date() } });
        }
      }
      // aceitar um Pix pendente manualmente equivale a confirmar
      if (prev === "aguardando_pagamento" && status !== "cancelado") await this.onConfirmed(tx, o);
    });
    this.emitOrder(o, prev === "aguardando_pagamento");
    const saved = toOrder(await this.prisma.order.findUniqueOrThrow({ where: { id: o.id } }));
    this.hooks.statusChanged(saved, prev);
    return saved;
  }

  // -------------------------------------------------------------------------
  // Pedidos ao vivo simulados (demo)
  // -------------------------------------------------------------------------
  async simulateLiveOrder(restaurantId: string): Promise<Order | undefined> {
    const rRow = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!rRow) return undefined;
    const r = toRestaurant(rRow);
    if (r.status === "suspenso" || r.pedidosPausados) return undefined;
    const [prodRows, zones, links, taxaTransacao] = await Promise.all([
      this.prisma.product.findMany({ where: { restaurantId, disponivel: true } }),
      this.prisma.deliveryZone.findMany({ where: { restaurantId, ativa: true } }),
      this.prisma.trackedLink.findMany({ where: { restaurantId } }),
      this.platformTaxa(),
    ]);
    const products = prodRows.map(toProduct);
    if (!products.length || !zones.length) return undefined;

    const nItens = 1 + Math.floor(Math.random() * 3);
    const itens: OrderItem[] = Array.from({ length: nItens }, (_, i) => {
      const p = pick(products);
      const adicionais: OrderItemAddon[] = p.grupos
        .filter((g) => g.obrigatorio && g.opcoes.length)
        .map((g) => {
          const op = pick(g.opcoes);
          return { grupo: g.nome, nome: op.nome, preco: op.preco };
        });
      const item: OrderItem = {
        id: `it${i}`,
        productId: p.id,
        nome: p.nome,
        imagemUrl: p.imagemUrl,
        precoUnitario: round2((p.precoPromocional ?? p.preco) + adicionais.reduce((s, a) => s + a.preco, 0)),
        quantidade: Math.random() < 0.15 ? 2 : 1,
        adicionais,
      };
      if (p.setor) item.setor = p.setor;
      if (Math.random() < 0.2) item.observacao = pick(["Sem cebola", "Caprichar no molho", "Tocar o interfone"]);
      return item;
    });
    const subtotal = round2(itens.reduce((s, i) => s + i.precoUnitario * i.quantidade, 0));
    const zona = pick(zones);
    const tipo: TipoPedido = Math.random() < 0.82 ? "entrega" : "retirada";
    const taxaEntrega = tipo === "entrega" ? (subtotal >= 60 && r.slug === "brasa-burger" ? 0 : zona.taxa) : 0;
    const total = round2(subtotal + taxaEntrega);
    const metodo: MetodoPagamento = pick(["pix_online", "pix_online", "pix_online", "cartao_online", "cartao_online", "dinheiro", "cartao_entrega"] as const);
    const origem: OrigemNormalizada = pick(["instagram", "instagram", "instagram", "whatsapp", "google", "facebook", "direto", "tiktok"] as const);
    const candidatos = links.filter((l) => l.utm_source === origem);
    const link = candidatos.length && Math.random() < 0.8 ? pick(candidatos) : undefined;
    const passouLanding = link ? link.destino === "landing" : Math.random() < 0.5 && origem !== "direto";
    const now = new Date();
    const iso = now.toISOString();
    const sessionId = uid("ses_");
    const primeiraVisita = new Date(now.getTime() - (4 + Math.random() * 10) * 60_000);
    const nome = `${pick(NOMES)} ${pick(SOBRENOMES)}`;
    const online = metodo === "pix_online" || metodo === "cartao_online";

    const order = await this.prisma.$transaction(async (tx) => {
      const { orderCounter: numero } = await tx.restaurant.update({ where: { id: r.id }, data: { orderCounter: { increment: 1 } }, select: { orderCounter: true } });
      const tel = `199${8100 + Math.floor(Math.random() * 1899)}${String(Math.floor(Math.random() * 9999)).padStart(4, "0")}`;
      const endereco: Endereco = { rua: pick(RUAS), numero: String(10 + Math.floor(Math.random() * 2000)), bairro: zona.bairro, cidade: "Indaiatuba", uf: "SP" };
      const cust = await tx.customer.create({ data: { id: uid("cus_"), restaurantId: r.id, nome, telefone: tel, enderecos: json([endereco]), totalPedidos: 0, totalGasto: 0, ticketMedio: 0 } });
      const orderId = uid("ord_");
      const paymentId = uid("pay_");
      const touch = { origem, campanha: link?.utm_campaign };
      await tx.trackingSession.create({
        data: {
          sessionId,
          restaurantId: r.id,
          utm_source: link?.utm_source ?? (origem !== "direto" ? origem : null),
          utm_medium: link?.utm_medium ?? null,
          utm_campaign: link?.utm_campaign ?? null,
          utm_content: link?.utm_content ?? null,
          linkId: link?.id ?? null,
          paginaEntrada: passouLanding ? "landing" : "cardapio",
          origem,
          dispositivo: Math.random() < 0.85 ? "mobile" : "desktop",
          primeiraVisita,
          ultimaVisita: now,
          firstTouch: json(touch),
          lastTouch: json(touch),
        },
      });
      if (link) {
        const t = link.tendencia.length ? [...link.tendencia] : Array(14).fill(0);
        t[t.length - 1] = (t[t.length - 1] ?? 0) + 1;
        await tx.trackedLink.update({ where: { id: link.id }, data: { cliques: { increment: 1 }, visitasCardapio: { increment: 1 }, tendencia: t } });
      }
      // eventos de funil coerentes para a jornada
      const t0 = primeiraVisita.getTime();
      const span = now.getTime() - t0;
      const evs: Prisma.FunnelEventCreateManyInput[] = [];
      const ev = (tipo: FunnelEvent["tipo"], f: number, meta?: FunnelEvent["meta"]) =>
        evs.push({ id: uid("ev_") + evs.length, tipo, em: new Date(t0 + span * f), sessionId, restaurantId: r.id, meta: meta ? json(meta) : Prisma.DbNull });
      if (passouLanding) {
        ev("landing_visita", 0);
        ev("landing_clique_pedido", 0.1);
      }
      ev("visita_cardapio", 0.14);
      itens.forEach((it, i) => {
        ev("ver_produto", 0.25 + i * 0.1, { productId: it.productId, produto: it.nome });
        ev("add_sacola", 0.3 + i * 0.1, { productId: it.productId, produto: it.nome, valor: it.precoUnitario });
      });
      ev("inicio_checkout", 0.75);
      ev("pagamento_gerado", 0.9, { orderId, valor: total, metodo });
      await tx.funnelEvent.createMany({ data: evs });

      const taxaPlat = online ? round2((total * taxaTransacao) / 100) : 0;
      const txid = hexId(Math.random, 32);
      const criadoPag = new Date(t0 + span * 0.9).toISOString();
      const payment: Payment = {
        id: paymentId,
        orderId,
        restaurantId: r.id,
        metodo,
        status: online ? "pago" : "pendente",
        valor: total,
        taxaPlataforma: taxaPlat,
        valorLiquido: round2(total - taxaPlat),
        gateway: "mockpay",
        criadoEm: criadoPag,
        pagoEm: online ? iso : undefined,
        conciliado: true,
        ...(metodo === "pix_online"
          ? {
              txid,
              e2eId: e2eIdFrom(txid, now.getTime()),
              copiaECola: pixCopiaECola(r.pagamento.chavePix, total, r.nome, txid),
              expiraEm: new Date(now.getTime() + 14 * 60_000).toISOString(),
              pixEventos: [
                { tipo: "gerado" as const, em: criadoPag },
                { tipo: "visualizado" as const, em: new Date(t0 + span * 0.92).toISOString() },
                { tipo: "pago" as const, em: iso },
                { tipo: "webhook_recebido" as const, em: new Date(now.getTime() + 1500).toISOString() },
              ],
            }
          : {}),
        ...(metodo === "cartao_online" ? { bandeira: pick(["Visa", "Mastercard", "Elo"]), ultimos4: String(1000 + Math.floor(Math.random() * 8999)), parcelas: 1 } : {}),
      };
      const o: Order = {
        id: orderId,
        numero,
        restaurantId: r.id,
        customerId: cust.id,
        cliente: { nome, telefone: tel },
        itens,
        tipo,
        endereco: tipo === "entrega" ? endereco : undefined,
        subtotal,
        taxaEntrega,
        desconto: 0,
        total,
        status: "novo",
        historico: [...(metodo === "pix_online" ? [{ status: "aguardando_pagamento" as const, em: criadoPag }] : []), { status: "novo", em: iso }],
        paymentId,
        metodoPagamento: metodo,
        trocoPara: metodo === "dinheiro" ? Math.ceil(total / 50) * 50 : undefined,
        origem: {
          origem,
          utm_source: link?.utm_source ?? (origem !== "direto" ? origem : undefined),
          utm_medium: link?.utm_medium,
          utm_campaign: link?.utm_campaign,
          utm_content: link?.utm_content ?? undefined,
          linkId: link?.id,
          sessionId,
          passouLanding,
        },
        criadoEm: iso,
        aoVivo: true,
      };
      await tx.order.create({ data: orderToRow(o) });
      await tx.payment.create({ data: paymentToRow(payment) });
      await this.onConfirmed(tx, o);
      return o;
    });
    this.emitOrder(order);
    this.hooks.orderConfirmed(order);
    return order;
  }
}
