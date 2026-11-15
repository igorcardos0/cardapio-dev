# Contrato da API — Cardápio Pro

Base: `http://localhost:4000` (env `NEXT_PUBLIC_API_URL` no web). JSON em UTF-8. Datas sempre em ISO 8601 (string) nas respostas.
As respostas usam **exatamente os tipos de domínio de `@cardapio/shared/types`** (campos opcionais ausentes em vez de `null`).

## Convenções
- **Auth:** `Authorization: Bearer <jwt>`. Papéis: `admin` (tudo) e `dono` (só o próprio `restaurantId`). Rotas `/public/*`, `/auth/login`, `/health`, `/events`, `GET /platform/settings` e `GET /restaurants` (lista resumida) são públicas.
- **Escopo do dono:** em qualquer rota com `restaurantId` (path, query ou body), o dono só acessa o dele → `403`.
- **Plano:** rotas marcadas com 🔒`recurso` exigem `temRecurso(restaurant.plano, recurso)` (shared/plans) → senão `402 {message, code:"plano", recurso, planoMinimo}`. Admin ignora o bloqueio.
- **Erros:** `{ statusCode, message, code? }`. Checkout inválido → `422 {message, code}` com `code` ∈ `recusado|fechado|fora_area|minimo|invalido|pausado` (o web transforma em `CheckoutError`).
- **Tempo real:** `GET /events` (SSE, público). A cada mutação a API emite `data: {"entity":"orders|payments|restaurants|products|...","restaurantId":"rst_1","id":"..."}`. O web refaz as consultas ativas.
- **Query de período:** `from` e `to` em ISO. Listas aceitam `limit`.

## Auth
| Método | Rota | Corpo/Query | Resposta |
|---|---|---|---|
| POST | /auth/login | `{email, senha}` | `{token, user: User}` |
| GET | /auth/me | — | `User` |

Contas de demonstração (seed): `admin@cardapio.pro` e o e-mail do dono de cada restaurante do catálogo (ex.: `rafael@brasaburger.com.br`). Senha das contas demo definida no seed (ver README).

## Plataforma, planos e assinaturas
| Método | Rota | Notas |
|---|---|---|
| GET | /platform/settings | público — `PlatformSettings` (preços por plano) |
| PATCH | /admin/platform/settings | admin — `Partial<PlatformSettings>`; muda `valor` das assinaturas pelo plano |
| GET | /admin/subscriptions | admin — `Subscription[]` |
| GET | /subscriptions/:restaurantId | dono/admin |
| PATCH | /admin/subscriptions/:restaurantId/status | `{status}` |
| POST | /admin/subscriptions/:restaurantId/pay-invoices | baixa faturas em aberto |
| PATCH | /admin/restaurants/:id/plan | `{plano}` → atualiza restaurante + assinatura (valor do plano) |
| POST | /admin/reset-demo | admin (ou público se `DEMO_MODE=true`) — apaga e refaz o seed |

## Restaurantes, cardápio, landing
| Método | Rota | Notas |
|---|---|---|
| GET | /restaurants | público — `Restaurant[]` |
| GET | /restaurants/:id | dono/admin |
| PATCH | /restaurants/:id | dono/admin — `Partial<Restaurant>` (sem id/slug/plano/status p/ dono); tema regenera logo gerado (isGeneratedLogo) |
| PATCH | /restaurants/:id/payment-settings | `Partial<ConfigPagamento>` |
| GET | /restaurants/slug-available?slug=&exceptId= | `{available: boolean}` |
| POST | /admin/restaurants | admin — `NewRestaurantInput & {plano}` → `Restaurant` (cria dono se e-mail novo) |
| PATCH | /admin/restaurants/:id/status | `{status}` |
| GET | /public/restaurants/:slug | `Restaurant` |
| GET | /public/menu/:slug | `MenuData` (restaurant + categorias ativas + produtos ordenados + zonas ativas) |
| GET | /public/landing/:slug | `{restaurant, landing}` |
| GET | /restaurants/:rid/landing | 🔒landing |
| PATCH | /restaurants/:rid/landing | 🔒landing |
| GET | /activity?restaurantId= | `ActivityLog[]` (desc) |
| POST | /activity | `{restaurantId?, autor, acao}` |

## Catálogo, entregas, cupons, clientes
| Método | Rota | Notas |
|---|---|---|
| GET | /restaurants/:rid/categories | ordenadas |
| POST | /categories | upsert (`id` opcional) |
| DELETE | /categories/:id | apaga produtos da categoria |
| PUT | /restaurants/:rid/categories/order | `{ids}` |
| GET | /restaurants/:rid/products | ordenados |
| GET | /products/:id | |
| POST | /products | upsert |
| DELETE | /products/:id | |
| POST | /products/:id/duplicate | |
| PATCH | /products/:id/availability | `{disponivel}` |
| PUT | /categories/:categoryId/products/order | `{ids}` (move de categoria) |
| GET | /restaurants/:rid/zones · POST /zones · DELETE /zones/:id | |
| GET | /restaurants/:rid/coupons · POST /coupons · DELETE /coupons/:id | upsert preserva usos/receita |
| POST | /public/coupons/validate | `{restaurantId, codigo, subtotal}` → `CouponValidation` |
| GET | /restaurants/:rid/customers | ordenados por total gasto |
| GET | /customers/:id | `{customer, orders}` |

## Pedidos e pagamentos
| Método | Rota | Notas |
|---|---|---|
| GET | /orders | query: `restaurantId,status(csv),from,to,search,metodo,origem,limit` → `Order[]` desc |
| GET | /orders/:id | `OrderDetail` `{order,payment,attribution,restaurant}` |
| GET | /orders/:id/journey | `JourneyStep[]` (shared/journey buildJourney) |
| PATCH | /orders/:id/status | `{status, motivo?}` (estorno/baixa como no mock) |
| POST | /public/orders | `CheckoutInput` → `{order, payment}` ou 422 |
| GET | /public/orders/:id | `OrderDetail` (para a tela de acompanhamento) |
| POST | /public/payments/:id/viewed | Pix visualizado |
| POST | /public/payments/:id/simulate-paid | demo do webhook do PSP → `Order` |
| POST | /public/payments/:id/expire | |
| GET | /payments | query `restaurantId,metodo(csv),status(csv),from,to,limit` |
| GET | /payments/:id | |
| GET | /payments/reconciliation?restaurantId=&from= | `Divergencia[]` |
| POST | /payments/:id/refund | |

## Tracking
| Método | Rota | Notas |
|---|---|---|
| POST | /public/tracking/sessions | `StartSessionInput` → `TrackingSession` (continua sessão por `sid`; conta clique do link) |
| GET | /public/tracking/sessions/:sid | |
| POST | /public/tracking/events | `{restaurantId, sessionId, tipo, meta?}` |
| GET | /tracking/sessions?restaurantId= · GET /tracking/events?restaurantId= | |
| GET | /links?restaurantId= | 🔒links_rastreados — com `slug`, `restaurantNome`, `urlFinal` (PUBLIC_WEB_URL) |
| POST | /links | 🔒links_rastreados — `NewLinkInput` |
| DELETE | /links/:id | 🔒links_rastreados |

## Relatórios (shared/analytics)
Todas recebem `from`/`to` quando a função tem período; `restaurantId` opcional para admin.
| Rota | Função |
|---|---|
| GET /analytics/report | getReport (funil/atribuição exigem 🔒funil_atribuicao para dono; sem o recurso, devolver os blocos de funil zerados) |
| GET /analytics/restaurant-dashboard/:rid | getRestaurantDashboard |
| GET /analytics/platform-dashboard | admin |
| GET /analytics/restaurants-health | admin |
| GET /analytics/platform-tracking | admin |
| GET /analytics/pix | admin |
| GET /analytics/payments-overview | admin |
| GET /analytics/statement/:rid | getRestaurantStatement |
| GET /analytics/subscriptions | admin |
| GET /analytics/roi?restaurantId=&from=&to=&margem= | 🔒roi_campanhas — getCampaignRoi |

## Investimento em anúncios (Premium)
| Método | Rota | Notas |
|---|---|---|
| GET | /restaurants/:rid/ad-spend | 🔒roi_campanhas |
| POST | /ad-spend | 🔒roi_campanhas — upsert `AdSpend` |
| DELETE | /ad-spend/:id | 🔒roi_campanhas |

## Outros
- `GET /health` → `{ok:true}`.
- Jobs no processo da API: expira Pix vencidos a cada 30 s; se `SIMULATE_LIVE_ORDERS=true`, cria um pedido ao vivo no Brasa Burger (`rst_1`) a cada 30–60 s (lógica de `simulateLiveOrder`).

## Notas de implementação (acréscimos)
- Erros de autenticação: `401 {code:"nao_autenticado"}` (sem token/expirado) e `401 {code:"credenciais"}` no login. Escopo: `403 {code:"proibido"}`. Validação: `400 {code:"invalido"}`. Não encontrado: `404 {code:"nao_encontrado"}`. Cupom com código repetido: `409 {code:"duplicado"}`.
- `PATCH /restaurants/:id` ignora (remove) `id`; para dono também `slug`, `plano`, `status`. `tema`, `pagamento` (inclusive `metodos`) e `entrega` são mesclados com o valor atual.
- `GET /analytics/roi`: `margem` aceita fração (`0.35`) ou percentual (`35`).
- Períodos ausentes nos relatórios = últimos 30 dias (`presetPeriod("30d")`).
- `GET /tracking/sessions` e `/tracking/events` aceitam `limit` (padrão 2000 e 5000, mais recentes).
- SSE: heartbeat como comentário `: ping` a cada 25 s; após `POST /admin/reset-demo` é emitido `{"entity":"demo"}` (refazer tudo).
- `POST /public/payments/:id/viewed` e `/expire` respondem o `Payment` atualizado.
- Exclusões (`DELETE`) respondem `{ok:true}`.

---

# v2 — Operação real (integrações, impressão, cadastro de clientes)

Tipos novos em `@cardapio/shared/types`: `ConfigImpressao`, `Impressora`, `ConfigWhatsapp`, `DadosCadastrais`, `Onboarding`, `EtapaOnboarding`, campos novos de `Tema` (personalização avançada), `ConfigPagamento.provedor/mercadopago`, `Payment.qrCodeBase64/provedor/provedorId/linkPagamento`, `Order.canal/linkPagamento`, `Product.setor`, `OrderItem.setor`.
Padrões e textos em `@cardapio/shared/defaults`: `DEFAULT_IMPRESSAO`, `DEFAULT_WHATSAPP`, `ETAPAS_ONBOARDING`, `impressaoDe`, `whatsappDe`, `onboardingDe`, `temaCompleto`, `mensagemStatus`, `pedidoParaWhatsapp`, `comandaLinhas`.

**Segredos nunca saem da API.** Access token do Mercado Pago, token do WhatsApp Cloud API (Meta), API key da Evolution e token do agente de impressão ficam numa coluna só do servidor. As respostas trazem apenas `tokenConfigurado: true|false` / `agenteConfigurado`.

## Restaurante
| Método | Rota | Notas |
|---|---|---|
| PATCH | /restaurants/:id | aceita também `cadastro`, `impressao` (sem token), `whatsappConfig` (sem tokens), `onboarding` |
| PUT | /restaurants/:id/secrets | `{mercadopagoAccessToken?, mercadopagoPublicKey?, mercadopagoTeste?, metaToken?, metaPhoneNumberId?, evolutionUrl?, evolutionInstancia?, evolutionApiKey?}` — string vazia apaga. Atualiza os `tokenConfigurado` |
| POST | /restaurants/:id/mercadopago/test | valida o token no Mercado Pago (`GET /users/me`) → `{ok, conta?, erro?}` |
| POST | /restaurants/:id/whatsapp/test | `{numero}` envia mensagem de teste pelo provedor configurado → `{ok, erro?}` |
| POST | /restaurants/:id/print-agent/token | gera (ou troca) o token do agente → `{token}` (só aparece agora) |
| GET | /restaurants/:id/notifications?limit= | log de mensagens enviadas `{id, orderId?, para, texto, status:"enviado"\|"erro"\|"manual", erro?, criadoEm}[]` |

## Pedido
| Método | Rota | Notas |
|---|---|---|
| POST | /public/orders | `CheckoutInput` ganha `canal?: "sistema"\|"whatsapp"`. Resposta ganha `whatsappUrl?` (wa.me do restaurante com `pedidoParaWhatsapp`) quando canal = whatsapp. Com provedor `mercadopago`: Pix devolve `payment.copiaECola`, `payment.qrCodeBase64`, `payment.expiraEm`, `payment.provedorId`; cartão online cria preferência do Checkout Pro e devolve `payment.linkPagamento` (pedido fica `aguardando_pagamento` até o webhook) |
| POST | /public/payments/:id/refresh | consulta o status no provedor (útil sem webhook público, ex. localhost) → `OrderDetail` |
| POST | /public/payments/:id/simulate-paid | só quando provedor = mock (ou `DEMO_MODE=true`) |
| POST | /webhooks/mercadopago/:restaurantId | webhook do Mercado Pago (`type=payment`, `data.id`); a API busca o pagamento no MP com o token do restaurante e confirma/expira. Sempre 200 |
| POST | /orders/:id/print | `{impressoraId?}` cria trabalhos de impressão para o agente (um por impressora/setor/via) → `{jobs: PrintJob[]}` |
| GET | /orders/:id/whatsapp?para=cliente\|restaurante&status= | `{url, texto}` link wa.me pronto (modo manual) |

Regras automáticas na API:
- **Impressão (modo agente):** `automatico = ao_receber` cria jobs quando o pedido fica `novo` (criado já confirmado ou pagamento aprovado); `ao_aceitar` quando vira `em_preparo`. Cada impressora ativa recebe os itens dos seus setores (`comandaLinhas` com `setor`), `vias` cópias.
- **WhatsApp (`meta`/`evolution`):** pedido confirmado → mensagem para `numeroNotificacao` (ou whatsapp do restaurante) com `pedidoParaWhatsapp` + link do painel, se `notificarRestaurante`; mensagem `pedidoRecebido` ao cliente, se `notificarCliente`. Mudança de status → mensagem do status ao cliente. Falha nunca quebra o pedido; vai para o log. Em `link`, nada é enviado sozinho (o painel tem os botões).

## Agente de impressão (`apps/print-agent`)
Autenticação: header `X-Agent-Token: <token>`.
| Método | Rota | Notas |
|---|---|---|
| GET | /agent/me | `{restaurantId, nome, impressao: ConfigImpressao}` e marca `agenteVistoEm` |
| GET | /agent/jobs | trabalhos pendentes `{id, orderId, numero, impressora: Impressora, linhas: {texto, destaque?, grande?}[], largura, criadoEm}[]` |
| POST | /agent/jobs/:id/done | `{ok: boolean, erro?}` |
| POST | /agent/jobs/test | `{impressoraId}` cria um job de página de teste |

## Cadastro de clientes (admin) e publicação
| Método | Rota | Notas |
|---|---|---|
| POST | /admin/restaurants | entrada ganha `cadastro: DadosCadastrais`, `endereco` completo (`cep, cidade, uf, complemento`), `dono.senha?`, `publicar?: boolean` (default false). Sem senha, a API gera uma senha temporária. Resposta: `{restaurant, acesso: {email, senhaTemporaria?}}` (antes era só `Restaurant`). Restaurante novo nasce com `onboarding = {concluidas:["dados"], publicado:false}` e provedor de pagamento `mock` |
| POST | /admin/restaurants/:id/reset-password | `{senhaTemporaria}` para o dono |
| POST | /auth/change-password | `{senhaAtual, novaSenha}` (usuário logado) |
| POST | /restaurants/:id/publish | `{publicado: boolean}` → marca etapa `publicar` e `publicadoEm` |
| GET | /public/menu/:slug · /public/landing/:slug | quando `onboarding.publicado=false` respondem `404 {code:"nao_publicado", nome}`, exceto para token de dono do restaurante/admin (preview) |

## v2 — notas de implementação (acréscimos)
- **Respostas do restaurante:** `impressao` e `whatsappConfig` saem sempre completos (defaults do shared quando vazios); `pagamento.provedor` sai `"mock"` quando ausente. `segredos` nunca sai. Os indicadores (`tokenConfigurado`, `agenteConfigurado`) vindos do cliente são ignorados.
- **Visão pública:** em rotas sem login (`GET /restaurants`, `/public/restaurants/:slug`, `/public/menu`, `/public/landing`, `/public/orders/:id`) o restaurante sai sem `cadastro`, `impressao`, `whatsappConfig.meta/evolution/numeroNotificacao/mensagens` e com `pagamento.mercadopago` só com `publicKey/teste`. Com JWT do dono do restaurante ou admin, sai completo.
- `PATCH /restaurants/:id`: `impressao`, `whatsappConfig` (inclusive `mensagens`, `meta`, `evolution`) e `onboarding` são **mesclados** com o valor atual; `pagamento.mercadopago` aceita só `publicKey`/`teste`. `onboarding.publicado` false→true preenche `publicadoEm`.
- `PUT /restaurants/:id/secrets` responde o `Restaurant` atualizado. Token começando com `TEST-` marca `pagamento.mercadopago.teste=true` (se `mercadopagoTeste` não vier).
- `POST /admin/restaurants`: e-mail do dono já existente → `409 {code:"email_em_uso"}`. Aceita também `whatsapp?`, `email?` (contato do restaurante). `usarCardapioExemplo` agora é `false` por padrão. Senha temporária: 14 caracteres (maiúscula, minúscula, número e símbolo).
- `POST /admin/restaurants/:id/reset-password` → `{email, senhaTemporaria}`.
- `POST /auth/change-password`: senha atual errada → **`400 {code:"senha_incorreta"}`** (não 401, para não derrubar a sessão); `novaSenha` mínimo 8 caracteres → `{ok:true}`.
- `POST /public/orders`: aceita `email?` do cliente (pagador no Mercado Pago; sem ele usa `pedido+{orderId}@cliente.cardapio.pro`). Provedor `mercadopago` sem access token → `422 invalido`; falha do MP ao gerar a cobrança → `422 recusado` (nada é gravado). Cartão no Mercado Pago não exige `cartao` (o cliente digita no Checkout Pro); o pagamento expira em 60 min sem aprovação.
- **Webhook MP:** aceita `{type:"payment", data:{id}}`, `?type=payment&data.id=`, IPN antigo `?topic=payment|merchant_order&id=`. O corpo não é confiável: a API sempre consulta `GET /v1/payments/{id}` com o token do restaurante e confere `external_reference` = pedido do mesmo restaurante. `approved` → confirma (valor divergente marca `conciliado=false`); `cancelled` → expirado; `rejected` → `falhou` + pedido cancelado só no Pix (no cartão o cliente pode tentar outro cartão); `refunded/charged_back` → estornado. `notification_url` só é enviada quando `API_PUBLIC_URL` é https.
- `POST /public/payments/:id/simulate-paid` com pagamento do Mercado Pago e `DEMO_MODE=false` → `403`.
- `POST /orders/:id/print`: sem impressora ativa (ou `impressoraId` inválido) → `400 {code:"sem_impressora"}`. Vale em qualquer modo (o painel chama quando o modo é agente).
- **Jobs de impressão:** uma impressora sem `setores` (ou com os 3) recebe a comanda completa; senão uma comanda por setor que tenha itens (itens sem setor = cozinha). `vias` é limitado a 1–5. `GET /agent/jobs` entrega até 20 jobs e "reserva" cada um por 60 s (não reenvia enquanto o agente imprime); após 5 entregas sem confirmação, ou 10 min pendente, vira `error`. Campos extras no job: `status`, `erro?`, `tentativas`, `impressoEm?`.
- `GET /restaurants/:id/print-jobs?limit=` (acréscimo) — últimos trabalhos (`PrintJob[]` com status) para o painel mostrar se o agente está imprimindo.
- `POST /agent/jobs/test {impressoraId, restaurantId?}` aceita `X-Agent-Token` **ou** o JWT do painel (dono: o próprio restaurante; admin: `restaurantId` ou o restaurante dono da impressora) → `PrintJob`.
- Token do agente inválido → `401 {code:"agente_token"}`. `agenteVistoEm` é atualizado em `/agent/me` e a cada ~60 s de polling.
- **WhatsApp automático:** pedidos simulados (`aoVivo`) não disparam mensagens. `provedor=link` grava os disparos automáticos no log como `manual` (não envia). `POST /restaurants/:id/whatsapp/test` em `link`/`desligado` → `{ok:false, erro}`. Números são normalizados para `55DDDNUMERO`. O aviso ao restaurante leva o link `${PUBLIC_WEB_URL}/painel/pedidos`.
- SSE: novas entidades `notifications` (novo log) e `print-jobs` (job criado/impresso/erro).
- Env novas na API: `API_PUBLIC_URL` (default `http://localhost:4000`), `MERCADOPAGO_API_URL` e `META_GRAPH_URL` (só para testes com servidor fake). Smoke test com fakes: `apps/api/scripts/smoke-v2.mjs`.
