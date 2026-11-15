import "./env";
import "reflect-metadata";
import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import compression from "compression";
import { AppModule } from "./app.module";
import { env } from "./env";

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // imagens em base64 (logo/capa/produto) chegam no JSON
  app.useBodyParser("json", { limit: "15mb" });
  app.useBodyParser("urlencoded", { extended: true, limit: "15mb" });

  const origins = new Set(
    [...env.corsOrigin.split(","), "http://localhost:3000", "http://127.0.0.1:3000"].map((o) => o.trim().replace(/\/$/, "")).filter(Boolean),
  );
  app.enableCors({
    origin: (origin, cb) => cb(null, !origin || origins.has("*") || origins.has(origin.replace(/\/$/, ""))),
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Agent-Token", "X-Idempotency-Key"],
    maxAge: 86400,
  });
  // gzip nas respostas JSON (relatórios grandes); o SSE de /events não pode ser comprimido
  app.use(compression({ filter: (req, res) => !req.url.startsWith("/events") && compression.filter(req, res) }));
  app.disable("x-powered-by");
  app.set("etag", false);
  app.enableShutdownHooks();

  await app.listen(env.port, "0.0.0.0");
  Logger.log(`API ouvindo em http://localhost:${env.port} (TZ=${process.env.TZ}, demo=${env.demoMode}, ao vivo=${env.simulateLiveOrders})`, "Bootstrap");
}

void bootstrap();
