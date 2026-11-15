import { Body, Controller, Delete, Get, HttpCode, Module, Param, Post, Query } from "@nestjs/common";
import { z } from "zod";
import { AuthUser, CurrentUser, Public, RequiresFeature } from "../auth/auth.decorators";
import { scopedRid } from "../auth/scope";
import { parse, qInt, qStr } from "../common/validation";
import { TrackingService, type NewLinkInput, type StartSessionInput } from "./tracking.service";

const s200 = z.string().max(500).optional();
const ParamsSchema = z
  .object({ utm_source: s200, utm_medium: s200, utm_campaign: s200, utm_content: s200, utm_term: s200, fbclid: s200, gclid: s200, ttclid: s200, lid: s200, sid: s200 })
  .partial();

const StartSchema = z.object({
  restaurantId: z.string().min(1),
  params: ParamsSchema.default({}),
  referrer: z.string().max(2000).optional(),
  page: z.enum(["landing", "cardapio"]),
  sid: z.string().max(200).optional(),
  dispositivo: z.enum(["mobile", "desktop", "tablet"]).default("mobile"),
});

const EVENT_TYPES = ["landing_visita", "landing_clique_pedido", "visita_cardapio", "ver_produto", "add_sacola", "inicio_checkout", "pagamento_gerado", "pedido_pago"] as const;
const EventSchema = z.object({
  restaurantId: z.string().min(1),
  sessionId: z.string().min(1),
  tipo: z.enum(EVENT_TYPES),
  meta: z.looseObject({}).optional(),
});

const LinkSchema = z.object({
  restaurantId: z.string().min(1),
  nome: z.string().min(1),
  destino: z.enum(["landing", "cardapio", "produto"]),
  productId: z.string().optional(),
  preset: z.string().default("personalizado"),
  utm_source: z.string().min(1),
  utm_medium: z.string().min(1),
  utm_campaign: z.string().min(1),
  utm_content: z.string().optional(),
  utm_term: z.string().optional(),
});

@Controller()
export class TrackingController {
  constructor(private tracking: TrackingService) {}

  @Public()
  @Post("public/tracking/sessions")
  @HttpCode(200)
  start(@Body() body: unknown) {
    const b = parse(StartSchema, body);
    const params = Object.fromEntries(Object.entries(b.params).filter(([, v]) => !!v));
    return this.tracking.startSession({ ...b, params, sid: b.sid || params.sid } as StartSessionInput);
  }

  @Public()
  @Get("public/tracking/sessions/:sid")
  session(@Param("sid") sid: string) {
    return this.tracking.getSession(sid);
  }

  @Public()
  @Post("public/tracking/events")
  @HttpCode(200)
  event(@Body() body: unknown) {
    return this.tracking.trackEvent(parse(EventSchema, body));
  }

  @Get("tracking/sessions")
  sessions(@CurrentUser() u: AuthUser, @Query() q: Record<string, unknown>) {
    return this.tracking.listSessions(scopedRid(u, qStr(q.restaurantId)), qInt(q.limit));
  }

  @Get("tracking/events")
  events(@CurrentUser() u: AuthUser, @Query() q: Record<string, unknown>) {
    return this.tracking.listEvents(scopedRid(u, qStr(q.restaurantId)), qInt(q.limit));
  }

  @RequiresFeature("links_rastreados")
  @Get("links")
  links(@CurrentUser() u: AuthUser, @Query("restaurantId") rid?: string) {
    return this.tracking.listLinks(scopedRid(u, qStr(rid)));
  }

  @RequiresFeature("links_rastreados")
  @Post("links")
  createLink(@Body() body: unknown) {
    return this.tracking.createLink(parse(LinkSchema, body) as NewLinkInput);
  }

  @RequiresFeature("links_rastreados")
  @Delete("links/:id")
  deleteLink(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.tracking.deleteLink(u, id);
  }
}

@Module({ providers: [TrackingService], controllers: [TrackingController], exports: [TrackingService] })
export class TrackingModule {}
