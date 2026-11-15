/** usado no start do container: só popula o banco se ainda não houver restaurantes */
import "./env";
import { PrismaClient } from "@prisma/client";
import { runSeed } from "./seed/seed-runner";

async function main() {
  const prisma = new PrismaClient();
  try {
    const n = await prisma.restaurant.count();
    if (n > 0) {
      console.log(`[seed] banco já tem ${n} restaurantes — nada a fazer`);
      return;
    }
    const r = await runSeed(prisma, { log: (m) => console.log(`[seed] ${m}`) });
    console.log(`[seed] ok: ${r.orders} pedidos em ${(r.ms / 1000).toFixed(1)} s`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
