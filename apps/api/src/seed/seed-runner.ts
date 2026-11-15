import { Prisma, PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { generateFull } from "@cardapio/shared/seed";
import { DEFAULT_IMPRESSAO, DEFAULT_ONBOARDING_CONCLUIDO, DEFAULT_WHATSAPP } from "@cardapio/shared/defaults";
import { setorPorCategoria } from "../restaurants/setor";

/**
 * Seed completo: apaga tudo e insere generateFull(now) (6 restaurantes, ~90 dias de pedidos).
 * Contas: admin@cardapio.pro + o e-mail do dono de cada restaurante, todas com a senha DEMO_PASSWORD (padrão "demo1234").
 */
export const ADMIN_EMAIL = "admin@cardapio.pro";

const TABLES = [
  "print_jobs", "notification_log", "funnel_events", "funnel_daily", "tracking_sessions", "order_attributions", "payments", "orders", "customers", "coupons",
  "landing_pages", "tracked_links", "subscriptions", "activity_log", "ad_spend", "products", "categories", "delivery_zones",
  "users", "restaurants", "platform_settings",
];

type Db = PrismaClient | Prisma.TransactionClient;

async function chunked<T>(rows: T[], size: number, fn: (part: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size));
}

export interface SeedResult {
  restaurants: number;
  orders: number;
  payments: number;
  customers: number;
  funnel: number;
  ms: number;
}

export async function runSeed(prisma: PrismaClient, opts: { now?: number; password?: string; log?: (m: string) => void } = {}): Promise<SeedResult> {
  const t0 = Date.now();
  const log = opts.log ?? (() => {});
  const ds = generateFull(opts.now ?? Date.now());
  log(`dataset gerado em ${Date.now() - t0} ms (${ds.orders.length} pedidos)`);
  const senhaHash = await bcrypt.hash(opts.password ?? process.env.DEMO_PASSWORD ?? "demo1234", 10);
  const any = <T>(v: unknown) => v as T;

  await prisma.$transaction(
    async (tx: Db) => {
      await tx.$executeRawUnsafe(`TRUNCATE TABLE ${TABLES.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
      await tx.platformSettings.create({ data: { id: 1, ...ds.platform, precos: ds.platform.precos } });
      // v2: catálogo já publicado, integrações nos padrões e pagamento simulado (mock)
      await tx.restaurant.createMany({
        data: ds.restaurants.map((r) =>
          any<Prisma.RestaurantCreateManyInput>({
            ...r,
            orderCounter: ds.counters[r.id] ?? 1000,
            pagamento: { ...r.pagamento, provedor: "mock" },
            impressao: DEFAULT_IMPRESSAO,
            whatsappConfig: DEFAULT_WHATSAPP,
            onboarding: { ...DEFAULT_ONBOARDING_CONCLUIDO, publicadoEm: r.dataCriacao },
            cadastro: { tipo: "cnpj", documento: r.pagamento.chavePix, razaoSocial: `${r.nome} Ltda`, nomeFantasia: r.nome, responsavel: r.dono.nome, emailFinanceiro: r.dono.email },
          }),
        ),
      });
      await tx.user.createMany({
        data: [
          { id: "usr_admin", email: ADMIN_EMAIL, nome: "Super admin", senhaHash, role: "admin" },
          ...ds.restaurants.map((r) => ({ id: `usr_${r.id}`, email: r.dono.email.toLowerCase(), nome: r.dono.nome, senhaHash, role: "dono", restaurantId: r.id })),
        ],
        skipDuplicates: true,
      });
      await tx.category.createMany({ data: ds.categories });
      const catNome = new Map(ds.categories.map((c) => [c.id, c.nome]));
      await tx.product.createMany({ data: any<Prisma.ProductCreateManyInput[]>(ds.products.map((p) => ({ ...p, setor: setorPorCategoria(catNome.get(p.categoryId)) ?? null }))) });
      await tx.deliveryZone.createMany({ data: ds.zones });
      await chunked(ds.customers, 2000, (part) => tx.customer.createMany({ data: any<Prisma.CustomerCreateManyInput[]>(part) }));
      await tx.coupon.createMany({ data: ds.coupons });
      await tx.landingPage.createMany({ data: ds.landingPages });
      await tx.trackedLink.createMany({ data: ds.trackedLinks });
      await tx.subscription.createMany({ data: any<Prisma.SubscriptionCreateManyInput[]>(ds.subscriptions) });
      await tx.activityLog.createMany({ data: ds.activity });
      await tx.adSpend.createMany({ data: ds.adSpend });
      log(`cadastros inseridos em ${Date.now() - t0} ms`);
      await chunked(ds.orders, 1500, (part) =>
        tx.order.createMany({
          data: part.map((o) => any<Prisma.OrderCreateManyInput>({ ...o, origemCanal: o.origem.origem, utmCampaign: o.origem.utm_campaign ?? null, aoVivo: !!o.aoVivo })),
        }),
      );
      log(`pedidos inseridos em ${Date.now() - t0} ms`);
      await chunked(ds.payments, 2000, (part) => tx.payment.createMany({ data: any<Prisma.PaymentCreateManyInput[]>(part) }));
      await chunked(ds.attributions, 2500, (part) => tx.orderAttribution.createMany({ data: any<Prisma.OrderAttributionCreateManyInput[]>(part) }));
      await chunked(ds.funnel, 3000, (part) => tx.funnelDaily.createMany({ data: any<Prisma.FunnelDailyCreateManyInput[]>(part) }));
      if (ds.sessions.length) await chunked(ds.sessions, 2000, (part) => tx.trackingSession.createMany({ data: any<Prisma.TrackingSessionCreateManyInput[]>(part) }));
      if (ds.events.length) await chunked(ds.events, 3000, (part) => tx.funnelEvent.createMany({ data: any<Prisma.FunnelEventCreateManyInput[]>(part) }));
    },
    { timeout: 300_000, maxWait: 20_000 },
  );
  const ms = Date.now() - t0;
  log(`seed concluído em ${ms} ms`);
  return { restaurants: ds.restaurants.length, orders: ds.orders.length, payments: ds.payments.length, customers: ds.customers.length, funnel: ds.funnel.length, ms };
}
