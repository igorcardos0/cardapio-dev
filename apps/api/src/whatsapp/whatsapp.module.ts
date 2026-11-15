import { Body, Controller, Get, HttpCode, Module, Param, Post, Query } from "@nestjs/common";
import { z } from "zod";
import type { StatusPedido } from "@cardapio/shared/types";
import { AuthUser, CurrentUser } from "../auth/auth.decorators";
import { parse, qInt, qStr } from "../common/validation";
import { badRequest } from "../common/errors";
import { WhatsappService } from "./whatsapp.service";

const STATUS = ["aguardando_pagamento", "novo", "em_preparo", "pronto", "em_entrega", "concluido", "cancelado"];

@Controller()
export class WhatsappController {
  constructor(private whatsapp: WhatsappService) {}

  @Post("restaurants/:rid/whatsapp/test")
  @HttpCode(200)
  test(@Param("rid") rid: string, @Body() body: unknown) {
    return this.whatsapp.test(rid, parse(z.object({ numero: z.string().min(8) }), body).numero);
  }

  @Get("restaurants/:rid/notifications")
  list(@Param("rid") rid: string, @Query("limit") limit?: string) {
    return this.whatsapp.list(rid, qInt(limit) ?? 50);
  }

  @Get("orders/:id/whatsapp")
  orderLink(@CurrentUser() u: AuthUser, @Param("id") id: string, @Query("para") para?: string, @Query("status") status?: string) {
    const p = qStr(para) ?? "cliente";
    if (p !== "cliente" && p !== "restaurante") throw badRequest("para: use cliente ou restaurante");
    const st = qStr(status);
    if (st && !STATUS.includes(st)) throw badRequest(`status inválido: ${st}`);
    return this.whatsapp.orderLink(u, id, p, st as StatusPedido | undefined);
  }
}

@Module({ providers: [WhatsappService], controllers: [WhatsappController], exports: [WhatsappService] })
export class WhatsappModule {}
