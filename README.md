# Cardápio Pro — Cardápio Digital + PDV + Rastreamento de anúncios

SaaS multi-restaurante: cardápio público com a marca de cada restaurante, landing page de anúncio, checkout com Pix/cartão, PDV do dono (pedidos ao vivo, kanban, comanda), painel da plataforma (admin) e **rastreamento do anúncio até o pagamento**, com ROI por campanha no plano Premium.

## Subir tudo com Docker (recomendado)

Requer Docker Desktop.

```bash
docker compose up -d --build
```

| Serviço | URL |
|---|---|
| Web (Next.js) | http://localhost:3000 |
| API (NestJS) | http://localhost:4000 (saúde: `/health`) |
| PostgreSQL | `localhost:5440` (usuário/senha/banco: `cardapio`) |

Na primeira subida a API aplica as migrações e popula o banco com dados de demonstração (6 restaurantes, ~16 mil pedidos em 90 dias). Para recomeçar do zero: `docker compose down -v && docker compose up -d --build`, ou o botão **Restaurar dados de exemplo** em `/demo` ou nas configurações.

### Contas de teste (ambiente de demonstração)
| Papel | E-mail | Senha |
|---|---|---|
| Super admin | `admin@cardapio.pro` | `demo1234` |
| Dono do Brasa Burger (Premium) | `rafael@brasaburger.com.br` | `demo1234` |
| Dono do Sakura Sushi (Profissional) | `akira@sakurasushi.com.br` | `demo1234` |
| Dono do Açaí da Praia (Básico) | `bruna@acaidapraia.com.br` | `demo1234` |

Os demais donos seguem o e-mail do catálogo (`packages/shared/src/catalog.ts`). Em `/login` há botões de acesso rápido quando `DEMO_MODE=true`.

## Desenvolvimento local

Requer Node 20+ e pnpm (`corepack enable`).

```bash
pnpm install
docker compose up -d db                 # só o banco, na porta 5440
pnpm --filter @cardapio/shared build
pnpm --filter @cardapio/api exec prisma migrate deploy
pnpm --filter @cardapio/api seed        # dados de demonstração
pnpm dev                                # API em :4000 e web em :3000
```

Variáveis: `apps/api/.env` (copie de `.env.example`) e `apps/web/.env.local` com `NEXT_PUBLIC_API_URL=http://localhost:4000` e `NEXT_PUBLIC_DEMO_MODE=true`.

## Estrutura

```
apps/
  web/        Next.js 16 (cardápio público, landing, checkout, painel, admin, marketing)
  api/        NestJS 11 + Prisma 6 (REST + SSE em /events, jobs de Pix e pedidos ao vivo)
packages/
  shared/     tipos de domínio, planos, regras puras (relatórios, jornada), catálogo e gerador de seed
docs/         API.md (contrato de rotas), FOUNDATION.md (padrões do frontend), SPEC.md
docker-compose.yml
```

- O frontend nunca fala com o banco: todas as telas usam `apps/web/src/lib/services/*`, que chamam a API.
- Tempo real: a API emite eventos em `GET /events` (SSE) a cada mudança; as telas refazem as consultas sozinhas (pedido novo no painel, status no acompanhamento do cliente).
- Relatórios: a API monta o conjunto de dados do banco e calcula com as funções puras de `@cardapio/shared/analytics`.

## Planos

| Plano | Mensal | Libera |
|---|---|---|
| Básico | R$ 149 + implementação R$ 497 (isenta no anual) | Cardápio digital, PDV, Pix/cartão online, entregas, cupons, clientes, relatórios |
| Profissional | R$ 279 | + landing page, links rastreados, funil e atribuição, páginas extras |
| Premium | R$ 1.390 + verba de anúncios | + gestão de tráfego, ROI por campanha (investimento, ROAS, custo por pedido, lucro) |

Definidos em `packages/shared/src/plans.ts`; preços editáveis pelo admin. A API bloqueia recursos fora do plano (HTTP 402) e o painel mostra o convite de upgrade.

## Fluxo SaaS: do cadastro ao cardápio no ar

1. **Admin → Restaurantes → Novo cliente**: assistente em 6 passos (empresa com CNPJ/CPF validado, endereço com busca de CEP, acesso do dono, plano + trial, ponto de partida com modelo do segmento ou em branco, revisão).
2. Ao cadastrar, aparece o **cartão de acesso** com senha temporária e a mensagem pronta para mandar no WhatsApp do cliente (a senha não é mostrada de novo; dá para gerar outra no detalhe do cliente).
3. **Continuar: personalizar** entra no painel do cliente (modo "vendo como") em `/painel/configurar`: checklist de 7 etapas (dados, identidade visual, cardápio, entrega, pagamentos, WhatsApp/impressora, publicar).
4. **Aparência** (`/painel/aparencia`): marca e logo, cores (paletas prontas, modo claro/escuro, cor secundária, fundo, cartões), tipografia (títulos e texto), capa, layout (lista/grade, tamanho e posição da foto, estilo dos cards, abas, botões, cantos), o que exibir e comunicação (faixa de aviso, boas-vindas, rodapé, redes sociais) — com prévia ao vivo no celular e no computador.
5. O cardápio nasce **despublicado** (visitantes veem "Em breve"). Em **Publicar** há o checklist final, o QR Code e textos prontos para bio do Instagram, anúncio e WhatsApp com UTM.

## Pedidos pelo WhatsApp e avisos

Em **Integrações → WhatsApp**:
- **Como o cliente finaliza**: pelo sistema, pelo WhatsApp (o pedido entra no painel e abre o WhatsApp do restaurante com a mensagem pronta) ou o cliente escolhe.
- **Avisos**: desligado, **link manual** (grátis, botão "Avisar cliente" abre o WhatsApp com o texto do status), **API oficial do Meta** (Cloud API) ou **Evolution API** (não oficial, por QR Code).
- Modelos de mensagem por status com variáveis `{cliente} {numero} {restaurante} {total} {link} {itens}`.

## Impressão de pedidos

Em **Integrações → Impressora**:
- **Pelo navegador**: o painel aberto imprime na impressora padrão (com atalho `--kiosk-printing` do Chrome imprime sem perguntar).
- **Agente no computador** (recomendado): `apps/print-agent` roda no PC da loja, busca as comandas na API e imprime em ESC/POS direto na térmica de rede (IP:9100) ou USB/Windows, separando por setor (cozinha, balcão, bar) e número de vias. Instalação: veja `apps/print-agent/README.md` (`instalar-windows.bat`). Teste sem impressora: `pnpm --filter @cardapio/print-agent build` e depois `pnpm --filter @cardapio/print-agent teste` grava as comandas em `saida-teste/`.
- Impressão automática ao receber ou ao aceitar o pedido, largura 58/80 mm, preços, logo e rodapé.

## Pagamentos

Em **Pagamentos** o restaurante escolhe as formas aceitas (Pix, cartão online, dinheiro/cartão na entrega).

- **Simulado** (`mockpay`, padrão da demo): Pix gera copia-e-cola com CRC válido e QR Code; "Simular pagamento aprovado" faz o papel do webhook (`POST /public/payments/:id/simulate-paid`). Cartão de teste aprovado `4111 1111 1111 1111`, recusado `4000 0000 0000 0002`.
- **Mercado Pago** (real): cole o Access Token do restaurante em Pagamentos → Pagamento online. Pix via API de pagamentos (QR e copia-e-cola reais) e cartão via Checkout Pro. A confirmação chega pelo webhook `POST /webhooks/mercadopago/:restaurantId` — a API sempre reconsulta o pagamento no Mercado Pago antes de aprovar. O token nunca sai da API.

## Antes do primeiro cliente real

- Hospedar API + web + Postgres com HTTPS e domínio (o webhook do Mercado Pago e o link do cardápio precisam de URL pública): ajuste `API_PUBLIC_URL`, `PUBLIC_WEB_URL`, `CORS_ORIGIN`, `JWT_SECRET` e desligue `DEMO_MODE`/`SIMULATE_LIVE_ORDERS`.
- Credenciais de produção do Mercado Pago do restaurante.
- Escolher o modo de WhatsApp (link manual já funciona sem nada; Meta exige conta Business verificada e modelos aprovados).
- Instalar o agente de impressão no PC da loja e testar com a térmica.
- Pendências conhecidas: validação da assinatura `x-signature` do webhook do Mercado Pago (hoje a API reconsulta o pagamento), modelos do Meta para mensagens fora da janela de 24 h e troca obrigatória da senha temporária no primeiro login.
