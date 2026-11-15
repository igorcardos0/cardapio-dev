/**
 * Integração com o provedor de pagamento depois do checkout: webhook do Mercado Pago, consulta manual
 * ("já paguei, verificar") e teste do access token. A confirmação usa a mesma rotina do Pix simulado
 * (OrdersService.confirmPayment → onConfirmed + automações).
 */
import { HttpException, Injectable, Logger } from "@nestjs/common";
import type { Payment } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { OrdersService } from "../orders/orders.service";
import { toPayment, toRestaurant } from "../common/mapper";
import { segredosDe } from "../common/secrets";
import { notFound } from "../common/errors";
import { env } from "../env";
import type { AuthUser } from "../auth/auth.decorators";
import { mercadoPagoFor, MercadoPagoProvider, ProviderError, type ProviderPaymentInfo } from "./providers";

@Injectable()
export class PaymentGatewayService {
  private readonly log = new Logger("MercadoPago");

  constructor(
    private prisma: PrismaService,
    private orders: OrdersService,
  ) {}

  private async mpForRestaurant(restaurantId: string) {
    const row = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!row) return undefined;
    return mercadoPagoFor(toRestaurant(row), segredosDe(row));
  }

  /** aplica o status do provedor ao pagamento local */
  private async apply(p: Payment, info: ProviderPaymentInfo) {
    if (info.orderId && info.orderId !== p.orderId) {
      this.log.warn(`pagamento ${info.provedorId} referencia outro pedido (${info.orderId} ≠ ${p.orderId}) — ignorado`);
      return;
    }
    if (info.status === "pago") {
      if (info.valor !== undefined && Math.abs(info.valor - p.valor) > 0.01) {
        // valor divergente: confirma, mas marca para conciliação
        await this.prisma.payment.update({ where: { id: p.id }, data: { conciliado: false } });
      }
      await this.orders.confirmPayment(p.id, info);
    } else if (info.status === "expirado") {
      await this.orders.expirePixPayment(p.id);
    } else if (info.status === "falhou") {
      // cartão no Checkout Pro: o cliente pode tentar outro cartão na mesma preferência → não cancela
      if (p.metodo === "pix_online") await this.orders.failPayment(p.id, "Pagamento Pix recusado");
    } else if (info.status === "estornado") {
      await this.orders.markRefunded(p.id);
    }
  }

  private async paymentByOrder(orderId: string) {
    const o = await this.prisma.order.findUnique({ where: { id: orderId }, select: { paymentId: true } });
    if (!o) return undefined;
    const p = await this.prisma.payment.findUnique({ where: { id: o.paymentId } });
    return p ? toPayment(p) : undefined;
  }

  /**
   * POST /webhooks/mercadopago/:restaurantId — aceita o formato novo (`{type:"payment", data:{id}}`),
   * o IPN antigo (`?topic=payment&id=` / `merchant_order`) e `?data.id=&type=`. Sempre responde 200.
   * Nunca confia no corpo: busca o pagamento no MP com o token do restaurante.
   */
  async webhook(restaurantId: string, body: Record<string, any> | undefined, query: Record<string, any>) {
    const type = String(body?.type ?? body?.topic ?? query.type ?? query.topic ?? "");
    const id = String(body?.data?.id ?? query["data.id"] ?? (typeof query.data === "object" ? query.data?.id : undefined) ?? query.id ?? body?.resource?.toString().split("/").pop() ?? "");
    if (!id || !/^[\w-]+$/.test(id)) return { ok: true, ignorado: "sem id" };
    const mp = await this.mpForRestaurant(restaurantId);
    if (!mp) return { ok: true, ignorado: "restaurante sem Mercado Pago" };
    try {
      let info: ProviderPaymentInfo | undefined;
      if (type.includes("merchant_order")) info = await mp.getMerchantOrderPayment(id);
      else if (type.includes("payment") || !type) info = await mp.getPayment(id);
      else return { ok: true, ignorado: type };
      if (!info?.orderId) return { ok: true, ignorado: "sem external_reference" };
      const p = await this.paymentByOrder(info.orderId);
      if (!p || p.restaurantId !== restaurantId) return { ok: true, ignorado: "pedido não encontrado" };
      await this.apply(p, info);
      this.log.log(`webhook ${type || "payment"} ${id}: ${info.statusOriginal} → pedido ${info.orderId}`);
      return { ok: true, status: info.status };
    } catch (e) {
      this.log.warn(`webhook ${id}: ${(e as Error).message}`);
      return { ok: true, erro: (e as Error).message };
    }
  }

  /** POST /public/payments/:id/refresh — consulta o provedor e aplica (útil sem webhook público) */
  async refresh(user: AuthUser | undefined, paymentId: string) {
    const row = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!row) throw notFound("Pagamento");
    const p = toPayment(row);
    if (p.provedor === "mercadopago" && p.status === "pendente") {
      const mp = await this.mpForRestaurant(p.restaurantId);
      if (mp) {
        try {
          const info = await mp.getStatus({ provedorId: p.provedorId, orderId: p.orderId, tipo: p.metodo === "pix_online" ? "pix" : "cartao" });
          if (info) await this.apply(p, info);
        } catch (e) {
          this.log.warn(`refresh ${paymentId}: ${(e as Error).message}`);
        }
      }
    }
    return this.orders.detail(p.orderId, user, true);
  }

  /** simulate-paid: só no provedor simulado (ou DEMO_MODE) */
  async simulatePaid(paymentId: string) {
    const row = await this.prisma.payment.findUnique({ where: { id: paymentId }, select: { provedor: true } });
    if (!row) throw notFound("Pagamento");
    if (row.provedor === "mercadopago" && !env.demoMode)
      throw new HttpException({ statusCode: 403, message: "Pagamentos do Mercado Pago são confirmados pelo webhook", code: "proibido" }, 403);
    return this.orders.confirmPayment(paymentId);
  }

  /** POST /restaurants/:id/mercadopago/test → GET /users/me */
  async testToken(restaurantId: string) {
    const row = await this.prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!row) throw notFound("Restaurante");
    const s = segredosDe(row);
    if (!s.mercadopagoAccessToken) return { ok: false, erro: "Access token do Mercado Pago não configurado" };
    try {
      const me = await new MercadoPagoProvider(s.mercadopagoAccessToken).me();
      const nome = [me.first_name, me.last_name].filter(Boolean).join(" ") || undefined;
      return { ok: true, conta: { id: me.id, nickname: me.nickname, email: me.email, nome } };
    } catch (e) {
      return { ok: false, erro: e instanceof ProviderError ? e.message : (e as Error).message };
    }
  }
}
