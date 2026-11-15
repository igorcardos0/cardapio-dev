import { Body, Controller, Get, HttpCode, Injectable, Module, Param, Patch, Post } from "@nestjs/common";
import { z } from "zod";
import type { Invoice, PlatformSettings, StatusAssinatura } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { json, toPlatform, toSubscription } from "../common/mapper";
import { notFound } from "../common/errors";
import { parse } from "../common/validation";
import { Public, Roles } from "../auth/auth.decorators";
import { ActivityService } from "../activity/activity.module";

const SettingsPatch = z
  .object({
    nome: z.string().min(1),
    taxaTransacao: z.number().min(0).max(100),
    precos: z.object({ basico: z.number().min(0), profissional: z.number().min(0), premium: z.number().min(0) }).partial(),
    diasTrial: z.number().int().min(0),
  })
  .partial();

@Injectable()
export class PlatformService {
  constructor(private prisma: PrismaService, private events: EventsService, private activity: ActivityService) {}

  async settings(): Promise<PlatformSettings> {
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    if (!ps) throw notFound("Configuração da plataforma");
    return toPlatform(ps);
  }

  /** muda configurações; preços novos atualizam o valor das assinaturas pelo plano */
  async updateSettings(patch: z.infer<typeof SettingsPatch>) {
    const cur = await this.settings();
    const precos = { ...cur.precos, ...(patch.precos ?? {}) };
    const next: PlatformSettings = { ...cur, ...patch, precos };
    await this.prisma.platformSettings.update({ where: { id: 1 }, data: { nome: next.nome, taxaTransacao: next.taxaTransacao, diasTrial: next.diasTrial, precos: json(precos) } });
    if (patch.precos) {
      for (const plano of Object.keys(precos) as (keyof typeof precos)[]) {
        await this.prisma.subscription.updateMany({ where: { plano }, data: { valor: precos[plano] } });
      }
      this.events.emit("subscriptions");
    }
    this.events.emit("platform");
    return next;
  }

  async subscriptions() {
    const rows = await this.prisma.subscription.findMany();
    return rows.map(toSubscription).sort((a, b) => a.restaurantId.localeCompare(b.restaurantId, undefined, { numeric: true }));
  }

  async subscription(restaurantId: string) {
    const s = await this.prisma.subscription.findUnique({ where: { restaurantId } });
    if (!s) throw notFound("Assinatura");
    return toSubscription(s);
  }

  async setSubscriptionStatus(restaurantId: string, status: StatusAssinatura) {
    await this.subscription(restaurantId);
    const s = await this.prisma.subscription.update({ where: { restaurantId }, data: { status } });
    this.events.emit("subscriptions", restaurantId, restaurantId);
    return toSubscription(s);
  }

  /** baixa manual das faturas abertas/atrasadas */
  async payInvoices(restaurantId: string) {
    const s = await this.subscription(restaurantId);
    const agora = new Date().toISOString();
    const faturas: Invoice[] = s.faturas.map((f) => (f.status !== "paga" ? { ...f, status: "paga", pagaEm: agora } : f));
    const saved = await this.prisma.subscription.update({
      where: { restaurantId },
      data: { faturas: json(faturas), ...(s.status === "inadimplente" ? { status: "ativa" } : {}) },
    });
    await this.activity.log(restaurantId, "Super admin", "Baixa manual de faturas");
    this.events.emit("subscriptions", restaurantId, restaurantId);
    return toSubscription(saved);
  }
}

@Controller()
export class PlatformController {
  constructor(private platform: PlatformService) {}

  @Public()
  @Get("platform/settings")
  settings() {
    return this.platform.settings();
  }

  @Roles("admin")
  @Patch("admin/platform/settings")
  update(@Body() body: unknown) {
    return this.platform.updateSettings(parse(SettingsPatch, body));
  }

  @Roles("admin")
  @Get("admin/subscriptions")
  subscriptions() {
    return this.platform.subscriptions();
  }

  @Get("subscriptions/:restaurantId")
  subscription(@Param("restaurantId") rid: string) {
    return this.platform.subscription(rid);
  }

  @Roles("admin")
  @Patch("admin/subscriptions/:restaurantId/status")
  setStatus(@Param("restaurantId") rid: string, @Body() body: unknown) {
    return this.platform.setSubscriptionStatus(rid, parse(z.object({ status: z.enum(["ativa", "inadimplente", "trial", "cancelada"]) }), body).status);
  }

  @Roles("admin")
  @Post("admin/subscriptions/:restaurantId/pay-invoices")
  @HttpCode(200)
  payInvoices(@Param("restaurantId") rid: string) {
    return this.platform.payInvoices(rid);
  }
}

@Module({ providers: [PlatformService], controllers: [PlatformController], exports: [PlatformService] })
export class PlatformModule {}
