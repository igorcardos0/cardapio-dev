/**
 * Regras automáticas pós-pedido (impressão pelo agente e WhatsApp). Sempre assíncronas:
 * rodam depois da resposta, e qualquer falha só vai para o log — nunca quebra o pedido.
 */
import { Injectable, Logger, Module } from "@nestjs/common";
import type { Order, StatusPedido } from "@cardapio/shared/types";
import { PrintModule } from "../print/print.module";
import { PrintService } from "../print/print.service";
import { WhatsappModule } from "../whatsapp/whatsapp.module";
import { WhatsappService } from "../whatsapp/whatsapp.service";

@Injectable()
export class OrderHooksService {
  private readonly log = new Logger("Automações");

  constructor(
    private print: PrintService,
    private whatsapp: WhatsappService,
  ) {}

  private later(nome: string, fn: () => Promise<unknown>) {
    setImmediate(() => {
      fn().catch((e) => this.log.warn(`${nome}: ${(e as Error).message}`));
    });
  }

  /** pedido ficou "novo" (criado já confirmado ou pagamento aprovado) */
  orderConfirmed(order: Order) {
    this.later("impressão ao receber", () => this.print.autoPrint(order, "ao_receber"));
    this.later("whatsapp pedido confirmado", () => this.whatsapp.onOrderConfirmed(order));
  }

  /** mudança de status pelo painel */
  statusChanged(order: Order, prev: StatusPedido) {
    const status = order.status;
    if (prev === "aguardando_pagamento" && status !== "cancelado") this.orderConfirmed(order);
    if (status === "em_preparo") this.later("impressão ao aceitar", () => this.print.autoPrint(order, "ao_aceitar"));
    this.later("whatsapp status", () => this.whatsapp.onStatusChanged(order, status));
  }
}

@Module({ imports: [PrintModule, WhatsappModule], providers: [OrderHooksService], exports: [OrderHooksService] })
export class OperationsModule {}
