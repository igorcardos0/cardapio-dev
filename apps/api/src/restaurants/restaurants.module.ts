import { Body, Controller, Get, HttpCode, Module, Param, Patch, Post, Put, Query } from "@nestjs/common";
import { z } from "zod";
import type { Restaurant } from "@cardapio/shared/types";
import { AuthUser, CurrentUser, Public, Roles } from "../auth/auth.decorators";
import { parse, qStr } from "../common/validation";
import { toPublicRestaurant } from "../common/mapper";
import { canSeeInternal } from "../auth/scope";

const autorDe = (u: AuthUser) => (u.role === "admin" ? "Super admin" : u.nome);
import { RestaurantsService, type NewRestaurantInput } from "./restaurants.service";

const SEGMENTOS = ["hamburgueria", "japones", "pizzaria", "acai", "marmita", "padaria", "outro"] as const;
const PLANOS = ["basico", "profissional", "premium"] as const;
const STATUS = ["ativo", "suspenso", "trial"] as const;
const obj = z.looseObject({});

const TemaSchema = z.looseObject({ primary: z.string(), primaryForeground: z.string() });

const SETORES = ["cozinha", "balcao", "bar"] as const;
const ETAPAS = ["dados", "aparencia", "cardapio", "entrega", "pagamentos", "integracoes", "publicar"] as const;

const ImpressoraSchema = z.object({
  id: z.string().min(1),
  nome: z.string().min(1).max(80),
  destino: z.enum(["rede", "windows"]),
  endereco: z.string().max(200).default(""),
  setores: z.array(z.enum(SETORES)).default([...SETORES]),
  ativa: z.boolean().default(true),
});

/** sem agenteConfigurado/agenteVistoEm (derivados no servidor) — chaves desconhecidas são descartadas */
const ImpressaoSchema = z
  .object({
    modo: z.enum(["desligado", "navegador", "agente"]),
    automatico: z.enum(["nunca", "ao_receber", "ao_aceitar"]),
    vias: z.number().int().min(1).max(5),
    largura: z.union([z.literal(58), z.literal(80)]),
    imprimirLogo: z.boolean(),
    mostrarPrecos: z.boolean(),
    mensagemRodape: z.string().max(200),
    impressoras: z.array(ImpressoraSchema).max(20),
  })
  .partial();

/** tokens (meta/evolution) NÃO entram aqui: só por PUT /restaurants/:id/secrets */
const WhatsappSchema = z
  .object({
    modoPedido: z.enum(["sistema", "whatsapp", "ambos"]),
    provedor: z.enum(["desligado", "link", "meta", "evolution"]),
    notificarRestaurante: z.boolean(),
    notificarCliente: z.boolean(),
    numeroNotificacao: z.string().max(30),
    meta: z.object({ phoneNumberId: z.string().max(60) }).partial(),
    evolution: z.object({ url: z.string().max(300), instancia: z.string().max(120) }).partial(),
    mensagens: z
      .object({
        pedidoRecebido: z.string().max(1000),
        emPreparo: z.string().max(1000),
        pronto: z.string().max(1000),
        saiuEntrega: z.string().max(1000),
        concluido: z.string().max(1000),
        cancelado: z.string().max(1000),
      })
      .partial(),
  })
  .partial();

const CadastroSchema = z.object({
  tipo: z.enum(["cnpj", "cpf"]),
  documento: z.string().max(30),
  razaoSocial: z.string().max(200).optional(),
  nomeFantasia: z.string().max(200).optional(),
  inscricaoEstadual: z.string().max(40).optional(),
  responsavel: z.string().max(120).optional(),
  emailFinanceiro: z.string().max(200).optional(),
  observacoes: z.string().max(2000).optional(),
});

const OnboardingSchema = z
  .object({ concluidas: z.array(z.enum(ETAPAS)), publicado: z.boolean(), publicadoEm: z.string().optional() })
  .partial();

const SecretsSchema = z.object({
  mercadopagoAccessToken: z.string().max(400).optional(),
  mercadopagoPublicKey: z.string().max(400).optional(),
  mercadopagoTeste: z.boolean().optional(),
  metaToken: z.string().max(1000).optional(),
  metaPhoneNumberId: z.string().max(60).optional(),
  evolutionUrl: z.string().max(300).optional(),
  evolutionInstancia: z.string().max(120).optional(),
  evolutionApiKey: z.string().max(400).optional(),
});

/** campos editáveis pelo dono */
const OwnerPatch = z.object({
  nome: z.string().min(1),
  descricao: z.string(),
  segmento: z.enum(SEGMENTOS),
  logoUrl: z.string(),
  capaUrl: z.string(),
  tema: TemaSchema,
  telefone: z.string(),
  whatsapp: z.string(),
  email: z.string(),
  dono: obj,
  endereco: obj,
  horarios: z.array(obj),
  aberturaManual: z.enum(["auto", "aberto", "fechado"]),
  pedidosPausados: z.boolean(),
  pedidoMinimo: z.number().min(0),
  tempoPreparo: z.number().min(0),
  nota: z.number(),
  avaliacoes: z.number(),
  entrega: obj,
  pagamento: obj,
  pixels: obj,
  cadastro: CadastroSchema,
  impressao: ImpressaoSchema,
  whatsappConfig: WhatsappSchema,
  onboarding: OnboardingSchema,
}).partial();

/** admin também muda slug/plano/status */
const AdminPatch = OwnerPatch.extend({ slug: z.string().min(1), plano: z.enum(PLANOS), status: z.enum(STATUS) }).partial();

const NewRestaurantSchema = z.object({
  nome: z.string().min(1),
  slug: z.string().default(""),
  descricao: z.string().default(""),
  segmento: z.enum(SEGMENTOS),
  telefone: z.string().default(""),
  whatsapp: z.string().optional(),
  email: z.string().optional(),
  /** endereço completo (formato novo); bairro/rua/numero soltos continuam aceitos */
  endereco: z
    .object({
      rua: z.string().default(""),
      numero: z.string().default(""),
      complemento: z.string().optional(),
      bairro: z.string().default(""),
      cidade: z.string().default(""),
      uf: z.string().default(""),
      cep: z.string().optional(),
      referencia: z.string().optional(),
    })
    .optional(),
  bairro: z.string().default(""),
  rua: z.string().default(""),
  numero: z.string().default(""),
  cadastro: CadastroSchema.optional(),
  dono: z.object({
    nome: z.string().min(1),
    email: z.string().email(),
    whatsapp: z.string().default(""),
    senha: z.string().min(8, "a senha precisa de pelo menos 8 caracteres").max(100).optional(),
  }),
  tema: TemaSchema,
  trial: z.boolean().default(false),
  usarCardapioExemplo: z.boolean().default(false),
  publicar: z.boolean().default(false),
  plano: z.enum(PLANOS).default("basico"),
});

@Controller()
export class RestaurantsController {
  constructor(private restaurants: RestaurantsService) {}

  @Public()
  @Get("restaurants")
  async list(@CurrentUser() user?: AuthUser) {
    const all = await this.restaurants.list();
    return all.map((r) => (canSeeInternal(user, r.id) ? r : toPublicRestaurant(r)));
  }

  @Get("restaurants/slug-available")
  async slugAvailable(@Query("slug") slug?: string, @Query("exceptId") exceptId?: string) {
    return { available: await this.restaurants.isSlugAvailable(slug ?? "", qStr(exceptId)) };
  }

  @Get("restaurants/:rid")
  get(@Param("rid") rid: string) {
    return this.restaurants.get(rid);
  }

  @Patch("restaurants/:rid")
  update(@CurrentUser() user: AuthUser, @Param("rid") rid: string, @Body() body: unknown) {
    const patch = user.role === "admin" ? parse(AdminPatch, body) : parse(OwnerPatch, body);
    return this.restaurants.update(rid, patch as Partial<Restaurant>, user.role === "admin" ? "Super admin" : user.nome);
  }

  @Put("restaurants/:rid/secrets")
  secrets(@CurrentUser() user: AuthUser, @Param("rid") rid: string, @Body() body: unknown) {
    return this.restaurants.updateSecrets(rid, parse(SecretsSchema, body), autorDe(user));
  }

  @Post("restaurants/:rid/publish")
  @HttpCode(200)
  publish(@CurrentUser() user: AuthUser, @Param("rid") rid: string, @Body() body: unknown) {
    return this.restaurants.publish(rid, parse(z.object({ publicado: z.boolean().default(true) }), body).publicado, autorDe(user));
  }

  @Roles("admin")
  @Post("admin/restaurants/:rid/reset-password")
  @HttpCode(200)
  resetPassword(@Param("rid") rid: string) {
    return this.restaurants.resetOwnerPassword(rid);
  }

  @Patch("restaurants/:rid/payment-settings")
  paymentSettings(@Param("rid") rid: string, @Body() body: unknown) {
    return this.restaurants.updatePaymentSettings(rid, parse(obj, body) as Partial<Restaurant["pagamento"]>);
  }

  @Roles("admin")
  @Post("admin/restaurants")
  create(@Body() body: unknown) {
    return this.restaurants.create(parse(NewRestaurantSchema, body) as unknown as NewRestaurantInput);
  }

  @Roles("admin")
  @Patch("admin/restaurants/:rid/status")
  setStatus(@Param("rid") rid: string, @Body() body: unknown) {
    return this.restaurants.setStatus(rid, parse(z.object({ status: z.enum(STATUS) }), body).status);
  }

  @Roles("admin")
  @Patch("admin/restaurants/:rid/plan")
  setPlan(@Param("rid") rid: string, @Body() body: unknown) {
    return this.restaurants.setPlan(rid, parse(z.object({ plano: z.enum(PLANOS) }), body).plano);
  }

  @Public()
  @Get("public/restaurants/:slug")
  async bySlug(@CurrentUser() user: AuthUser | undefined, @Param("slug") slug: string) {
    const r = await this.restaurants.bySlug(slug);
    return canSeeInternal(user, r.id) ? r : toPublicRestaurant(r);
  }

  @Public()
  @Get("public/menu/:slug")
  menu(@CurrentUser() user: AuthUser | undefined, @Param("slug") slug: string) {
    return this.restaurants.menu(slug, user);
  }
}

@Module({ providers: [RestaurantsService], controllers: [RestaurantsController], exports: [RestaurantsService] })
export class RestaurantsModule {}
