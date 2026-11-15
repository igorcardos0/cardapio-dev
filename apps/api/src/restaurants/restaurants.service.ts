import { HttpException, Injectable } from "@nestjs/common";
import { addDays } from "date-fns";
import bcrypt from "bcryptjs";
import { CATALOG, IMG, img } from "@cardapio/shared/catalog";
import { catalogToEntities } from "@cardapio/shared/seed";
import { iniciais, slugify } from "@cardapio/shared/format";
import { isGeneratedLogo, logoSvgDataUrl } from "@cardapio/shared/theme";
import { uid } from "@cardapio/shared/random";
import { DEFAULT_IMPRESSAO, DEFAULT_ONBOARDING_NOVO, DEFAULT_WHATSAPP, impressaoDe, onboardingDe, whatsappDe } from "@cardapio/shared/defaults";
import type { PlanoId } from "@cardapio/shared/plans";
import type {
  Category, ConfigPagamento, DadosCadastrais, Endereco, EtapaOnboarding, Horario, PlatformSettings, Product, Restaurant, Segmento, StatusRestaurante, Tema,
} from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { ActivityService } from "../activity/activity.module";
import { json, restaurantToRow, toCategory, toProduct, toPublicRestaurant, toRestaurant, toZone } from "../common/mapper";
import { badRequest, notFound } from "../common/errors";
import { segredosDe, senhaTemporaria, type Segredos } from "../common/secrets";
import { canSeeInternal } from "../auth/scope";
import type { AuthUser } from "../auth/auth.decorators";
import { setorPorCategoria } from "./setor";

const RESERVADOS = ["admin", "painel", "login", "demo", "lp", "api", "checkout"];

export interface NewRestaurantInput {
  nome: string;
  slug: string;
  descricao: string;
  segmento: Segmento;
  telefone: string;
  whatsapp?: string;
  email?: string;
  endereco?: Endereco;
  bairro: string;
  rua: string;
  numero: string;
  cadastro?: DadosCadastrais;
  dono: { nome: string; email: string; whatsapp: string; senha?: string };
  tema: Tema;
  trial: boolean;
  usarCardapioExemplo: boolean;
  publicar?: boolean;
  plano?: PlanoId;
}

export interface SecretsInput {
  mercadopagoAccessToken?: string;
  mercadopagoPublicKey?: string;
  mercadopagoTeste?: boolean;
  metaToken?: string;
  metaPhoneNumberId?: string;
  evolutionUrl?: string;
  evolutionInstancia?: string;
  evolutionApiKey?: string;
}

const horariosPadrao = (): Horario[] => ([0, 1, 2, 3, 4, 5, 6] as const).map((dia) => ({ dia, aberto: true, abre: "11:00", fecha: "23:00" }));

/** 404 do cardápio/landing ainda não publicado (o web mostra "em breve") */
export const naoPublicado = (nome: string) => new HttpException({ statusCode: 404, message: "Este cardápio ainda não foi publicado", code: "nao_publicado", nome }, 404);

/** remove chaves undefined (para não apagar campos no merge) */
const definidos = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

@Injectable()
export class RestaurantsService {
  constructor(
    private prisma: PrismaService,
    private events: EventsService,
    private activity: ActivityService,
  ) {}

  async list(): Promise<Restaurant[]> {
    const rows = await this.prisma.restaurant.findMany();
    return rows.map(toRestaurant).sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));
  }

  async get(id: string): Promise<Restaurant> {
    const r = await this.prisma.restaurant.findUnique({ where: { id } });
    if (!r) throw notFound("Restaurante");
    return toRestaurant(r);
  }

  async bySlug(slug: string): Promise<Restaurant> {
    const r = await this.prisma.restaurant.findUnique({ where: { slug } });
    if (!r) throw notFound("Restaurante");
    return toRestaurant(r);
  }

  /** cardápio público: 404 nao_publicado antes de publicar, exceto para o dono/admin (preview) */
  async menu(slug: string, user?: AuthUser) {
    const full = await this.bySlug(slug);
    const interno = canSeeInternal(user, full.id);
    if (!onboardingDe(full).publicado && !interno) throw naoPublicado(full.nome);
    const restaurant = interno ? full : toPublicRestaurant(full);
    const [cats, prods, zones] = await Promise.all([
      this.prisma.category.findMany({ where: { restaurantId: restaurant.id, ativa: true }, orderBy: { ordem: "asc" } }),
      this.prisma.product.findMany({ where: { restaurantId: restaurant.id }, orderBy: { ordem: "asc" } }),
      this.prisma.deliveryZone.findMany({ where: { restaurantId: restaurant.id, ativa: true } }),
    ]);
    const catIds = new Set(cats.map((c) => c.id));
    return {
      restaurant,
      categories: cats.map(toCategory),
      products: prods.filter((p) => catIds.has(p.categoryId)).map(toProduct),
      zones: zones.map(toZone).sort((a, b) => a.bairro.localeCompare(b.bairro, "pt-BR")),
    };
  }

  async isSlugAvailable(slug: string, exceptId?: string) {
    const s = slugify(slug);
    if (!s || RESERVADOS.includes(s)) return false;
    const r = await this.prisma.restaurant.findUnique({ where: { slug: s }, select: { id: true } });
    return !r || r.id === exceptId;
  }

  async update(id: string, patchIn: Partial<Restaurant>, autor?: string): Promise<Restaurant> {
    const cur = await this.get(id);
    const patch: Partial<Restaurant> = { ...patchIn };
    delete (patch as Record<string, unknown>).id;
    if (patch.slug !== undefined) {
      patch.slug = slugify(patch.slug);
      if (patch.slug !== cur.slug && !(await this.isSlugAvailable(patch.slug, id))) throw badRequest("Este endereço (slug) já está em uso", "slug");
    }
    if (patch.tema) patch.tema = { ...cur.tema, ...patch.tema };
    if (patch.pagamento) {
      const p = patch.pagamento as Partial<ConfigPagamento>;
      if (p.provedor !== undefined && p.provedor !== "mock" && p.provedor !== "mercadopago") throw badRequest("pagamento.provedor: use mock ou mercadopago");
      // só publicKey/teste do Mercado Pago vêm do cliente; o access token só por /secrets
      const mpIn = p.mercadopago as Record<string, unknown> | undefined;
      const mp = mpIn
        ? { ...cur.pagamento.mercadopago, ...definidos({ publicKey: typeof mpIn.publicKey === "string" ? mpIn.publicKey : undefined, teste: typeof mpIn.teste === "boolean" ? mpIn.teste : undefined }) }
        : cur.pagamento.mercadopago;
      patch.pagamento = { ...cur.pagamento, ...p, metodos: { ...cur.pagamento.metodos, ...(p.metodos ?? {}) }, mercadopago: mp };
    }
    if (patch.entrega) patch.entrega = { ...cur.entrega, ...patch.entrega };
    if (patch.impressao) {
      const atual = impressaoDe(cur);
      patch.impressao = { ...atual, ...patch.impressao, agenteVistoEm: atual.agenteVistoEm };
    }
    if (patch.whatsappConfig) {
      const atual = whatsappDe(cur);
      const w = patch.whatsappConfig;
      patch.whatsappConfig = {
        ...atual,
        ...w,
        mensagens: { ...atual.mensagens, ...(w.mensagens ?? {}) },
        meta: { ...(atual.meta ?? {}), ...(w.meta ?? {}) },
        evolution: { ...(atual.evolution ?? {}), ...(w.evolution ?? {}) },
      };
    }
    if (patch.onboarding) {
      const atual = onboardingDe(cur);
      patch.onboarding = { ...atual, ...patch.onboarding, concluidas: [...new Set(patch.onboarding.concluidas ?? atual.concluidas)] };
      if (patch.onboarding.publicado && !atual.publicado) patch.onboarding.publicadoEm = new Date().toISOString();
    }
    const logo = patch.logoUrl ?? cur.logoUrl;
    // tema novo → logo gerado (iniciais) acompanha a cor
    if (patch.tema && isGeneratedLogo(logo)) {
      patch.logoUrl = logoSvgDataUrl(iniciais(patch.nome ?? cur.nome) || "R", patch.tema.primary, patch.tema.primaryForeground);
    }
    const next = { ...cur, ...patch } as Restaurant;
    const { id: _id, ...data } = restaurantToRow(next);
    const saved = await this.prisma.restaurant.update({ where: { id }, data });
    if (patch.plano && patch.plano !== cur.plano) await this.syncSubscriptionPlan(id, patch.plano);
    if (patch.status && patch.status !== cur.status && autor) await this.activity.log(id, autor, patch.status === "suspenso" ? "Restaurante suspenso" : "Restaurante reativado");
    this.events.emit("restaurants", id, id);
    return toRestaurant(saved);
  }

  async updatePaymentSettings(id: string, patch: Partial<ConfigPagamento>) {
    return this.update(id, { pagamento: patch as ConfigPagamento });
  }

  /** PUT /restaurants/:id/secrets — string vazia apaga; segredos nunca voltam na resposta */
  async updateSecrets(id: string, input: SecretsInput, autor = "Sistema"): Promise<Restaurant> {
    const row = await this.prisma.restaurant.findUnique({ where: { id } });
    if (!row) throw notFound("Restaurante");
    const cur = toRestaurant(row);
    const segredos: Segredos = { ...segredosDe(row) };
    const set = (k: keyof Segredos, v: string | undefined) => {
      if (v === undefined) return;
      const t = v.trim();
      if (t) segredos[k] = t;
      else delete segredos[k];
    };
    set("mercadopagoAccessToken", input.mercadopagoAccessToken);
    set("metaToken", input.metaToken);
    set("evolutionApiKey", input.evolutionApiKey);

    const opt = (v: string | undefined) => (v === undefined ? undefined : v.trim() || undefined);
    const pagamento = { ...cur.pagamento };
    if (input.mercadopagoPublicKey !== undefined || input.mercadopagoTeste !== undefined) {
      const mp = { ...(pagamento.mercadopago ?? {}) };
      if (input.mercadopagoPublicKey !== undefined) mp.publicKey = opt(input.mercadopagoPublicKey);
      if (input.mercadopagoTeste !== undefined) mp.teste = input.mercadopagoTeste;
      if (input.mercadopagoAccessToken?.trim().startsWith("TEST-") && input.mercadopagoTeste === undefined) mp.teste = true;
      pagamento.mercadopago = mp;
    } else if (input.mercadopagoAccessToken?.trim()) {
      pagamento.mercadopago = { ...(pagamento.mercadopago ?? {}), teste: input.mercadopagoAccessToken.trim().startsWith("TEST-") };
    }
    const w = whatsappDe(cur);
    const whatsappConfig = { ...w, meta: { ...(w.meta ?? {}) }, evolution: { ...(w.evolution ?? {}) } };
    if (input.metaPhoneNumberId !== undefined) whatsappConfig.meta.phoneNumberId = opt(input.metaPhoneNumberId);
    if (input.evolutionUrl !== undefined) {
      const u = opt(input.evolutionUrl);
      if (u && !/^https?:\/\//i.test(u)) throw badRequest("evolutionUrl: informe a URL completa (https://...)");
      whatsappConfig.evolution.url = u?.replace(/\/$/, "");
    }
    if (input.evolutionInstancia !== undefined) whatsappConfig.evolution.instancia = opt(input.evolutionInstancia);

    const { id: _id, ...data } = restaurantToRow({ ...cur, pagamento, whatsappConfig });
    const saved = await this.prisma.restaurant.update({ where: { id }, data: { ...data, segredos: json(segredos) } });
    const mudou = (["mercadopagoAccessToken", "metaToken", "evolutionApiKey"] as const).filter((k) => input[k] !== undefined);
    if (mudou.length) await this.activity.log(id, autor, `Credenciais atualizadas (${mudou.map((k) => ({ mercadopagoAccessToken: "Mercado Pago", metaToken: "WhatsApp Cloud API", evolutionApiKey: "Evolution API" })[k]).join(", ")})`);
    this.events.emit("restaurants", id, id);
    return toRestaurant(saved);
  }

  /** POST /restaurants/:id/publish */
  async publish(id: string, publicado: boolean, autor = "Sistema") {
    const cur = await this.get(id);
    const ob = onboardingDe(cur);
    const concluidas = new Set<EtapaOnboarding>(ob.concluidas);
    if (publicado) concluidas.add("publicar");
    else concluidas.delete("publicar");
    const onboarding = { ...ob, concluidas: [...concluidas], publicado, ...(publicado ? { publicadoEm: ob.publicado && ob.publicadoEm ? ob.publicadoEm : new Date().toISOString() } : {}) };
    if (!publicado) delete (onboarding as { publicadoEm?: string }).publicadoEm;
    const r = await this.update(id, { onboarding });
    await this.activity.log(id, autor, publicado ? "Cardápio publicado" : "Cardápio despublicado");
    return r;
  }

  /** POST /admin/restaurants/:id/reset-password */
  async resetOwnerPassword(id: string) {
    await this.get(id);
    const dono = await this.prisma.user.findFirst({ where: { restaurantId: id, role: "dono" }, orderBy: { criadoEm: "asc" } });
    if (!dono) throw notFound("Usuário dono");
    const senha = senhaTemporaria();
    await this.prisma.user.update({ where: { id: dono.id }, data: { senhaHash: await bcrypt.hash(senha, 10) } });
    await this.activity.log(id, "Super admin", "Senha do dono redefinida");
    return { email: dono.email, senhaTemporaria: senha };
  }

  setStatus(id: string, status: StatusRestaurante, autor = "Super admin") {
    return this.update(id, { status }, autor);
  }

  async setPlan(id: string, plano: PlanoId, autor = "Super admin") {
    const cur = await this.get(id);
    const r = await this.update(id, { plano });
    if (cur.plano === plano) await this.syncSubscriptionPlan(id, plano);
    await this.activity.log(id, autor, `Plano alterado para ${plano}`);
    return r;
  }

  private async syncSubscriptionPlan(restaurantId: string, plano: PlanoId) {
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    const precos = (ps?.precos ?? {}) as PlatformSettings["precos"];
    await this.prisma.subscription.updateMany({ where: { restaurantId }, data: { plano, valor: precos[plano] ?? 0 } });
    this.events.emit("subscriptions", restaurantId, restaurantId);
  }

  /**
   * Cadastro de cliente pelo admin: restaurante + dono (senha informada ou temporária gerada) + assinatura.
   * Nasce com onboarding novo (não publicado, salvo `publicar`), provedor de pagamento `mock` e integrações nos padrões.
   */
  async create(input: NewRestaurantInput): Promise<{ restaurant: Restaurant; acesso: { email: string; senhaTemporaria?: string } }> {
    const slug = slugify(input.slug || input.nome);
    if (!(await this.isSlugAvailable(slug))) throw badRequest("Este endereço (slug) já está em uso", "slug");
    const email = input.dono.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser)
      throw new HttpException({ statusCode: 409, message: "Este e-mail já é usado por outro restaurante. Use outro e-mail para o dono.", code: "email_em_uso" }, 409);
    const plano: PlanoId = input.plano ?? "basico";
    const id = `rst_${slug.replace(/-/g, "_")}_${Date.now().toString(36)}`;
    const base = CATALOG.find((c) => c.segmento === input.segmento) ?? CATALOG[0]!;
    const now = new Date();
    const ps = await this.prisma.platformSettings.findUnique({ where: { id: 1 } });
    const precos = (ps?.precos ?? {}) as PlatformSettings["precos"];
    const diasTrial = ps?.diasTrial ?? 14;
    const valor = precos[plano] ?? 0;
    const e = input.endereco;
    const endereco: Endereco = {
      rua: e?.rua || input.rua || "",
      numero: e?.numero || input.numero || "",
      bairro: e?.bairro || input.bairro || "",
      cidade: e?.cidade || "Indaiatuba",
      uf: (e?.uf || "SP").toUpperCase().slice(0, 2),
      ...definidos({ complemento: e?.complemento || undefined, cep: e?.cep || undefined, referencia: e?.referencia || undefined }),
    };
    const publicar = !!input.publicar;
    const restaurant: Restaurant = {
      id,
      slug,
      nome: input.nome,
      descricao: input.descricao || base.descricao,
      segmento: input.segmento,
      logoUrl: logoSvgDataUrl(iniciais(input.nome) || "R", input.tema.primary, input.tema.primaryForeground),
      capaUrl: img(base.capa, 1600),
      tema: input.tema,
      telefone: input.telefone,
      whatsapp: input.whatsapp || input.dono.whatsapp || input.telefone,
      email: input.email || email,
      dono: { nome: input.dono.nome, email, whatsapp: input.dono.whatsapp },
      endereco,
      horarios: horariosPadrao(),
      status: input.trial ? "trial" : "ativo",
      plano,
      dataCriacao: now.toISOString(),
      aberturaManual: "auto",
      pedidosPausados: false,
      pedidoMinimo: 20,
      tempoPreparo: 20,
      nota: 5,
      avaliacoes: 0,
      entrega: { entregaAtiva: true, retiradaAtiva: true, mesaAtiva: false, tempoEntregaMin: 30, tempoEntregaMax: 50 },
      pagamento: {
        metodos: { pix_online: true, cartao_online: true, dinheiro: true, cartao_entrega: true, pix_entrega: false },
        chavePix: email,
        tipoChavePix: "email",
        contaConectada: false,
        parcelasMax: 3,
        provedor: "mock",
      },
      pixels: {},
      impressao: { ...DEFAULT_IMPRESSAO },
      whatsappConfig: { ...DEFAULT_WHATSAPP },
      onboarding: publicar
        ? { concluidas: [...new Set([...DEFAULT_ONBOARDING_NOVO.concluidas, "publicar" as const])], publicado: true, publicadoEm: now.toISOString() }
        : { ...DEFAULT_ONBOARDING_NOVO, concluidas: [...DEFAULT_ONBOARDING_NOVO.concluidas] },
      ...(input.cadastro ? { cadastro: input.cadastro } : {}),
    };
    const ents = input.usarCardapioExemplo
      ? catalogToEntities(id, base)
      : { categories: [{ id: `${id}_cat1`, restaurantId: id, nome: "Destaques", icone: "Star", ordem: 0, ativa: true }] as Category[], products: [] as Product[] };
    const catNome = new Map(ents.categories.map((c) => [c.id, c.nome]));
    const zonasBase = input.usarCardapioExemplo ? await this.prisma.deliveryZone.findMany({ where: { restaurantId: "rst_1" } }) : [];
    const senhaGerada = input.dono.senha ? undefined : senhaTemporaria();
    const senhaHash = await bcrypt.hash(input.dono.senha ?? senhaGerada!, 10);

    await this.prisma.$transaction(async (tx) => {
      await tx.restaurant.create({ data: { ...restaurantToRow(restaurant), orderCounter: 1000 } });
      await tx.category.createMany({ data: ents.categories });
      if (ents.products.length)
        await tx.product.createMany({
          data: ents.products.map((p) => ({ ...p, precoPromocional: p.precoPromocional ?? null, grupos: json(p.grupos), setor: setorPorCategoria(catNome.get(p.categoryId)) ?? null })),
        });
      if (zonasBase.length) await tx.deliveryZone.createMany({ data: zonasBase.map((z, i) => ({ ...z, id: `${id}_z${i}`, restaurantId: id })) });
      await tx.landingPage.create({
        data: {
          restaurantId: id,
          ativa: true,
          titulo: base.landing.titulo.replace(base.nome, input.nome),
          subtitulo: base.landing.subtitulo,
          imagemFundoUrl: img(base.landing.imagem ?? IMG.restaurant1, 1600),
          textoBotao: "Fazer pedido",
          destaque: "Peça agora pelo cardápio digital",
          mostrarHorario: true,
          mostrarEndereco: true,
          mostrarWhatsapp: true,
        },
      });
      await tx.coupon.create({
        data: { id: `${id}_cp1`, restaurantId: id, codigo: "BEMVINDO10", tipo: "percentual", valor: 10, minimo: 30, validade: addDays(now, 60), usos: 0, limite: 0, ativo: true, receitaGerada: 0 },
      });
      await tx.subscription.create({
        data: {
          restaurantId: id,
          plano,
          valor,
          status: input.trial ? "trial" : "ativa",
          proximoVencimento: addDays(now, input.trial ? diasTrial : 30),
          trialAte: input.trial ? addDays(now, diasTrial) : null,
          faturas: json(input.trial ? [] : [{ id: `${id}_inv1`, competencia: now.toISOString().slice(0, 7), valor, vencimento: addDays(now, 30).toISOString(), status: "aberta" }]),
        },
      });
      await tx.user.create({ data: { id: uid("usr_"), email, nome: input.dono.nome, senhaHash, role: "dono", restaurantId: id } });
      await tx.activityLog.create({ data: { id: uid("act_"), restaurantId: id, em: now, autor: "Super admin", acao: "Cliente cadastrado pelo admin" } });
    });
    this.events.emit("restaurants", id, id);
    return { restaurant: await this.get(id), acesso: { email, ...(senhaGerada ? { senhaTemporaria: senhaGerada } : {}) } };
  }
}
