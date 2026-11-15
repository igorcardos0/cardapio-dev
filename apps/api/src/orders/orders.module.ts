import { Body, Controller, Get, Module, Param, Patch, Post, Query } from "@nestjs/common";
import { z } from "zod";
import type { MetodoPagamento, OrigemNormalizada, StatusPedido } from "@cardapio/shared/types";
import { AuthUser, CurrentUser, Public } from "../auth/auth.decorators";
import { scopedRid } from "../auth/scope";
import { CheckoutException } from "../common/errors";
import { parse, qCsv, qDate, qInt, qStr } from "../common/validation";
import { TrackingModule } from "../tracking/tracking.module";
import { OperationsModule } from "../operations/order-hooks";
import { OrdersService, type CheckoutInput } from "./orders.service";

const STATUS = ["aguardando_pagamento", "novo", "em_preparo", "pronto", "em_entrega", "concluido", "cancelado"] as const;
const METODOS = ["pix_online", "cartao_online", "dinheiro", "cartao_entrega", "pix_entrega"] as const;

const EnderecoSchema = z.looseObject({
  rua: z.string(),
  numero: z.string(),
  complemento: z.string().optional(),
  bairro: z.string(),
  cidade: z.string().default("Indaiatuba"),
  uf: z.string().default("SP"),
  cep: z.string().optional(),
  referencia: z.string().optional(),
});

const CheckoutSchema = z.object({
  restaurantId: z.string().min(1),
  cliente: z.object({ nome: z.string().min(1), telefone: z.string().min(8) }),
  tipo: z.enum(["entrega", "retirada", "mesa"]),
  endereco: EnderecoSchema.optional(),
  mesa: z.string().optional(),
  itens: z.array(
    z.object({
      productId: z.string().min(1),
      nome: z.string().default(""),
      imagemUrl: z.string().optional(),
      precoBase: z.number().default(0),
      adicionais: z.array(z.object({ grupo: z.string(), nome: z.string(), preco: z.number() })).default([]),
      observacao: z.string().optional(),
      quantidade: z.number().int().min(1).max(99),
    }),
  ),
  cupom: z.string().optional(),
  metodo: z.enum(METODOS),
  trocoPara: z.number().optional(),
  cartao: z.object({ numero: z.string(), nome: z.string(), validade: z.string(), cvv: z.string(), parcelas: z.number().int().min(1).default(1) }).optional(),
  observacao: z.string().optional(),
  sessionId: z.string().optional(),
  agendadoPara: z.string().optional(),
  canal: z.enum(["sistema", "whatsapp"]).optional(),
  email: z.string().max(200).optional(),
});

@Controller()
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Get("orders")
  list(@CurrentUser() u: AuthUser, @Query() q: Record<string, unknown>) {
    return this.orders.list({
      restaurantId: scopedRid(u, qStr(q.restaurantId)),
      status: qCsv<StatusPedido>(q.status),
      from: qDate(q.from),
      to: qDate(q.to),
      search: qStr(q.search),
      metodo: qStr(q.metodo) as MetodoPagamento | undefined,
      origem: qStr(q.origem) as OrigemNormalizada | undefined,
      limit: qInt(q.limit),
    });
  }

  @Get("orders/:id")
  detail(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.orders.detail(id, u);
  }

  @Get("orders/:id/journey")
  journey(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.orders.journey(id, u);
  }

  @Patch("orders/:id/status")
  status(@CurrentUser() u: AuthUser, @Param("id") id: string, @Body() body: unknown) {
    const b = parse(z.object({ status: z.enum(STATUS), motivo: z.string().optional() }), body);
    return this.orders.updateStatus(u, id, b.status, b.motivo);
  }

  @Public()
  @Post("public/orders")
  create(@Body() body: unknown) {
    const r = CheckoutSchema.safeParse(body ?? {});
    if (!r.success) {
      const first = r.error.issues[0];
      throw new CheckoutException(first ? `Dados do pedido inválidos (${first.path.join(".")}: ${first.message})` : "Dados do pedido inválidos", "invalido");
    }
    return this.orders.createOrder(r.data as CheckoutInput);
  }

  @Public()
  @Get("public/orders/:id")
  publicDetail(@CurrentUser() u: AuthUser | undefined, @Param("id") id: string) {
    return this.orders.detail(id, u, true);
  }
}

@Module({ imports: [TrackingModule, OperationsModule], providers: [OrdersService], controllers: [OrdersController], exports: [OrdersService] })
export class OrdersModule {}
