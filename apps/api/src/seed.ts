/** `pnpm --filter @cardapio/api seed` — apaga e recria os dados de demonstração */
import "./env";
import { PrismaClient } from "@prisma/client";
import { runSeed } from "./seed/seed-runner";

async function main() {
  const prisma = new PrismaClient();
  try {
    const r = await runSeed(prisma, { log: (m) => console.log(`[seed] ${m}`) });
    console.log(`[seed] ok: ${r.restaurants} restaurantes, ${r.orders} pedidos, ${r.payments} pagamentos, ${r.customers} clientes, ${r.funnel} linhas de funil em ${(r.ms / 1000).toFixed(1)} s`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
