import { Body, Controller, Get, Global, Injectable, Module, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { uid } from "@cardapio/shared/random";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { toActivity } from "../common/mapper";
import { parse, qInt, qStr } from "../common/validation";
import { AuthUser, CurrentUser } from "../auth/auth.decorators";
import { scopedRid } from "../auth/scope";

@Injectable()
export class ActivityService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  async log(restaurantId: string | undefined | null, autor: string, acao: string) {
    const row = await this.prisma.activityLog.create({ data: { id: uid("act_"), restaurantId: restaurantId ?? null, em: new Date(), autor, acao } });
    this.events.emit("activity", restaurantId, row.id);
    return toActivity(row);
  }

  async list(restaurantId?: string, limit?: number) {
    const rows = await this.prisma.activityLog.findMany({ where: restaurantId ? { restaurantId } : {}, orderBy: { em: "desc" }, take: limit });
    return rows.map(toActivity);
  }
}

const LogSchema = z.object({ restaurantId: z.string().optional(), autor: z.string().min(1), acao: z.string().min(1) });

@Controller("activity")
export class ActivityController {
  constructor(private activity: ActivityService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: Record<string, unknown>) {
    return this.activity.list(scopedRid(user, qStr(q.restaurantId)), qInt(q.limit));
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const b = parse(LogSchema, body);
    const rid = user.role === "dono" ? user.restaurantId : b.restaurantId;
    return this.activity.log(rid, b.autor, b.acao);
  }
}

@Global()
@Module({ providers: [ActivityService], controllers: [ActivityController], exports: [ActivityService] })
export class ActivityModule {}
