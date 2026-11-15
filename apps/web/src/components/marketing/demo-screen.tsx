"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bug,
  Camera,
  ChefHat,
  Globe,
  Image as ImageIcon,
  Link2,
  type LucideIcon,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Music2,
  QrCode,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  ThumbsUp,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { CopyButton, RestaurantLogo } from "@/components/shared/kit";
import { resetDemoData } from "@/lib/services/platform";
import { listRestaurants } from "@/lib/services/restaurants";
import { listLinks } from "@/lib/services/tracking";
import { useQuery } from "@/lib/services/use-query";
import { useAuth } from "@/lib/store/auth";
import { signInDemoAs } from "@/lib/services/auth";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import type { DestinoLink } from "@/lib/types";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------------ */
/* Links fixos do Brasa Burger (rst_1) — espelham os links rastreados do seed */
/* ------------------------------------------------------------------------ */

interface AdLink {
  id: string;
  canal: string;
  acao: string;
  destino: DestinoLink;
  url: string;
  icon: LucideIcon;
  /** cor do chip do canal (ilustrativo, página de marketing) */
  chip: string;
}

const BRASA_LINKS: AdLink[] = [
  {
    id: "rst_1_lk1",
    canal: "Instagram Stories",
    acao: "Simular clique no anúncio do Instagram Stories",
    destino: "landing",
    url: "/lp/brasa-burger?utm_source=instagram&utm_medium=stories&utm_campaign=combo_casal&utm_content=insta_stories_combo_casal&lid=rst_1_lk1",
    icon: Camera,
    chip: "bg-gradient-to-br from-fuchsia-500 via-rose-500 to-amber-400 text-white",
  },
  {
    id: "rst_1_lk2",
    canal: "Instagram Feed",
    acao: "Simular clique no post patrocinado do Feed",
    destino: "landing",
    url: "/lp/brasa-burger?utm_source=instagram&utm_medium=feed&utm_campaign=smash_duplo&lid=rst_1_lk2",
    icon: ImageIcon,
    chip: "bg-gradient-to-br from-purple-500 to-pink-500 text-white",
  },
  {
    id: "rst_1_lk3",
    canal: "Google Ads",
    acao: "Simular clique no anúncio do Google (“hambúrguer Indaiatuba”)",
    destino: "cardapio",
    url: "/brasa-burger?utm_source=google&utm_medium=cpc&utm_campaign=google_hamburguer_indaiatuba&lid=rst_1_lk3&gclid=demo123",
    icon: Search,
    chip: "bg-sky-500 text-white",
  },
  {
    id: "rst_1_lk4",
    canal: "WhatsApp · lista VIP",
    acao: "Simular clique na mensagem da lista VIP",
    destino: "cardapio",
    url: "/brasa-burger?utm_source=whatsapp&utm_medium=broadcast&utm_campaign=whatsapp_lista_vip&lid=rst_1_lk4",
    icon: MessageCircle,
    chip: "bg-emerald-500 text-white",
  },
  {
    id: "rst_1_lk5",
    canal: "Facebook Ads · Brasa Bacon",
    acao: "Simular clique no anúncio do produto Brasa Bacon",
    destino: "produto",
    url: "/brasa-burger?produto=rst_1_p6&utm_source=facebook&utm_medium=paid_social&utm_campaign=brasa_bacon_promo&lid=rst_1_lk5&fbclid=demo456",
    icon: ThumbsUp,
    chip: "bg-blue-600 text-white",
  },
  {
    id: "rst_1_lk6",
    canal: "TikTok Ads",
    acao: "Simular clique no vídeo “Smash ASMR”",
    destino: "landing",
    url: "/lp/brasa-burger?utm_source=tiktok&utm_medium=paid_social&utm_campaign=smash_asmr&lid=rst_1_lk6&ttclid=demo789",
    icon: Music2,
    chip: "bg-zinc-900 text-white",
  },
  {
    id: "rst_1_lk7",
    canal: "Site próprio",
    acao: "Simular clique no botão “Pedir agora” do site",
    destino: "cardapio",
    url: "/brasa-burger?utm_source=site&utm_medium=referral&utm_campaign=site_botao_pedir&lid=rst_1_lk7",
    icon: Globe,
    chip: "bg-slate-600 text-white",
  },
  {
    id: "rst_1_lk8",
    canal: "QR Code da mesa",
    acao: "Simular leitura do QR Code do balcão",
    destino: "cardapio",
    url: "/brasa-burger?utm_source=qrcode&utm_medium=offline&utm_campaign=qr_mesa_balcao&lid=rst_1_lk8",
    icon: QrCode,
    chip: "bg-orange-600 text-white",
  },
];

const DESTINO_LABEL: Record<DestinoLink, string> = { landing: "Landing", cardapio: "Cardápio", produto: "Produto" };

/** acrescenta debug=1 às URLs de landing */
function withDebug(url: string, on: boolean) {
  if (!on || !url.includes("/lp/")) return url;
  return url + (url.includes("?") ? "&" : "?") + "debug=1";
}

const noopSubscribe = () => () => {};
function useOrigin() {
  return useSyncExternalStore(
    noopSubscribe,
    () => window.location.origin,
    () => "",
  );
}

function sourceLabel(src: string) {
  return (ORIGEM_LABEL as Record<string, string | undefined>)[src] ?? src;
}

/* ------------------------------------------------------------------------ */
/* Roteiro                                                                    */
/* ------------------------------------------------------------------------ */

type StepAction = { kind: "link"; label: string; href: string; newTab?: boolean } | { kind: "login"; label: string; role: "dono" | "admin" | "cliente"; path: string };

interface Step {
  titulo: string;
  texto: string;
  mostrar: string[];
  acoes: StepAction[];
}

const IG_STORIES = BRASA_LINKS[0].url;

const STEPS: Step[] = [
  {
    titulo: "Personalização ao vivo",
    texto: "Entre como dono do Brasa Burger, abra Aparência e troque a cor primária ou o logo. Com o cardápio aberto em outra aba, a mudança aparece na hora.",
    mostrar: ["Preview no frame de celular", "Checagem de contraste", "/brasa-burger refletindo a nova cor"],
    acoes: [
      { kind: "login", label: "Entrar como dono · Aparência", role: "dono", path: "/painel/aparencia" },
      { kind: "link", label: "Abrir /brasa-burger", href: "/brasa-burger", newTab: true },
    ],
  },
  {
    titulo: "Clique no anúncio até o Pix pago",
    texto: "Abra o anúncio do Instagram Stories, toque em “Fazer pedido” na landing, monte a sacola, escolha Pix no checkout e clique em “Simular pagamento aprovado”.",
    mostrar: ["Mesma sessão da landing ao cardápio (UTMs preservadas)", "QR Code Pix com contador de 15 min", "Pedido vira Novo e abre o acompanhamento"],
    acoes: [{ kind: "link", label: "Abrir anúncio do Instagram Stories", href: IG_STORIES, newTab: true }],
  },
  {
    titulo: "Pedido chega no painel e no admin",
    texto: "O pedido aparece como Novo no painel (com som e toast) e no admin. Abra o detalhe e mostre a jornada: Instagram / stories / combo_casal e “passou pela landing”.",
    mostrar: ["Jornada completa no detalhe do pedido", "Cobrança Pix como paga com a origem correta", "Atribuição first × last touch"],
    acoes: [
      { kind: "login", label: "Painel · Pedidos", role: "dono", path: "/painel/pedidos" },
      { kind: "login", label: "Admin · Pix trackeado", role: "admin", path: "/admin/pix" },
    ],
  },
  {
    titulo: "Mudar status e ver o acompanhamento",
    texto: "No painel, aceite o pedido e avance para Em preparo e Saiu para entrega. A aba do cliente (/brasa-burger/pedido/…) atualiza sozinha.",
    mostrar: ["Kanban arrastando entre colunas", "Timeline do cliente com horários", "Comanda térmica 80 mm"],
    acoes: [{ kind: "login", label: "Entrar como dono · Pedidos", role: "dono", path: "/painel/pedidos" }],
  },
  {
    titulo: "Criar um link rastreado",
    texto: "Em Links rastreados, crie um link (ex.: Instagram · stories · nova campanha), abra a URL gerada, faça um pedido e volte: cliques, pedidos e receita do link aumentam.",
    mostrar: ["Presets de origem preenchendo as UTMs", "QR Code do link", "Tabela com conversão e mini-gráfico"],
    acoes: [{ kind: "login", label: "Entrar como dono · Links", role: "dono", path: "/painel/links-rastreados" }],
  },
  {
    titulo: "Criar restaurante no admin",
    texto: "No admin, use o wizard de novo restaurante: dados e slug, dono, paleta do segmento, plano e cardápio de exemplo. Ao concluir, o cardápio e a landing já respondem pelo slug.",
    mostrar: ["Validação de slug único", "Paletas por segmento", "Restaurante novo nos dashboards"],
    acoes: [
      { kind: "login", label: "Entrar como admin · Novo restaurante", role: "admin", path: "/admin/restaurantes/novo" },
      { kind: "login", label: "Admin · Dashboard", role: "admin", path: "/admin" },
    ],
  },
  {
    titulo: "Relatórios e atribuição",
    texto: "Feche mostrando o funil completo (landing → cardápio → sacola → checkout → Pix → pago), receita por origem e campanha e a comparação entre restaurantes.",
    mostrar: ["Funil com % e queda", "Com landing × direto", "Heatmap dia × hora"],
    acoes: [
      { kind: "login", label: "Painel · Relatórios", role: "dono", path: "/painel/relatorios" },
      { kind: "login", label: "Admin · Tracking", role: "admin", path: "/admin/tracking" },
    ],
  },
];

/* ------------------------------------------------------------------------ */

function UrlRow({ url, href, origin }: { url: string; href: string; origin: string }) {
  const abs = href.startsWith("http") ? href : `${origin}${href}`;
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-lg bg-muted px-2.5 py-1.5 font-mono text-[11px] text-muted-foreground" title={url}>
        {url.replace(/^https?:\/\/[^/]+/, "")}
      </code>
      <CopyButton value={abs} label="Copiar link" size="icon-sm" variant="ghost" />
    </div>
  );
}

export function DemoScreen() {
  const router = useRouter();
  const origin = useOrigin();
  const login = useAuth((s) => s.login);
  const [debug, setDebug] = useState(false);
  const [done, setDone] = useState<Set<number>>(() => new Set());
  const [resetting, setResetting] = useState(false);

  const { data, loading } = useQuery(async () => {
    // links rastreados exigem login (admin vê todos); sem sessão a seção pede para entrar
    const [restaurants, links] = await Promise.all([listRestaurants(), listLinks().catch(() => null)]);
    return { restaurants, links: links ?? [], linksBloqueados: !links };
  }, []);

  const brasa = data?.restaurants.find((r) => r.id === "rst_1");
  const outros = useMemo(() => {
    if (!data) return [];
    return data.restaurants
      .filter((r) => r.id !== "rst_1")
      .map((r) => ({ restaurant: r, links: data.links.filter((l) => l.restaurantId === r.id) }));
  }, [data]);

  const entrar = async (role: "dono" | "admin" | "cliente", path: string) => {
    if (role === "cliente") {
      login({ role: "cliente", nome: "Cliente demo" });
      router.push(path);
      return;
    }
    try {
      await signInDemoAs(role, "rst_1");
      router.push(path);
    } catch (e) {
      toast.error("Não foi possível entrar na conta de demonstração", { description: e instanceof Error ? e.message : undefined });
    }
  };

  const toggleStep = (i: number, v: boolean) =>
    setDone((prev) => {
      const n = new Set(prev);
      if (v) n.add(i);
      else n.delete(i);
      return n;
    });

  const restaurar = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      toast.success("Dados de exemplo restaurados", { description: "Recarregando…" });
    } catch {
      toast.error("Não foi possível restaurar os dados");
      setResetting(false);
    }
  };

  return (
    <div className="relative">
      <div aria-hidden className="mk-grid-bg pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />

      {/* ========================================================== TOPO */}
      <section className="mx-auto max-w-7xl px-4 pt-12 pb-10 sm:px-6 sm:pt-16 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="mk-rise inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-800">
              <Megaphone className="size-3.5" aria-hidden /> Modo reunião de venda
            </p>
            <h1 className="mk-rise-2 mt-4 text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">Roteiro de demonstração</h1>
            <p className="mk-rise-3 mt-4 text-lg leading-relaxed text-muted-foreground">
              Simule cliques reais de anúncio (com UTMs e link rastreado), faça um pedido com Pix e mostre a venda chegando atribuída no painel e no admin.
            </p>
          </div>

          <div className="mk-rise-4 flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:min-w-[340px]">
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Login rápido</p>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={() => void entrar("dono", "/painel")}>
                <ChefHat className="size-5 text-brand" />
                <span className="text-xs">Dono · Brasa</span>
              </Button>
              <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={() => void entrar("admin", "/admin")}>
                <ShieldCheck className="size-5 text-brand" />
                <span className="text-xs">Super admin</span>
              </Button>
              <Button variant="outline" className="h-auto flex-col gap-1 py-3" onClick={() => void entrar("cliente", "/brasa-burger")}>
                <ShoppingBag className="size-5 text-brand" />
                <span className="text-xs">Cliente</span>
              </Button>
            </div>
            <div className="flex items-center justify-between gap-3 border-t pt-3">
              <label htmlFor="debug-toggle" className="flex cursor-pointer items-center gap-2 text-sm">
                <Bug className="size-4 text-muted-foreground" aria-hidden />
                Abrir landings com <code className="rounded bg-muted px-1 text-xs">?debug=1</code>
              </label>
              <Switch id="debug-toggle" checked={debug} onCheckedChange={(v) => setDebug(v)} />
            </div>
            <AlertDialog>
              <AlertDialogTrigger render={<Button variant="ghost" className="justify-start gap-2 text-muted-foreground" disabled={resetting} />}>
                <RotateCcw className="size-4" /> Restaurar dados de exemplo
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Restaurar dados de exemplo?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Pedidos, links, restaurantes criados e alterações de aparência feitos nesta demonstração serão apagados e o seed original volta. A página será recarregada.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={restaurar} disabled={resetting}>
                    {resetting ? "Restaurando…" : "Restaurar"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <nav aria-label="Seções" className="mt-10 flex flex-wrap gap-2">
          {[
            ["#anuncios", "Cliques de anúncio"],
            ["#roteiro", "Passo a passo"],
            ["#outros", "Outros restaurantes"],
          ].map(([h, l]) => (
            <a key={h} href={h} className="rounded-full border bg-card px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:border-orange-300 hover:text-foreground">
              {l}
            </a>
          ))}
        </nav>
      </section>

      {/* ===================================================== ANÚNCIOS BRASA */}
      <section id="anuncios" className="mx-auto max-w-7xl scroll-mt-20 px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 rounded-3xl border bg-card p-5 shadow-sm sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {brasa ? <RestaurantLogo src={brasa.logoUrl} nome={brasa.nome} size={48} className="ring-1 ring-border" /> : <Skeleton className="size-12 rounded-full" />}
              <div>
                <h2 className="text-xl font-bold tracking-tight">Brasa Burger · simular cliques de anúncio</h2>
                <p className="text-sm text-muted-foreground">Cada botão abre em nova aba com as UTMs e o lid do link rastreado do seed.</p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" render={<a href={withDebug("/lp/brasa-burger", debug)} target="_blank" rel="noopener noreferrer" />}>
                Landing <ArrowUpRight className="size-3.5" />
              </Button>
              <Button variant="outline" size="sm" render={<a href="/brasa-burger" target="_blank" rel="noopener noreferrer" />}>
                Cardápio <ArrowUpRight className="size-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {BRASA_LINKS.map((l) => {
              const href = withDebug(l.url, debug);
              return (
                <div key={l.id} className="group flex flex-col gap-3 rounded-2xl border bg-background p-4 transition-all hover:border-orange-300 hover:shadow-md">
                  <div className="flex items-start gap-3">
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl shadow-sm", l.chip)}>
                      <l.icon className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{l.canal}</p>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">→ {DESTINO_LABEL[l.destino]}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">{l.id}</span>
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{l.acao}</p>
                    </div>
                  </div>
                  <UrlRow url={href} href={href} origin={origin} />
                  <Button className="h-10 w-full gap-2" render={<a href={href} target="_blank" rel="noopener noreferrer" />}>
                    <MousePointerClick className="size-4" /> {l.acao}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================ ROTEIRO */}
      <section id="roteiro" className="scroll-mt-20 border-y bg-card/50 py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold tracking-wide text-brand uppercase">Passo a passo</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Roteiro da reunião</h2>
              <p className="mt-2 max-w-xl text-muted-foreground">Os critérios de aceite do produto, na ordem que mais impressiona. Marque cada etapa conforme apresenta.</p>
            </div>
            <div className="w-full sm:w-56">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Progresso</span>
                <span className="font-semibold">
                  {done.size}/{STEPS.length}
                </span>
              </div>
              <Progress value={(done.size / STEPS.length) * 100} className="mt-2" />
            </div>
          </div>

          <ol className="mt-10 space-y-4">
            {STEPS.map((s, i) => {
              const checked = done.has(i);
              return (
                <li key={s.titulo} className={cn("rounded-2xl border bg-card p-5 shadow-sm transition-all sm:p-6", checked && "border-emerald-300/70 bg-emerald-50/40")}>
                  <div className="flex gap-4">
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold transition-colors",
                        checked ? "bg-emerald-500 text-white" : "bg-brand-soft text-brand",
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className={cn("text-lg font-bold", checked && "text-muted-foreground line-through decoration-emerald-500/60")}>{s.titulo}</h3>
                        <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                          <Checkbox checked={checked} onCheckedChange={(v) => toggleStep(i, v === true)} aria-label={`Marcar "${s.titulo}" como feito`} />
                          <span className="hidden sm:inline">Feito</span>
                        </label>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-muted-foreground">{s.texto}</p>
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {s.mostrar.map((m) => (
                          <li key={m} className="rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground">
                            {m}
                          </li>
                        ))}
                      </ul>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {s.acoes.map((a) =>
                          a.kind === "login" ? (
                            <Button key={a.label} size="sm" className="h-9 gap-1.5 px-3" onClick={() => void entrar(a.role, a.path)}>
                              {a.role === "admin" ? <ShieldCheck className="size-4" /> : <ChefHat className="size-4" />}
                              {a.label}
                            </Button>
                          ) : (
                            <Button
                              key={a.label}
                              size="sm"
                              variant="outline"
                              className="h-9 gap-1.5 px-3"
                              render={a.newTab ? <a href={withDebug(a.href, debug)} target="_blank" rel="noopener noreferrer" /> : <Link href={a.href} />}
                            >
                              {a.label} <ArrowUpRight className="size-3.5" />
                            </Button>
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* ================================================= OUTROS RESTAURANTES */}
      <section id="outros" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-wide text-brand uppercase">Mais exemplos</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight">Links rastreados dos outros restaurantes</h2>
          <p className="mt-2 text-muted-foreground">Gerados a partir dos links cadastrados em cada painel. Restaurantes criados no admin também aparecem aqui.</p>
          {data?.linksBloqueados && (
            <p className="mt-3 rounded-xl border border-dashed bg-card/60 px-4 py-3 text-sm text-muted-foreground">
              Para listar os links de todos os restaurantes,{" "}
              <button type="button" onClick={() => void entrar("admin", "/demo#outros")} className="font-medium text-brand underline-offset-4 hover:underline">
                entre como super admin
              </button>{" "}
              e volte para esta página.
            </p>
          )}
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-2">
          {loading
            ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-80 rounded-3xl" />)
            : outros.map(({ restaurant: r, links }) => (
                <div key={r.id} className="flex flex-col overflow-hidden rounded-3xl border bg-card shadow-sm">
                  <div className="flex items-center gap-3 border-b p-5" style={{ background: `linear-gradient(135deg, ${r.tema.primary}14, transparent 70%)` }}>
                    <RestaurantLogo src={r.logoUrl} nome={r.nome} size={44} className="ring-1 ring-border" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{r.nome}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        /{r.slug} · {links.length} {links.length === 1 ? "link" : "links"}
                      </p>
                    </div>
                    <span className="size-5 shrink-0 rounded-full ring-2 ring-white" style={{ background: r.tema.primary }} aria-hidden />
                  </div>
                  <div className="flex gap-2 px-5 pt-4">
                    <Button variant="outline" size="sm" className="flex-1" render={<a href={withDebug(`/lp/${r.slug}`, debug)} target="_blank" rel="noopener noreferrer" />}>
                      Landing <ArrowUpRight className="size-3.5" />
                    </Button>
                    <Button variant="outline" size="sm" className="flex-1" render={<a href={`/${r.slug}`} target="_blank" rel="noopener noreferrer" />}>
                      Cardápio <ArrowUpRight className="size-3.5" />
                    </Button>
                  </div>
                  {links.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center text-sm text-muted-foreground">
                      <Link2 className="size-6" aria-hidden />
                      Nenhum link rastreado ainda. Crie um em Links rastreados no painel.
                    </div>
                  ) : (
                    <ul className="flex flex-col divide-y p-2">
                      {links.map((l) => {
                        const href = withDebug(l.urlFinal, debug);
                        return (
                          <li key={l.id} className="flex flex-col gap-2 rounded-xl p-3 sm:flex-row sm:items-center">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="truncate text-sm font-semibold">{l.nome}</p>
                                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">→ {DESTINO_LABEL[l.destino]}</span>
                              </div>
                              <p className="truncate text-xs text-muted-foreground">
                                {sourceLabel(l.utm_source)} · {l.utm_medium} · {l.utm_campaign}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-1">
                              <CopyButton value={href} label="Copiar link" size="icon-sm" variant="ghost" />
                              <Button size="sm" className="gap-1" render={<a href={href} target="_blank" rel="noopener noreferrer" />}>
                                <MousePointerClick className="size-3.5" /> Simular clique
                              </Button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
        </div>
      </section>
    </div>
  );
}
