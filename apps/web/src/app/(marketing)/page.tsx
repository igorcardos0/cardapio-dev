import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ChartNoAxesCombined,
  Check,
  CircleCheck,
  CreditCard,
  ExternalLink,
  LayoutDashboard,
  Link2,
  Megaphone,
  MousePointerClick,
  Palette,
  Percent,
  QrCode,
  Receipt,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Timer,
  TrendingUp,
  Utensils,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { HeroDevices } from "@/components/marketing/device-mockup";
import { Faq, type FaqItem } from "@/components/marketing/faq";
import { LandingGallery } from "@/components/marketing/landing-gallery";
import { PricingCards } from "@/components/marketing/pricing";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: { absolute: "Cardápio Pro — Cardápio Digital com PDV integrado e rastreamento de anúncios" },
  description:
    "Cardápio digital bonito com a cara do seu restaurante, PDV integrado, landing page para anúncios e rastreamento do clique até o Pix pago. Sem comissão por pedido. Planos a partir de R$ 149/mês.",
  keywords: ["cardápio digital", "PDV para restaurante", "delivery sem comissão", "pedido por Pix", "rastreamento de anúncios", "landing page restaurante"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Cardápio Pro",
    title: "Cardápio Digital com PDV integrado — Cardápio Pro",
    description: "Venda direto, sem comissão. Do anúncio ao Pix pago, tudo rastreado. Planos a partir de R$ 149/mês.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cardápio Digital com PDV integrado — Cardápio Pro",
    description: "Venda direto, sem comissão. Do anúncio ao Pix pago, tudo rastreado.",
  },
};

/* ------------------------------------------------------------------------ */

const LINK_PAINEL = "/login?papel=dono&next=%2Fpainel";
const LINK_ADMIN = "/login?papel=admin&next=%2Fadmin";

const DEMO_LINKS = [
  { href: "/lp/brasa-burger", label: "Ver landing de exemplo", desc: "A página que recebe o clique do anúncio.", icon: Megaphone },
  { href: "/brasa-burger", label: "Ver cardápio de exemplo", desc: "Sacola, adicionais, cupom e checkout Pix.", icon: Smartphone },
  { href: LINK_PAINEL, label: "Ver painel do restaurante", desc: "Pedidos, cardápio, aparência e relatórios.", icon: LayoutDashboard },
  { href: LINK_ADMIN, label: "Ver admin", desc: "Torre de controle com todos os restaurantes.", icon: ShieldCheck },
  { href: "/demo", label: "Roteiro de demo", desc: "Cliques de anúncio simulados e passo a passo.", icon: Rocket },
];

const NUMEROS = [
  { valor: "+35%", label: "de pedidos diretos em 90 dias" },
  { valor: "0%", label: "de comissão por pedido" },
  { valor: "4 min", label: "do clique no anúncio ao Pix pago" },
  { valor: "15 min", label: "para colocar o cardápio no ar" },
];

const BENEFICIOS = [
  {
    icon: TrendingUp,
    titulo: "Mais pedidos",
    texto: "Landing própria para cada anúncio, cardápio rápido no celular e checkout com Pix em poucos toques. Menos abandono, mais venda direta.",
    itens: ["Landing por restaurante", "Pix com QR Code e copia-e-cola", "Cupons e destaques"],
  },
  {
    icon: ChartNoAxesCombined,
    titulo: "Gestão completa",
    texto: "PDV com kanban de pedidos, alerta sonoro, comanda térmica, entregas por bairro, clientes, cupons e relatórios com funil de conversão.",
    itens: ["Pedidos em tempo real", "Relatórios por origem e campanha", "Extrato de recebimentos"],
  },
  {
    icon: Zap,
    titulo: "Simples de usar",
    texto: "Mude cor, logo e fotos com preview ao vivo. Cadastre produtos arrastando e soltando. Tudo em português, pensado para a correria do salão.",
    itens: ["Editor visual com preview", "Arrastar e soltar", "Funciona no celular"],
  },
];

const RECURSOS = [
  { icon: Palette, titulo: "Seu visual, não o nosso", texto: "Cores, fonte, cantos, logo e capa do seu jeito, com checagem de contraste." },
  { icon: Receipt, titulo: "PDV integrado", texto: "Aceite, prepare, despache e conclua. Kanban ou lista, com impressão 80 mm." },
  { icon: Link2, titulo: "Links rastreados", texto: "Gere links com UTM para cada campanha e veja cliques, pedidos e receita." },
  { icon: QrCode, titulo: "QR Code da mesa", texto: "Cada mesa ou balcão com seu QR, medindo o pedido presencial também." },
  { icon: Wallet, titulo: "Pix e cartão online", texto: "Pagamento confirmado na hora, conciliação e previsão de repasse." },
  { icon: Timer, titulo: "Acompanhamento ao vivo", texto: "O cliente vê o status mudar sozinho: recebido, em preparo, saiu, entregue." },
];

const JORNADA = [
  { icon: Megaphone, titulo: "Anúncio", texto: "Instagram, Google, TikTok, WhatsApp ou QR da mesa.", tag: "utm_source=instagram" },
  { icon: MousePointerClick, titulo: "Landing", texto: "Página com a cara do restaurante e botão “Fazer pedido”.", tag: "landing_visita" },
  { icon: Utensils, titulo: "Cardápio", texto: "Mesma sessão, UTMs preservadas, produto aberto direto.", tag: "visita_cardapio" },
  { icon: ShoppingBag, titulo: "Checkout", texto: "Sacola, entrega por bairro, cupom e escolha do pagamento.", tag: "inicio_checkout" },
  { icon: BadgeCheck, titulo: "Pix pago", texto: "Pagamento confirmado e venda atribuída à campanha certa.", tag: "pedido_pago" },
];

type Cell = boolean | string;
const COMPARATIVO: { recurso: string; nos: Cell; marketplace: Cell; generico: Cell }[] = [
  { recurso: "Comissão por pedido", nos: "0%", marketplace: "12% a 27%", generico: "0%" },
  { recurso: "Personalização visual completa", nos: true, marketplace: false, generico: "Limitada" },
  { recurso: "Landing page por restaurante", nos: "Profissional", marketplace: false, generico: false },
  { recurso: "Rastreamento de campanha até a venda", nos: "Profissional", marketplace: false, generico: false },
  { recurso: "Pix integrado com confirmação automática", nos: true, marketplace: true, generico: "Manual" },
  { recurso: "PDV com gestão de pedidos", nos: true, marketplace: "Simples", generico: false },
  { recurso: "Gestão de tráfego com ROI por campanha", nos: "Premium", marketplace: false, generico: false },
  { recurso: "Dados do cliente são seus", nos: true, marketplace: false, generico: true },
];

const FAQ: FaqItem[] = [
  { q: "Vocês cobram comissão sobre os pedidos?", a: "Não. Você paga a mensalidade do plano e fica com 100% do valor dos pedidos. Para pagamentos online (Pix e cartão) existe apenas a taxa de transação de 1,99%, que cobre o processamento. Pedidos pagos na entrega não têm taxa nenhuma." },
  { q: "Qual a diferença entre os planos?", a: "O Básico (R$ 149/mês) tem o cardápio digital, o PDV, pagamentos online, entregas, cupons, clientes e relatórios de vendas. O Profissional (R$ 279/mês) soma a página de venda (landing) feita pela nossa equipe, links rastreados por campanha e o funil completo com atribuição. O Premium (R$ 1.390/mês) inclui tudo isso e a gestão do seu tráfego pago, com painel de ROI por campanha." },
  { q: "Como funciona a implementação?", a: "No Básico existe uma taxa única de implementação de R$ 497 — cadastro do cardápio, fotos, cores e configuração dos pagamentos. Ela é isenta no plano anual. No Profissional e no Premium a implementação já está inclusa." },
  { q: "A verba dos anúncios está inclusa no Premium?", a: "Não. No Premium nossa equipe planeja, cria e otimiza as campanhas no Meta, Google e TikTok; a verba é paga por você direto às plataformas. No painel de ROI você vê quanto investiu, quantos pedidos vieram, o custo por pedido, o ROAS e o lucro estimado de cada campanha." },
  { q: "Como funciona o rastreamento do anúncio até a venda?", a: "Nos planos Profissional e Premium cada campanha recebe um link com UTMs. Quando o cliente clica, criamos uma sessão que acompanha a landing, o cardápio, a sacola e o checkout. Quando o Pix é confirmado, a venda é atribuída à origem e à campanha certas, e você vê a jornada completa no detalhe do pedido." },
  { q: "Posso trocar de plano depois?", a: "Sim. Você começa no plano que faz sentido hoje e faz upgrade quando quiser — os recursos são liberados na hora, sem perder nenhum dado." },
  { q: "Consigo usar junto com o iFood?", a: "Sim. Muitos clientes usam o Cardápio Pro para trazer os pedidos recorrentes para o canal direto, sem comissão, e mantêm o marketplace para descoberta." },
  { q: "Tem fidelidade ou multa para cancelar?", a: "Não. É mensal, sem fidelidade (o plano anual dá desconto na implementação do Básico). E dá para testar antes: o período de avaliação é gratuito." },
];

/* ------------------------------------------------------------------------ */

function SectionHeading({ eyebrow, title, subtitle, className }: { eyebrow: string; title: React.ReactNode; subtitle?: string; className?: string }) {
  return (
    <div className={cn("mx-auto max-w-2xl text-center", className)}>
      <p className="text-sm font-semibold tracking-wide text-brand uppercase">{eyebrow}</p>
      <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-balance sm:text-4xl lg:text-[44px] lg:leading-[1.1]">{title}</h2>
      {subtitle && <p className="mt-4 text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">{subtitle}</p>}
    </div>
  );
}

function CompareCell({ v, highlight }: { v: Cell; highlight?: boolean }) {
  if (v === true)
    return (
      <span className={cn("inline-grid size-7 place-items-center rounded-full", highlight ? "bg-primary text-primary-foreground" : "bg-emerald-50 text-emerald-600")}>
        <Check className="size-4" strokeWidth={3} aria-label="Sim" />
      </span>
    );
  if (v === false)
    return (
      <span className="inline-grid size-7 place-items-center rounded-full bg-muted text-muted-foreground">
        <X className="size-4" aria-label="Não" />
      </span>
    );
  return <span className={cn("text-sm font-semibold", highlight ? "text-brand" : "text-muted-foreground")}>{v}</span>;
}

export default function HomePage() {
  return (
    <>
      {/* ================================================================ HERO */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="mk-grid-bg pointer-events-none absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(251,146,60,0.22),transparent)]" />

        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pt-12 pb-16 sm:px-6 sm:pt-16 lg:grid-cols-[1.02fr_1fr] lg:gap-10 lg:px-8 lg:pt-20 lg:pb-24">
          <div className="text-center lg:text-left">
            <Link
              href="#rastreamento"
              className="mk-rise inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50/80 py-1 pr-3 pl-1 text-xs font-semibold text-orange-800 backdrop-blur transition-colors hover:bg-orange-100"
            >
              <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] text-primary-foreground">Novo</span>
              Rastreamento do anúncio ao Pix pago
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
            <h1 className="mk-rise-2 mt-6 text-[40px] leading-[1.04] font-extrabold tracking-[-0.035em] text-balance sm:text-6xl lg:text-[68px]">
              Cardápio Digital com <span className="mk-shimmer-text">PDV integrado</span>
            </h1>
            <p className="mk-rise-3 mx-auto mt-6 max-w-xl text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl lg:mx-0">
              Venda direto pelo seu próprio cardápio, com a cara do seu restaurante. Receba no Pix, gerencie os pedidos num só lugar e saiba exatamente qual anúncio trouxe cada venda.
              <span className="font-semibold text-foreground"> Sem comissão.</span>
            </p>
            <div className="mk-rise-4 mt-9 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center lg:justify-start">
              <Button size="lg" className="h-12 gap-2 rounded-xl px-6 text-base shadow-lg shadow-orange-600/25" render={<Link href="/brasa-burger" />}>
                Ver cardápio de exemplo <ArrowRight className="size-4" />
              </Button>
              <Button size="lg" variant="outline" className="h-12 rounded-xl px-6 text-base" render={<Link href="/login?papel=dono" />}>
                Começar agora
              </Button>
            </div>
            <div className="mk-rise-4 mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted-foreground lg:justify-start">
              <Link href="/lp/brasa-burger" className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:text-foreground hover:underline">
                Ver landing de exemplo <ExternalLink className="size-3.5" aria-hidden />
              </Link>
              <Link href={LINK_PAINEL} className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:text-foreground hover:underline">
                Ver painel <ExternalLink className="size-3.5" aria-hidden />
              </Link>
              <Link href="/demo" className="inline-flex items-center gap-1 font-medium underline-offset-4 hover:text-foreground hover:underline">
                Roteiro de demo <ExternalLink className="size-3.5" aria-hidden />
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground lg:justify-start">
              {["A partir de R$ 149/mês", "0% de comissão", "Sem fidelidade"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CircleCheck className="size-4 text-emerald-600" aria-hidden /> {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="mk-rise-3">
            <HeroDevices />
          </div>
        </div>
      </section>

      {/* ============================================================= NÚMEROS */}
      <section aria-label="Resultados" className="border-y bg-card/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
          {NUMEROS.map((n, i) => (
            <div key={n.label} className={cn("px-4 text-center", i > 0 && "md:border-l")}>
              <p className="text-4xl font-extrabold tracking-tight text-brand sm:text-5xl">{n.valor}</p>
              <p className="mt-2 text-sm text-muted-foreground">{n.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ========================================================== BENEFÍCIOS */}
      <section id="recursos" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Por que Cardápio Pro"
            title="Tudo que o seu delivery precisa, sem pagar comissão"
            subtitle="Do cardápio bonito ao relatório de campanha. Uma plataforma só, feita para restaurante vender mais pelo canal próprio."
          />
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {BENEFICIOS.map((b) => (
              <div key={b.titulo} className="group relative overflow-hidden rounded-3xl border bg-card p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg">
                <div aria-hidden className="absolute -top-16 -right-16 size-40 rounded-full bg-brand-soft opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
                <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <b.icon className="size-6" aria-hidden />
                </span>
                <h3 className="mt-6 text-xl font-bold tracking-tight">{b.titulo}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{b.texto}</p>
                <ul className="mt-6 space-y-2.5 border-t pt-5">
                  {b.itens.map((it) => (
                    <li key={it} className="flex items-center gap-2 text-sm font-medium">
                      <Check className="size-4 text-brand" strokeWidth={3} aria-hidden /> {it}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-5 grid gap-px overflow-hidden rounded-3xl border bg-border sm:grid-cols-2 lg:grid-cols-3">
            {RECURSOS.map((r) => (
              <div key={r.titulo} className="flex gap-4 bg-card p-6">
                <r.icon className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <div>
                  <p className="font-semibold">{r.titulo}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.texto}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================================================= RASTREAMENTO */}
      <section id="rastreamento" className="relative scroll-mt-20 overflow-hidden bg-[#111113] py-20 text-zinc-100 sm:py-28">
        <div aria-hidden className="pointer-events-none absolute top-0 left-1/2 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(234,88,12,0.28),transparent)]" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-wide text-orange-400 uppercase">O diferencial</p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-balance text-white sm:text-4xl lg:text-[44px] lg:leading-[1.1]">Do anúncio à venda, cada passo rastreado</h2>
            <p className="mt-4 text-base leading-relaxed text-zinc-400 sm:text-lg">
              Pare de adivinhar qual post vendeu. O Cardápio Pro acompanha o cliente desde o clique no anúncio até o Pix confirmado e mostra a jornada completa em cada pedido.
            </p>
          </div>

          <ol className="relative mt-16 grid gap-4 md:grid-cols-5 md:gap-3">
            <svg aria-hidden className="absolute top-8 right-[10%] left-[10%] hidden h-2 md:block" preserveAspectRatio="none" viewBox="0 0 100 2">
              <line x1="0" y1="1" x2="100" y2="1" stroke="rgba(251,146,60,0.55)" strokeWidth="2" vectorEffect="non-scaling-stroke" className="mk-dash" />
            </svg>
            {JORNADA.map((j, i) => (
              <li key={j.titulo} className="relative flex gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-5 md:flex-col md:items-center md:gap-0 md:border-0 md:bg-transparent md:p-0 md:text-center">
                <span
                  className={cn(
                    "relative grid size-16 shrink-0 place-items-center rounded-2xl border",
                    i === JORNADA.length - 1 ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300" : "border-white/10 bg-zinc-900 text-orange-400",
                  )}
                >
                  <j.icon className="size-7" aria-hidden />
                  <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{i + 1}</span>
                </span>
                <div className="md:mt-5">
                  <p className="text-lg font-bold text-white">{j.titulo}</p>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-400">{j.texto}</p>
                  <code className="mt-3 inline-block rounded-md bg-white/5 px-2 py-1 font-mono text-[11px] text-orange-300">{j.tag}</code>
                </div>
              </li>
            ))}
          </ol>

          {/* exemplo de jornada */}
          <div className="mx-auto mt-16 grid max-w-5xl gap-5 lg:grid-cols-[1.25fr_1fr]">
            <div className="rounded-3xl border border-white/10 bg-zinc-900/80 p-6 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-white">Jornada do pedido #1048</p>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">Pix pago · R$ 102,80</span>
              </div>
              <ul className="mt-5 space-y-4">
                {[
                  ["19:02", "Clicou no anúncio", "Instagram · stories · combo_casal"],
                  ["19:02", "Visitou a landing", "/lp/brasa-burger"],
                  ["19:03", "Abriu o cardápio", "mesma sessão, UTMs preservadas"],
                  ["19:05", "Adicionou Combo Casal à sacola", "+ Milkshake Ovomaltine"],
                  ["19:06", "Gerou o Pix", "QR Code + copia-e-cola"],
                  ["19:06", "Pagamento confirmado", "venda atribuída à campanha"],
                ].map(([h, t, d], i, arr) => (
                  <li key={t} className="relative flex gap-4">
                    {i < arr.length - 1 && <span aria-hidden className="absolute top-5 left-[5px] h-[calc(100%+4px)] w-px bg-white/10" />}
                    <span className={cn("mt-1.5 size-[11px] shrink-0 rounded-full ring-4", i === arr.length - 1 ? "bg-emerald-400 ring-emerald-400/15" : "bg-orange-500 ring-orange-500/15")} />
                    <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-100">{t}</p>
                        <p className="truncate text-xs text-zinc-500">{d}</p>
                      </div>
                      <span className="font-mono text-xs text-zinc-500">{h}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-5">
              <div className="rounded-3xl border border-white/10 bg-zinc-900/80 p-6">
                <p className="text-sm text-zinc-400">Receita por origem · 30 dias</p>
                <ul className="mt-4 space-y-3">
                  {[
                    ["Instagram", 42],
                    ["Google Ads", 24],
                    ["WhatsApp", 18],
                    ["QR da mesa", 10],
                    ["TikTok", 6],
                  ].map(([o, v]) => (
                    <li key={o}>
                      <div className="flex justify-between text-sm">
                        <span className="text-zinc-200">{o}</span>
                        <span className="font-semibold text-white">{v}%</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/5">
                        <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400" style={{ width: `${v}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
              <Button size="lg" className="h-12 rounded-xl text-base" render={<Link href="/demo" />}>
                Simular um clique de anúncio <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ========================================================= COMPARATIVO */}
      <section id="comparativo" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Comparativo" title="Por que não um marketplace ou um cardápio genérico?" subtitle="Marketplace cobra caro e fica com o seu cliente. Cardápio genérico não diz de onde vem a venda. A gente resolve os dois." />
          <div className="mt-12 overflow-x-auto rounded-3xl border bg-card shadow-sm">
            <table className="w-full min-w-[620px] text-left">
              <caption className="sr-only">Comparação entre Cardápio Pro, marketplaces e cardápios genéricos</caption>
              <thead>
                <tr className="border-b">
                  <th scope="col" className="w-[40%] p-5 text-sm font-medium text-muted-foreground">
                    Recurso
                  </th>
                  <th scope="col" className="bg-brand-soft p-5 text-center">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-brand">
                      <Sparkles className="size-4" aria-hidden /> Cardápio Pro
                    </span>
                  </th>
                  <th scope="col" className="p-5 text-center text-sm font-semibold">
                    Marketplaces
                  </th>
                  <th scope="col" className="p-5 text-center text-sm font-semibold">
                    Cardápios genéricos
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARATIVO.map((r) => (
                  <tr key={r.recurso} className="border-b last:border-0">
                    <th scope="row" className="p-5 text-sm font-medium">
                      {r.recurso}
                    </th>
                    <td className="bg-brand-soft p-5 text-center">
                      <CompareCell v={r.nos} highlight />
                    </td>
                    <td className="p-5 text-center">
                      <CompareCell v={r.marketplace} />
                    </td>
                    <td className="p-5 text-center">
                      <CompareCell v={r.generico} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* =============================================================== PREÇO */}
      <section id="preco" className="scroll-mt-20 border-y bg-gradient-to-b from-orange-50/60 to-background py-20 sm:py-28">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Planos"
            title="Três planos. Nenhuma comissão."
            subtitle="Faça a conta: num marketplace, 300 pedidos de R$ 60 com 20% de comissão custam R$ 3.600 por mês. Aqui, a partir de R$ 149 — e você escolhe até onde quer ir: sistema, página de venda com rastreamento ou tráfego pago com ROI."
          />
          <PricingCards />
          <div className="mx-auto mt-10 grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
            <div className="rounded-2xl border bg-card p-4">
              <Percent className="size-5 text-brand" aria-hidden />
              <p className="mt-2 text-sm font-semibold">0% por pedido</p>
              <p className="text-xs text-muted-foreground">Pedido na entrega sem taxa nenhuma</p>
            </div>
            <div className="rounded-2xl border bg-card p-4">
              <CreditCard className="size-5 text-brand" aria-hidden />
              <p className="mt-2 text-sm font-semibold">1,99% no online</p>
              <p className="text-xs text-muted-foreground">Taxa de transação Pix e cartão</p>
            </div>
            <div className="rounded-2xl border bg-card p-4">
              <TrendingUp className="size-5 text-brand" aria-hidden />
              <p className="mt-2 text-sm font-semibold">Upgrade quando quiser</p>
              <p className="text-xs text-muted-foreground">Recursos liberados na hora, sem perder dados</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ GALERIA */}
      <section id="exemplos" className="scroll-mt-20 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Exemplos ao vivo"
            title="6 restaurantes, 6 identidades diferentes"
            subtitle="Cada landing e cada cardápio seguem o tema do restaurante: cores, fonte, cantos e fotos. Clique e navegue como se fosse o cliente."
          />
          <div className="mt-14">
            <LandingGallery />
          </div>
        </div>
      </section>

      {/* =============================================================== DEMO */}
      <section aria-labelledby="demo-titulo" className="pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-[28px] border bg-card p-6 shadow-sm sm:p-10">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold tracking-wide text-brand uppercase">Experimente agora</p>
                <h2 id="demo-titulo" className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Veja cada visão funcionando
                </h2>
              </div>
              <p className="max-w-sm text-sm text-muted-foreground">Ambiente de demonstração com dados fictícios, atualizados em tempo real.</p>
            </div>
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {DEMO_LINKS.map((d) => (
                <Link
                  key={d.href}
                  href={d.href}
                  className="group flex flex-col rounded-2xl border bg-background p-5 transition-all hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <d.icon className="size-5" aria-hidden />
                  </span>
                  <p className="mt-4 flex items-center gap-1 font-semibold">
                    {d.label} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{d.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ FAQ */}
      <section id="faq" className="scroll-mt-20 border-t bg-card/40 py-20 sm:py-28">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <SectionHeading eyebrow="Dúvidas" title="Perguntas frequentes" />
          <div className="mt-12">
            <Faq items={FAQ} />
          </div>
        </div>
      </section>

      {/* ========================================================== CTA FINAL */}
      <section className="px-4 py-20 sm:px-6 sm:py-24 lg:px-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-gradient-to-br from-orange-500 via-orange-600 to-orange-700 px-6 py-14 text-center text-white shadow-2xl shadow-orange-600/25 sm:px-12 sm:py-20">
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-white/10 blur-2xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-amber-300/20 blur-3xl" />
          <Store className="relative mx-auto size-10 opacity-90" aria-hidden />
          <h2 className="relative mx-auto mt-5 max-w-2xl text-3xl font-extrabold tracking-tight text-balance sm:text-5xl">Seu cardápio, suas vendas, seus dados.</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/85">Coloque o restaurante no ar hoje e descubra qual anúncio realmente vende.</p>
          <div className="relative mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <Button size="lg" className="h-12 rounded-xl bg-white px-6 text-base text-orange-700 hover:bg-white/90" render={<Link href="/login?papel=dono" />}>
              Começar agora <ArrowRight className="size-4" />
            </Button>
            <Button size="lg" variant="outline" className="h-12 rounded-xl border-white/40 bg-transparent px-6 text-base text-white hover:bg-white/10 hover:text-white" render={<Link href="/brasa-burger" />}>
              Ver cardápio de exemplo
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
