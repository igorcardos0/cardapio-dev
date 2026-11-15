import { Body, Controller, Get, Injectable, Module, Param, Patch } from "@nestjs/common";
import { z } from "zod";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { toLanding, toPublicRestaurant, toRestaurant } from "../common/mapper";
import { onboardingDe } from "@cardapio/shared/defaults";
import { canSeeInternal } from "../auth/scope";
import { naoPublicado } from "../restaurants/restaurants.service";
import { notFound } from "../common/errors";
import { parse } from "../common/validation";
import { AuthUser, CurrentUser, Public, RequiresFeature } from "../auth/auth.decorators";

const LandingPatch = z
  .object({
    ativa: z.boolean(),
    titulo: z.string(),
    subtitulo: z.string(),
    imagemFundoUrl: z.string(),
    videoFundoUrl: z.string().nullable(),
    textoBotao: z.string(),
    destaque: z.string().nullable(),
    mostrarHorario: z.boolean(),
    mostrarEndereco: z.boolean(),
    mostrarWhatsapp: z.boolean(),
  })
  .partial();

@Injectable()
export class LandingService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  async get(restaurantId: string) {
    const l = await this.prisma.landingPage.findUnique({ where: { restaurantId } });
    if (!l) throw notFound("Landing");
    return toLanding(l);
  }

  async bySlug(slug: string, user?: AuthUser) {
    const r = await this.prisma.restaurant.findUnique({ where: { slug }, include: { landing: true } });
    if (!r || !r.landing) throw notFound("Landing");
    const { landing, ...row } = r;
    const restaurant = toRestaurant(row);
    const interno = canSeeInternal(user, restaurant.id);
    if (!onboardingDe(restaurant).publicado && !interno) throw naoPublicado(restaurant.nome);
    return { restaurant: interno ? restaurant : toPublicRestaurant(restaurant), landing: toLanding(landing) };
  }

  async update(restaurantId: string, patch: z.infer<typeof LandingPatch>) {
    await this.get(restaurantId);
    const l = await this.prisma.landingPage.update({ where: { restaurantId }, data: patch });
    this.events.emit("landing", restaurantId, restaurantId);
    return toLanding(l);
  }
}

@Controller()
export class LandingController {
  constructor(private landing: LandingService) {}

  @Public()
  @Get("public/landing/:slug")
  bySlug(@CurrentUser() user: AuthUser | undefined, @Param("slug") slug: string) {
    return this.landing.bySlug(slug, user);
  }

  @RequiresFeature("landing")
  @Get("restaurants/:rid/landing")
  get(@Param("rid") rid: string) {
    return this.landing.get(rid);
  }

  @RequiresFeature("landing")
  @Patch("restaurants/:rid/landing")
  update(@Param("rid") rid: string, @Body() body: unknown) {
    return this.landing.update(rid, parse(LandingPatch, body));
  }
}

@Module({ providers: [LandingService], controllers: [LandingController], exports: [LandingService] })
export class LandingModule {}
