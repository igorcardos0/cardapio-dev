-- CreateTable
CREATE TABLE "platform_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nome" TEXT NOT NULL,
    "taxaTransacao" DOUBLE PRECISION NOT NULL,
    "precos" JSONB NOT NULL,
    "diasTrial" INTEGER NOT NULL,

    CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "restaurantId" TEXT,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "restaurants" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "segmento" TEXT NOT NULL,
    "logoUrl" TEXT NOT NULL,
    "capaUrl" TEXT NOT NULL,
    "tema" JSONB NOT NULL,
    "telefone" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "dono" JSONB NOT NULL,
    "endereco" JSONB NOT NULL,
    "horarios" JSONB NOT NULL,
    "status" TEXT NOT NULL,
    "plano" TEXT NOT NULL,
    "dataCriacao" TIMESTAMPTZ NOT NULL,
    "aberturaManual" TEXT NOT NULL,
    "pedidosPausados" BOOLEAN NOT NULL DEFAULT false,
    "pedidoMinimo" DOUBLE PRECISION NOT NULL,
    "tempoPreparo" INTEGER NOT NULL,
    "nota" DOUBLE PRECISION NOT NULL,
    "avaliacoes" INTEGER NOT NULL,
    "entrega" JSONB NOT NULL,
    "pagamento" JSONB NOT NULL,
    "pixels" JSONB NOT NULL,
    "orderCounter" INTEGER NOT NULL DEFAULT 1000,

    CONSTRAINT "restaurants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "icone" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "preco" DOUBLE PRECISION NOT NULL,
    "precoPromocional" DOUBLE PRECISION,
    "imagemUrl" TEXT NOT NULL,
    "selos" TEXT[],
    "disponivel" BOOLEAN NOT NULL DEFAULT true,
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "ordem" DOUBLE PRECISION NOT NULL,
    "grupos" JSONB NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_zones" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "bairro" TEXT NOT NULL,
    "taxa" DOUBLE PRECISION NOT NULL,
    "tempoMin" INTEGER NOT NULL,
    "tempoMax" INTEGER NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "delivery_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "enderecos" JSONB NOT NULL,
    "totalPedidos" INTEGER NOT NULL DEFAULT 0,
    "totalGasto" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ticketMedio" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ultimoPedido" TIMESTAMPTZ,
    "primeiroPedido" TIMESTAMPTZ,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "cliente" JSONB NOT NULL,
    "itens" JSONB NOT NULL,
    "tipo" TEXT NOT NULL,
    "mesa" TEXT,
    "endereco" JSONB,
    "subtotal" DOUBLE PRECISION NOT NULL,
    "taxaEntrega" DOUBLE PRECISION NOT NULL,
    "desconto" DOUBLE PRECISION NOT NULL,
    "total" DOUBLE PRECISION NOT NULL,
    "cupom" TEXT,
    "status" TEXT NOT NULL,
    "historico" JSONB NOT NULL,
    "paymentId" TEXT NOT NULL,
    "metodoPagamento" TEXT NOT NULL,
    "trocoPara" DOUBLE PRECISION,
    "origem" JSONB NOT NULL,
    "origemCanal" TEXT NOT NULL,
    "utmCampaign" TEXT,
    "criadoEm" TIMESTAMPTZ NOT NULL,
    "observacao" TEXT,
    "aoVivo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "metodo" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "taxaPlataforma" DOUBLE PRECISION NOT NULL,
    "valorLiquido" DOUBLE PRECISION NOT NULL,
    "gateway" TEXT NOT NULL,
    "criadoEm" TIMESTAMPTZ NOT NULL,
    "pagoEm" TIMESTAMPTZ,
    "txid" TEXT,
    "e2eId" TEXT,
    "copiaECola" TEXT,
    "expiraEm" TIMESTAMPTZ,
    "pixEventos" JSONB,
    "recuperadoPor" TEXT,
    "bandeira" TEXT,
    "ultimos4" TEXT,
    "parcelas" INTEGER,
    "conciliado" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coupons" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "minimo" DOUBLE PRECISION NOT NULL,
    "validade" TIMESTAMPTZ NOT NULL,
    "usos" INTEGER NOT NULL DEFAULT 0,
    "limite" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "receitaGerada" DOUBLE PRECISION NOT NULL DEFAULT 0,

    CONSTRAINT "coupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "landing_pages" (
    "restaurantId" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    "titulo" TEXT NOT NULL,
    "subtitulo" TEXT NOT NULL,
    "imagemFundoUrl" TEXT NOT NULL,
    "videoFundoUrl" TEXT,
    "textoBotao" TEXT NOT NULL,
    "destaque" TEXT,
    "mostrarHorario" BOOLEAN NOT NULL DEFAULT true,
    "mostrarEndereco" BOOLEAN NOT NULL DEFAULT true,
    "mostrarWhatsapp" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "landing_pages_pkey" PRIMARY KEY ("restaurantId")
);

-- CreateTable
CREATE TABLE "tracked_links" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "destino" TEXT NOT NULL,
    "productId" TEXT,
    "preset" TEXT NOT NULL,
    "utm_source" TEXT NOT NULL,
    "utm_medium" TEXT NOT NULL,
    "utm_campaign" TEXT NOT NULL,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "urlFinal" TEXT NOT NULL,
    "criadoEm" TIMESTAMPTZ NOT NULL,
    "cliques" INTEGER NOT NULL DEFAULT 0,
    "visitasCardapio" INTEGER NOT NULL DEFAULT 0,
    "pedidos" INTEGER NOT NULL DEFAULT 0,
    "receita" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "tendencia" INTEGER[],

    CONSTRAINT "tracked_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tracking_sessions" (
    "sessionId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "utm_source" TEXT,
    "utm_medium" TEXT,
    "utm_campaign" TEXT,
    "utm_content" TEXT,
    "utm_term" TEXT,
    "fbclid" TEXT,
    "gclid" TEXT,
    "ttclid" TEXT,
    "referrer" TEXT,
    "linkId" TEXT,
    "paginaEntrada" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "dispositivo" TEXT NOT NULL,
    "primeiraVisita" TIMESTAMPTZ NOT NULL,
    "ultimaVisita" TIMESTAMPTZ NOT NULL,
    "firstTouch" JSONB NOT NULL,
    "lastTouch" JSONB NOT NULL,

    CONSTRAINT "tracking_sessions_pkey" PRIMARY KEY ("sessionId")
);

-- CreateTable
CREATE TABLE "funnel_events" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "em" TIMESTAMPTZ NOT NULL,
    "sessionId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "meta" JSONB,

    CONSTRAINT "funnel_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "funnel_daily" (
    "id" SERIAL NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "campanha" TEXT,
    "counts" JSONB NOT NULL,
    "mobile" INTEGER NOT NULL,
    "desktop" INTEGER NOT NULL,

    CONSTRAINT "funnel_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_attributions" (
    "orderId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "firstTouch" JSONB NOT NULL,
    "lastTouch" JSONB NOT NULL,
    "passouLanding" BOOLEAN NOT NULL,
    "linkId" TEXT,
    "dispositivo" TEXT NOT NULL,
    "primeiraVisita" TIMESTAMPTZ NOT NULL,
    "minutosAteCompra" INTEGER NOT NULL,

    CONSTRAINT "order_attributions_pkey" PRIMARY KEY ("orderId")
);

-- CreateTable
CREATE TABLE "subscriptions" (
    "restaurantId" TEXT NOT NULL,
    "plano" TEXT NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL,
    "proximoVencimento" TIMESTAMPTZ NOT NULL,
    "trialAte" TIMESTAMPTZ,
    "faturas" JSONB NOT NULL,

    CONSTRAINT "subscriptions_pkey" PRIMARY KEY ("restaurantId")
);

-- CreateTable
CREATE TABLE "activity_log" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT,
    "em" TIMESTAMPTZ NOT NULL,
    "autor" TEXT NOT NULL,
    "acao" TEXT NOT NULL,

    CONSTRAINT "activity_log_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ad_spend" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "campanha" TEXT NOT NULL,
    "plataforma" TEXT NOT NULL,
    "inicio" TIMESTAMPTZ NOT NULL,
    "fim" TIMESTAMPTZ NOT NULL,
    "valor" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "ad_spend_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "restaurants_slug_key" ON "restaurants"("slug");

-- CreateIndex
CREATE INDEX "categories_restaurantId_idx" ON "categories"("restaurantId");

-- CreateIndex
CREATE INDEX "products_restaurantId_idx" ON "products"("restaurantId");

-- CreateIndex
CREATE INDEX "products_categoryId_idx" ON "products"("categoryId");

-- CreateIndex
CREATE INDEX "delivery_zones_restaurantId_idx" ON "delivery_zones"("restaurantId");

-- CreateIndex
CREATE INDEX "customers_restaurantId_telefone_idx" ON "customers"("restaurantId", "telefone");

-- CreateIndex
CREATE INDEX "orders_restaurantId_criadoEm_idx" ON "orders"("restaurantId", "criadoEm");

-- CreateIndex
CREATE INDEX "orders_status_idx" ON "orders"("status");

-- CreateIndex
CREATE INDEX "orders_criadoEm_idx" ON "orders"("criadoEm");

-- CreateIndex
CREATE INDEX "orders_customerId_idx" ON "orders"("customerId");

-- CreateIndex
CREATE INDEX "payments_restaurantId_criadoEm_idx" ON "payments"("restaurantId", "criadoEm");

-- CreateIndex
CREATE INDEX "payments_orderId_idx" ON "payments"("orderId");

-- CreateIndex
CREATE INDEX "payments_status_expiraEm_idx" ON "payments"("status", "expiraEm");

-- CreateIndex
CREATE UNIQUE INDEX "coupons_restaurantId_codigo_key" ON "coupons"("restaurantId", "codigo");

-- CreateIndex
CREATE INDEX "tracked_links_restaurantId_idx" ON "tracked_links"("restaurantId");

-- CreateIndex
CREATE INDEX "tracking_sessions_restaurantId_idx" ON "tracking_sessions"("restaurantId");

-- CreateIndex
CREATE INDEX "funnel_events_restaurantId_em_idx" ON "funnel_events"("restaurantId", "em");

-- CreateIndex
CREATE INDEX "funnel_events_sessionId_idx" ON "funnel_events"("sessionId");

-- CreateIndex
CREATE INDEX "funnel_daily_restaurantId_data_idx" ON "funnel_daily"("restaurantId", "data");

-- CreateIndex
CREATE INDEX "order_attributions_restaurantId_idx" ON "order_attributions"("restaurantId");

-- CreateIndex
CREATE INDEX "activity_log_restaurantId_em_idx" ON "activity_log"("restaurantId", "em");

-- CreateIndex
CREATE INDEX "ad_spend_restaurantId_inicio_idx" ON "ad_spend"("restaurantId", "inicio");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categories" ADD CONSTRAINT "categories_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delivery_zones" ADD CONSTRAINT "delivery_zones_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "landing_pages" ADD CONSTRAINT "landing_pages_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracked_links" ADD CONSTRAINT "tracked_links_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tracking_sessions" ADD CONSTRAINT "tracking_sessions_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funnel_events" ADD CONSTRAINT "funnel_events_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "funnel_daily" ADD CONSTRAINT "funnel_daily_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_attributions" ADD CONSTRAINT "order_attributions_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ad_spend" ADD CONSTRAINT "ad_spend_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
