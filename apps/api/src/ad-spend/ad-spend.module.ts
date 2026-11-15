import { Body, Controller, Delete, Get, Injectable, Module, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { uid } from "@cardapio/shared/random";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { toAdSpend } from "../common/mapper";
import { badRequest, notFound } from "../common/errors";
import { isoDate, parse } from "../common/validation";
import { AuthUser, CurrentUser, RequiresFeature } from "../auth/auth.decorators";
import { assertOwns } from "../auth/scope";

const AdSpendSchema = z.object({
  id: z.string().optional(),
  restaurantId: z.string().min(1),
  campanha: z.string().min(1),
  plataforma: z.enum(["meta", "google", "tiktok", "outro"]),
  inicio: isoDate,
  fim: isoDate,
  valor: z.number().min(0),
});

@Injectable()
export class AdSpendService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  async list(restaurantId: string) {
    const rows = await this.prisma.adSpend.findMany({ where: { restaurantId }, orderBy: [{ inicio: "desc" }, { campanha: "asc" }] });
    return rows.map(toAdSpend);
  }

  async save(user: AuthUser, input: z.infer<typeof AdSpendSchema>) {
    if (input.fim.getTime() < input.inicio.getTime()) throw badRequest("A data final precisa ser depois da inicial");
    if (input.id) {
      const prev = await this.prisma.adSpend.findUnique({ where: { id: input.id }, select: { restaurantId: true } });
      if (prev) assertOwns(user, prev.restaurantId);
    }
    const data = { ...input, id: input.id ?? uid("ad_") };
    const row = await this.prisma.adSpend.upsert({ where: { id: data.id }, create: data, update: data });
    this.events.emit("ad-spend", row.restaurantId, row.id);
    return toAdSpend(row);
  }

  async remove(user: AuthUser, id: string) {
    const a = await this.prisma.adSpend.findUnique({ where: { id } });
    if (!a) throw notFound("Investimento");
    assertOwns(user, a.restaurantId);
    await this.prisma.adSpend.delete({ where: { id } });
    this.events.emit("ad-spend", a.restaurantId, id);
    return { ok: true };
  }
}

@Controller()
export class AdSpendController {
  constructor(private adSpend: AdSpendService) {}

  @RequiresFeature("roi_campanhas")
  @Get("restaurants/:rid/ad-spend")
  list(@Param("rid") rid: string) {
    return this.adSpend.list(rid);
  }

  @RequiresFeature("roi_campanhas")
  @Post("ad-spend")
  save(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    return this.adSpend.save(u, parse(AdSpendSchema, body));
  }

  @RequiresFeature("roi_campanhas")
  @Delete("ad-spend/:id")
  remove(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.adSpend.remove(u, id);
  }
}

@Module({ providers: [AdSpendService], controllers: [AdSpendController] })
export class AdSpendModule {}
