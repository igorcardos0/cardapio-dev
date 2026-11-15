# @cardapio/api

API do Cardápio Pro — NestJS 11 + Prisma 6 + PostgreSQL. Contrato de rotas em [`docs/API.md`](../../docs/API.md).

## Rodar local

```bash
pnpm db:up                                   # Postgres em localhost:5440 (docker compose)
pnpm --filter @cardapio/shared build         # a API importa o shared compilado (dist)
pnpm --filter @cardapio/api exec prisma migrate deploy
pnpm --filter @cardapio/api seed             # apaga e recria os dados de demonstração (~12 s)
pnpm --filter @cardapio/api dev              # http://localhost:4000
```

Variáveis (`apps/api/.env`): `DATABASE_URL`, `JWT_SECRET`, `PORT`, `CORS_ORIGIN` (aceita lista separada por vírgula; `http://localhost:3000` e `http://127.0.0.1:3000` sempre liberados), `PUBLIC_WEB_URL` (base das URLs dos links rastreados), `DEMO_MODE` (libera `POST /admin/reset-demo` sem login), `SIMULATE_LIVE_ORDERS` (pedido ao vivo no `rst_1` a cada 30–60 s). Opcionais: `DEMO_PASSWORD` (senha das contas do seed e do wizard, padrão `demo1234`), `DISABLE_JOBS=true`, `TZ` (padrão `America/Sao_Paulo`).

## Contas de demonstração (seed)

Senha de todas: **`demo1234`** (ou `DEMO_PASSWORD`).

| Papel | E-mail |
|---|---|
| admin | `admin@cardapio.pro` |
| dono Brasa Burger (rst_1, premium) | `rafael@brasaburger.com.br` |
| dono Sakura Sushi (rst_2, profissional) | `akira@sakurasushi.com.br` |
| dono Nonna Pizzaria (rst_3, profissional) | `giulia@nonnapizzaria.com.br` |
| dono Açaí da Praia (rst_4, básico) | `bruna@acaidapraia.com.br` |
| dono Marmita Fit (rst_5, básico) | `carla@marmitafit.com.br` |
| dono Padaria Pão Quente (rst_6, profissional) | `antonio@paoquente.com.br` |

Restaurantes criados pelo wizard (`POST /admin/restaurants`) criam o usuário dono com a mesma senha de demo quando o e-mail ainda não existe.

## Estrutura

`src/<domínio>/` — `auth` (JWT, guards globais: autenticação → papel → escopo do dono → plano), `platform`, `restaurants`, `landing`, `catalog`, `customers`, `orders`, `payments`, `tracking`, `analytics` (monta o `Dataset` e chama `@cardapio/shared/analytics`), `ad-spend`, `activity`, `events` (SSE `GET /events`), `jobs` (expira Pix / pedidos ao vivo), `demo` (reset), `seed` (runner usado por `seed.ts`, `seed-if-empty.ts` e pelo reset).

## Docker

```bash
docker build -f apps/api/Dockerfile .        # contexto = raiz do monorepo
docker compose up -d --build api
```
O container roda `prisma migrate deploy && node dist/seed-if-empty.js && node dist/main.js` (popula o banco só se estiver vazio).

## v2 — Operação real (Mercado Pago, WhatsApp, impressão)

Módulos novos: `payments/providers` (MockProvider e MercadoPagoProvider via REST/fetch), `payments/gateway.service` (webhook, refresh, teste do token), `whatsapp` (link/meta/evolution + `NotificationLog`), `print` (PrintJob + rotas `/agent/*` com `X-Agent-Token`), `operations/order-hooks` (regras automáticas pós-pedido, assíncronas). Segredos por restaurante ficam em `restaurants.segredos` (nunca saem nas respostas).

Variáveis novas: `API_PUBLIC_URL` (URL pública da API; o webhook do MP só é registrado quando for https). Só para testes: `MERCADOPAGO_API_URL`, `META_GRAPH_URL`.

### Smoke test (sem credenciais reais)
```bash
MERCADOPAGO_API_URL=http://127.0.0.1:4599 META_GRAPH_URL=http://127.0.0.1:4599/meta SIMULATE_LIVE_ORDERS=false pnpm --filter @cardapio/api dev
pnpm --filter @cardapio/print-agent build
node apps/api/scripts/smoke-v2.mjs
```
O script sobe um Mercado Pago e uma Graph API falsos na porta 4599, cria um cliente pelo admin e cobre segredos, publicação, checkout pelo WhatsApp, impressão pelo agente (`--teste`), WhatsApp e Mercado Pago (Pix + webhook, Checkout Pro + refresh). Ele deixa um restaurante `rst_smoke_burger_*` no banco (apague se quiser).

### Mercado Pago de verdade (credenciais de teste)
1. Em https://www.mercadopago.com.br/developers/panel crie uma aplicação → **Credenciais de teste** (`TEST-...`). Crie também usuários de teste (vendedor e comprador) em "Contas de teste".
2. No painel do restaurante (ou `PUT /restaurants/:id/secrets`) salve `mercadopagoAccessToken` (+ `mercadopagoPublicKey`) e mude `pagamento.provedor` para `mercadopago`. `POST /restaurants/:id/mercadopago/test` deve responder `{ok:true, conta}`.
3. Webhook: exponha a API com https (ex.: `cloudflared tunnel --url http://localhost:4000` ou `ngrok http 4000`) e defina `API_PUBLIC_URL=https://...` (no compose também). Sem isso, use o botão "Já paguei" (`POST /public/payments/:id/refresh`), que consulta o MP.
4. Pix: o QR de teste pode ser aprovado pelo painel de desenvolvedor do MP; cartão: o link do Checkout Pro (sandbox) aceita os cartões de teste do MP (ex.: titular `APRO` aprova, `OTHE` recusa).
5. Produção: troque pelas credenciais de produção (`APP_USR-...`; `teste` vira false) e configure a mesma URL de webhook no painel do MP (Webhooks → evento "Pagamentos").

### WhatsApp de verdade
- **Cloud API (Meta):** no Meta for Developers crie um app Business com o produto WhatsApp; copie o *Phone number ID* e gere um token permanente (System User). Salve `metaPhoneNumberId` + `metaToken` em `/secrets` e `whatsappConfig.provedor = "meta"`. Atenção: fora da janela de 24 h a Meta só entrega mensagens de *template* aprovado; texto livre funciona quando o cliente falou com o número nas últimas 24 h (ou para o número de teste cadastrado no app).
- **Evolution API:** suba uma instância (Docker `atendai/evolution-api`), conecte o WhatsApp pelo QR e salve `evolutionUrl`, `evolutionInstancia`, `evolutionApiKey`; `provedor = "evolution"`. Teste com `POST /restaurants/:id/whatsapp/test {numero}` e confira `GET /restaurants/:id/notifications`.

### Impressora de verdade
Veja [`apps/print-agent/README.md`](../print-agent/README.md).
