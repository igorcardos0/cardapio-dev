# Fundação do projeto (leia antes de codar)

> **Atualização — monorepo com API real.** O projeto agora é um monorepo pnpm: `apps/web` (Next.js), `apps/api` (NestJS + Prisma + PostgreSQL) e `packages/shared` (tipos, planos, regras puras, catálogo e seed). Não existe mais banco no navegador: `src/lib/store/db.ts` e `src/lib/mock/{seed,random,pix}` foram removidos.
> - Telas continuam chamando **somente** `apps/web/src/lib/services/*`, que agora fazem HTTP para a API (`src/lib/api.ts`, base `NEXT_PUBLIC_API_URL`, token JWT do `useAuth`). Contrato de rotas: `docs/API.md`.
> - `useQuery` revalida as consultas ao receber eventos do SSE `GET /events` (`src/lib/live.ts`).
> - `src/lib/{types,format,theme,restaurant-status,card}.ts`, `tracking/normalize.ts` e `mock/catalog.ts` são re-exports de `@cardapio/shared`.
> - Planos (`@cardapio/shared/plans`): Básico, Profissional e Premium; recursos fora do plano aparecem com cadeado e card de upgrade (`components/panel/plan/plan-gate.tsx`), e a API responde 402.
> - Pedidos ao vivo, expiração de Pix e seed rodam na API. O restante deste documento (padrões de UI, Base UI, tokens, componentes compartilhados) continua valendo; menções ao "mock" e à store descrevem a versão anterior.

SaaS de cardápio digital + PDV multi-restaurante, **somente frontend**, dados mock persistidos no navegador.
Tudo em pt-BR, moeda com `moeda()` de `@/lib/format`.

## Stack e pegadinhas desta versão
- **Next.js 16.4 (App Router)**, React 19.3, TS strict. `cacheComponents` está DESLIGADO (modelo clássico).
  - Em páginas server, `params` é `Promise` (`const { slug } = await params`). O mais simples aqui: `page.tsx` server mínimo que faz `await params` e renderiza um componente client; ou `"use client"` + `useParams()`.
  - `useSearchParams()` exige `<Suspense>` acima. Para tracking, prefira `window.location.search` dentro de `useEffect`.
  - Docs locais: `node_modules/next/dist/docs/`.
- **Tailwind v4** (sem tailwind.config; tokens em `src/app/globals.css`).
- **shadcn/ui estilo "base-nova" = Base UI (`@base-ui/react`), NÃO Radix.**
  - Não existe `asChild`. Use a prop `render`: `<Button render={<Link href="/x" />}>Ir</Button>`, `<DialogTrigger render={<Button />}>Abrir</DialogTrigger>`.
  - `Select`: `<Select value onValueChange={(v) => ...}>` — `v` pode ser `null`. `SelectValue` aceita função children `{(v) => label}`.
  - `Dialog`/`Sheet`: `open` + `onOpenChange(open)`. `SheetContent side="right"|"bottom"...`.
  - `Switch`: `checked` + `onCheckedChange`. `Checkbox`: `checked` + `onCheckedChange`. `RadioGroup`: `value` + `onValueChange`. `Tabs`: `value` + `onValueChange`.
  - Componentes em `src/components/ui/*` — leia a assinatura antes de usar. Pode adicionar outros com `npx shadcn@latest add <nome> -y` (cuidado: não sobrescreva os existentes).
- **lucide-react v1**: NÃO há ícones de marca (Instagram, Facebook...). Confira se um ícone existe antes de usar (`node -e "console.log('X' in require('lucide-react'))"`).
- Recharts 3, react-hook-form + zod 4 (`@hookform/resolvers/zod`), dnd-kit (core/sortable), date-fns 4 (`ptBR`), sonner (`toast`), qrcode.
- `cn` vem de `@/lib/utils`.

## Regras de arquitetura (obrigatórias)
1. **Telas nunca importam `@/lib/store/db` nem `@/lib/mock/*` diretamente** (exceto `@/lib/mock/catalog` para constantes como `PALETAS_SEGMENTO`, `SEGMENTO_LABEL`, `IMG/img`). Sempre via `@/lib/services/*` (async, com latência simulada).
2. Leitura reativa: `useQuery(() => service(...), [deps])` de `@/lib/services/use-query` → `{ data, loading, error, refetch }`. Ela **refaz a consulta sozinha** quando qualquer dado muda (nesta aba ou em outra). `loading` só é true no 1º carregamento → mostre `Skeleton`.
3. Mutação: chame o service (`await updateOrderStatus(...)`) e dê `toast`. Não precisa refetch manual.
4. Multi-tenant: painel usa `useCurrentRestaurant()` (`@/hooks/use-current-restaurant`) e passa `restaurantId` para os services. Admin vê tudo.
5. Nada de `any`. Nada de cor de marca hardcoded no cardápio público/landing (use tokens `bg-primary`, `text-primary-foreground`, `bg-background`, `bg-card`, `text-muted-foreground`, `border`, `bg-accent`, var `--brand-soft`).
6. Painel e admin usam tokens da plataforma (laranja): `bg-primary`/`text-primary`, `bg-brand`, `text-brand`, `bg-brand-soft`, sidebar escura `bg-sidebar text-sidebar-foreground`.

## Mapa da fundação (já pronto — leia os arquivos para assinaturas exatas)
- `src/lib/types.ts` — todos os tipos de domínio.
- `src/lib/format.ts` — `moeda, numero, percentual(fração), moedaCompacta, data, dataHora, hora, dataCurta, relativo, fmt, telefone(máscara), somenteDigitos, whatsappLink, enderecoLinha, mapsLink, slugify, iniciais`.
- `src/lib/theme.ts` — `themeVars/themeStyle(tema)`, `applyThemeToBody`, `contrastRatio`, `bestForeground`, `themeWarnings(tema)`, `PALETAS_SUGERIDAS`, `FONTES`, `logoSvgDataUrl`, `mix`, `alpha`.
- `src/lib/restaurant-status.ts` — `getOpenStatus(restaurant)` → `{ aberto, label: "Aberto agora" | "Fechado · abre às 18h", detalhe, proximaAbertura }`, `DIA_LABEL`.
- `src/lib/card.ts` — `detectBandeira, maskCard, maskValidade, CARTAO_TESTE_APROVADO ("4111 1111 1111 1111"), CARTAO_TESTE_RECUSADO ("4000 0000 0000 0002")`.
- `src/lib/csv.ts` — `downloadCSV(nome, rows)`.
- `src/lib/tracking/normalize.ts` — `ORIGEM_LABEL`, `LINK_PRESETS`, `readTrackingParams`, `normalizeOrigem`.
- `src/lib/tracking/client.ts` (client only) — `initTracking({ restaurantId, page: "landing"|"cardapio", pixels })` → Promise<TrackingSession> (idempotente; registra landing_visita/visita_cardapio; loga pixels demo no console), `track(restaurantId, tipo, meta)`, `currentSessionId(restaurantId)`, `menuUrlFromLanding(slug, session)`.
- `src/lib/store/cart.ts` — `useCart` (add/setQty/remove/clear/setCupom, `bump` p/ animar badge), `useRestaurantCart(restaurantId)` → `{ items, cupom, subtotal, quantidade }`, `precoUnitario`, `totalItem`.
- `src/lib/store/auth.ts` — `useAuth` → `{ session: { role, restaurantId?, nome, impersonando? } | null, hydrated, login, logout }`.

### Services (`src/lib/services/`)
- `restaurants.ts` — `listRestaurants, getRestaurant(id), getRestaurantBySlug(slug), getMenu(slug)` (restaurante + categorias ativas + produtos + zonas), `updateRestaurant(id, patch), updateTheme, setRestaurantStatus, isSlugAvailable, createRestaurant(NewRestaurantInput), listActivity, logActivity, paletasPorSegmento`.
- `products.ts` — categorias (`listCategories, saveCategory, deleteCategory, reorderCategories`), produtos (`listProducts, getProduct, saveProduct, deleteProduct, duplicateProduct, setProductAvailability, reorderProducts`), zonas (`listZones, saveZone, deleteZone`), cupons (`listCoupons, saveCoupon, deleteCoupon, validateCoupon(rid, codigo, subtotal)`).
- `orders.ts` — `listOrders(filter), getOrder(id)` → `{order, payment, attribution, restaurant}`, `createOrder(CheckoutInput)` (lança `CheckoutError` com `.code`), `markPixViewed, confirmPixPayment(paymentId), expirePixPayment, updateOrderStatus(id, status, motivo?), nextStatusFor(order), simulateLiveOrder`, `STATUS_LABEL, METODO_LABEL, TIPO_LABEL`.
- `payments.ts` — `listPayments(filter), getPayment, updatePaymentSettings, reconciliation, refundPayment`.
- `tracking.ts` — `getJourney(orderId), journeyToText, listLinks(rid?)` (com `urlFinal` calculada), `createLink, deleteLink, buildLinkUrl, listSessions, listLiveEvents`.
- `landing.ts` — `getLanding(rid), getLandingBySlug(slug), updateLanding(rid, patch)`.
- `customers.ts` — `listCustomers(rid), getCustomer(id)`.
- `analytics.ts` — `presetPeriod("hoje"|"7d"|"30d"|"90d"|"mes")`, `getReport({restaurantId?, from, to})` (resumo, série diária, por pagamento/origem/campanha, funil com % e queda, landing×direto, first×last touch, heatmap[7][24], top/bottom produtos, dispositivos), `getRestaurantDashboard(rid)`, `getPlatformDashboard()`, `getRestaurantsHealth()`, `getPlatformTracking(opts)`, `getPixReport(opts)`, `getPaymentsOverview(opts)`, `getRestaurantStatement(rid, period)`, `getSubscriptionsOverview()`, `FUNNEL_STEPS`.
- `platform.ts` — `getPlatformSettings, updatePlatformSettings, listSubscriptions, getSubscription, setSubscriptionStatus, markInvoicesPaid, resetDemoData()` ("Restaurar dados de exemplo").

### Componentes compartilhados (`src/components/shared/`)
- `kit.tsx` — `PageHeader, KpiCard, Panel, EmptyState, CopyButton, QrCodeImage({value, download}), useQrDataUrl, PeriodSelect + PeriodPreset, RestaurantLogo, BarMeter, Sparkline, imageFileToDataUrl(file)` (use para upload: redimensiona e vira data URL).
- `status-badge.tsx` — `OrderStatusBadge, PaymentStatusBadge, PAY_STATUS_LABEL, ORDER_STATUS_DOT`.
- `journey-timeline.tsx` — `<JourneyTimeline order attribution />` (jornada anúncio→landing→cardápio→pagamento). Use no detalhe do pedido do painel E do admin.
- `theme-scope.tsx` — `<ThemeScope tema>` aplica o tema do restaurante (CSS vars) no container e no body.
- `auth-guard.tsx` — `<RequireRole role="dono"|"admin">`.
- `live-orders.tsx` — `<LiveOrdersSimulator />` (pedido novo no Brasa Burger a cada 30–60 s com toast+som), `playBeep()`.
- `category-icon.tsx` — `<CategoryIcon name>` e `CATEGORY_ICONS`.

## Contratos entre telas
- IDs do seed: restaurantes `rst_1` (Brasa Burger, slug `brasa-burger`, principal), `rst_2` sakura-sushi, `rst_3` nonna-pizzaria, `rst_4` acai-da-praia, `rst_5` marmita-fit (inadimplente), `rst_6` padaria-pao-quente (trial).
- **Preview ao vivo** (painel → cardápio/landing): o painel embute `<iframe src="/{slug}?preview=1">` ou `/lp/{slug}?preview=1` e envia `postMessage({ type: "cardapio-preview", tema?: Tema, logoUrl?, capaUrl?, landing?: Partial<LandingPage> }, origin)`. Com `?preview=1` a página pública: não registra tracking, esconde o seletor de demo, e aplica overrides recebidos por `message` (verificar `event.origin === window.location.origin`).
- **Impersonação**: admin "entrar como restaurante" → `login({ role: "admin", restaurantId, nome: "Super admin", impersonando: true })` + `router.push("/painel")`. O layout do painel mostra banner "Você está vendo como {nome} · Sair" quando `session.impersonando`; Sair → `login({ role: "admin", nome: "Super admin" })` + `/admin/restaurantes`.
- Login mock (`/login`): Cliente → `login({role:"cliente", nome})` + `/brasa-burger`; Dono → escolhe restaurante → `login({role:"dono", restaurantId, nome: dono.nome})` + `/painel`; Admin → `login({role:"admin", nome:"Super admin"})` + `/admin`. `/login?next=...&papel=dono|admin` vem do guard.
- Acompanhamento do pedido: `/{slug}/pedido/{orderId}`. Checkout: `/{slug}/checkout`.
- Produto direto via link: `/{slug}?produto={productId}` abre o modal do produto.

## Verificação (cada agente)
- **Não rode `npm run build` nem `npm run dev`** (há agentes em paralelo; o integrador roda o build no fim).
- Rode `npx tsc --noEmit -p .` e `npx eslint <suas pastas>` e corrija tudo no que é seu.
- Não edite arquivos da fundação (`src/lib/**`, `src/components/shared/**`, `src/components/ui/**`, `src/app/layout.tsx`, `globals.css`). Se precisar de algo novo, crie no seu diretório; se for indispensável mudar a fundação, descreva a mudança no relatório final.
