import { Body, Controller, Get, HttpCode, Injectable, Module, Param, Post, Query } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { MetodoPagamento, Payment, StatusPagamento } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { toPayment } from "../common/mapper";
import { notFound } from "../common/errors";
import { qCsv, qDate, qInt, qStr } from "../common/validation";
import { AuthUser, CurrentUser, Public } from "../auth/auth.decorators";
import { assertOwns, scopedRid } from "../auth/scope";
import { OrdersModule } from "../orders/orders.module";
import { OrdersService } from "../orders/orders.service";
import { PaymentGatewayService } from "./gateway.service";

export interface PaymentFilter {
  restaurantId?: string;
  metodo?: MetodoPagamento[];
  status?: StatusPagamento[];
  from?: Date;
  to?: Date;
  limit?: number;
}

export interface Divergencia {
  payment: Payment;
  orderNumero?: number;
  orderStatus?: string;
  motivo: string;
}

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  async list(f: PaymentFilter) {
    const where: Prisma.PaymentWhereInput = {
      ...(f.restaurantId ? { restaurantId: f.restaurantId } : {}),
      ...(f.metodo?.length ? { metodo: { in: f.metodo } } : {}),
      ...(f.status?.length ? { status: { in: f.status } } : {}),
      ...(f.from || f.to ? { criadoEm: { ...(f.from ? { gte: f.from } : {}), ...(f.to ? { lte: f.to } : {}) } } : {}),
    };
    const rows = await this.prisma.payment.findMany({ where, orderBy: { criadoEm: "desc" }, take: f.limit });
    return rows.map(toPayment);
  }

  async get(user: AuthUser | undefined, id: string) {
    const p = await this.prisma.payment.findUnique({ where: { id } });
    if (!p) throw notFound("Pagamento");
    assertOwns(user, p.restaurantId);
    return toPayment(p);
  }

  /** conciliação: pago no gateway × pedido confirmado */
  async reconciliation(restaurantId?: string, from?: Date): Promise<Divergencia[]> {
    const base: Prisma.PaymentWhereInput = { ...(restaurantId ? { restaurantId } : {}), ...(from ? { criadoEm: { gte: from } } : {}) };
    const suspeitos = await this.prisma.order.findMany({
      where: {
        ...(restaurantId ? { restaurantId } : {}),
        ...(from ? { criadoEm: { gte: new Date(from.getTime() - 86400_000) } } : {}),
        OR: [{ status: "cancelado" }, { status: "concluido", metodoPagamento: "pix_online" }],
      },
      select: { paymentId: true },
    });
    const pays = await this.prisma.payment.findMany({
      where: {
        ...base,
        OR: [
          { conciliado: false },
          { id: { in: suspeitos.map((o) => o.paymentId) }, OR: [{ status: "pago" }, { status: "pendente", metodo: "pix_online" }] },
        ],
      },
      orderBy: { criadoEm: "desc" },
    });
    const orders = await this.prisma.order.findMany({ where: { id: { in: pays.map((p) => p.orderId) } }, select: { id: true, numero: true, status: true } });
    const byId = new Map(orders.map((o) => [o.id, o]));
    const out: Divergencia[] = [];
    for (const row of pays) {
      const p = toPayment(row);
      const o = byId.get(p.orderId);
      const base = { payment: p, ...(o ? { orderNumero: o.numero, orderStatus: o.status } : {}) };
      if (!p.conciliado) out.push({ ...base, motivo: "Valor recebido no gateway difere do pedido" });
      else if (p.status === "pago" && o?.status === "cancelado") out.push({ ...base, motivo: "Pago no gateway, mas pedido cancelado sem estorno" });
      else if (p.status === "pendente" && o?.status === "concluido" && p.metodo === "pix_online") out.push({ ...base, motivo: "Pedido concluído sem confirmação do Pix" });
    }
    return out;
  }

  async refund(user: AuthUser, id: string) {
    const p = await this.get(user, id);
    if (p.status !== "pago") return p;
    const saved = await this.prisma.payment.update({ where: { id }, data: { status: "estornado" } });
    this.events.emit("payments", p.restaurantId, id);
    this.events.emit("orders", p.restaurantId, p.orderId);
    return toPayment(saved);
  }
}

@Controller()
export class PaymentsController {
  constructor(private payments: PaymentsService, private orders: OrdersService, private gateway: PaymentGatewayService) {}

  @Public()
  @Post("public/payments/:id/viewed")
  @HttpCode(200)
  viewed(@Param("id") id: string) {
    return this.orders.markPixViewed(id);
  }

  @Public()
  @Post("public/payments/:id/simulate-paid")
  @HttpCode(200)
  simulatePaid(@Param("id") id: string) {
    return this.gateway.simulatePaid(id);
  }

  @Public()
  @Post("public/payments/:id/refresh")
  @HttpCode(200)
  refresh(@CurrentUser() u: AuthUser | undefined, @Param("id") id: string) {
    return this.gateway.refresh(u, id);
  }

  /** webhook do Mercado Pago (sempre 200) */
  @Public()
  @Post("webhooks/mercadopago/:restaurantId")
  @HttpCode(200)
  webhook(@Param("restaurantId") restaurantId: string, @Body() body: unknown, @Query() q: Record<string, unknown>) {
    return this.gateway.webhook(restaurantId, (body ?? {}) as Record<string, unknown>, q);
  }

  @Post("restaurants/:rid/mercadopago/test")
  @HttpCode(200)
  testMercadoPago(@Param("rid") rid: string) {
    return this.gateway.testToken(rid);
  }

  @Public()
  @Post("public/payments/:id/expire")
  @HttpCode(200)
  expire(@Param("id") id: string) {
    return this.orders.expirePixPayment(id);
  }

  @Get("payments")
  list(@CurrentUser() u: AuthUser, @Query() q: Record<string, unknown>) {
    return this.payments.list({
      restaurantId: scopedRid(u, qStr(q.restaurantId)),
      metodo: qCsv<MetodoPagamento>(q.metodo),
      status: qCsv<StatusPagamento>(q.status),
      from: qDate(q.from),
      to: qDate(q.to),
      limit: qInt(q.limit),
    });
  }

  @Get("payments/reconciliation")
  reconciliation(@CurrentUser() u: AuthUser, @Query() q: Record<string, unknown>) {
    return this.payments.reconciliation(scopedRid(u, qStr(q.restaurantId)), qDate(q.from));
  }

  @Get("payments/:id")
  get(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.payments.get(u, id);
  }

  @Post("payments/:id/refund")
  @HttpCode(200)
  refund(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.payments.refund(u, id);
  }
}

@Module({ imports: [OrdersModule], providers: [PaymentsService, PaymentGatewayService], controllers: [PaymentsController] })
export class PaymentsModule {}
