-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "canal" TEXT NOT NULL DEFAULT 'sistema',
ADD COLUMN     "linkPagamento" TEXT;

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "linkPagamento" TEXT,
ADD COLUMN     "provedor" TEXT,
ADD COLUMN     "provedorId" TEXT,
ADD COLUMN     "qrCodeBase64" TEXT;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "setor" TEXT;

-- AlterTable
ALTER TABLE "restaurants" ADD COLUMN     "cadastro" JSONB,
ADD COLUMN     "impressao" JSONB,
ADD COLUMN     "onboarding" JSONB,
ADD COLUMN     "segredos" JSONB,
ADD COLUMN     "whatsappConfig" JSONB;

-- CreateTable
CREATE TABLE "print_jobs" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "orderId" TEXT,
    "numero" INTEGER,
    "impressoraId" TEXT NOT NULL,
    "linhas" JSONB NOT NULL,
    "largura" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "erro" TEXT,
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "entregueEm" TIMESTAMPTZ,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "impressoEm" TIMESTAMPTZ,

    CONSTRAINT "print_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_log" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "orderId" TEXT,
    "canal" TEXT NOT NULL DEFAULT 'whatsapp',
    "para" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "erro" TEXT,
    "criadoEm" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "print_jobs_restaurantId_status_criadoEm_idx" ON "print_jobs"("restaurantId", "status", "criadoEm");

-- CreateIndex
CREATE INDEX "print_jobs_orderId_idx" ON "print_jobs"("orderId");

-- CreateIndex
CREATE INDEX "notification_log_restaurantId_criadoEm_idx" ON "notification_log"("restaurantId", "criadoEm");

-- CreateIndex
CREATE INDEX "notification_log_orderId_idx" ON "notification_log"("orderId");

-- CreateIndex
CREATE INDEX "payments_provedorId_idx" ON "payments"("provedorId");

-- AddForeignKey
ALTER TABLE "print_jobs" ADD CONSTRAINT "print_jobs_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_log" ADD CONSTRAINT "notification_log_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Dados: setor de produção dos produtos existentes (bebidas → bar; doces/padaria → balcão; resto = cozinha)
UPDATE "products" p SET "setor" = 'bar'
  FROM "categories" c WHERE p."categoryId" = c."id" AND c."nome" IN ('Bebidas', 'Milkshakes', 'Smoothies', 'Cafés');
UPDATE "products" p SET "setor" = 'balcao'
  FROM "categories" c WHERE p."categoryId" = c."id" AND c."nome" IN ('Sobremesas', 'Confeitaria', 'Pães', 'Sorvetes');
