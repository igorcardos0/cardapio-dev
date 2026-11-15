import Image from "next/image";
import { Bell, ChefHat, Clock, LayoutDashboard, Link2, Plus, QrCode, Receipt, ShoppingBag, Star, TrendingUp, UtensilsCrossed } from "lucide-react";
import { IMG, img } from "@/lib/mock/catalog";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------------ */
/* Notebook: painel de pedidos (PDV)                                         */
/* ------------------------------------------------------------------------ */

interface MockOrder {
  n: number;
  cliente: string;
  itens: string;
  total: string;
  origem: string;
  pago?: boolean;
}

const COLS: { titulo: string; dot: string; pedidos: MockOrder[] }[] = [
  {
    titulo: "Novos",
    dot: "bg-orange-500",
    pedidos: [
      { n: 1048, cliente: "Mariana S.", itens: "Combo Casal · Milkshake", total: "R$ 102,80", origem: "Instagram", pago: true },
      { n: 1047, cliente: "João P.", itens: "Brasa Bacon · Batata", total: "R$ 53,80", origem: "Google", pago: true },
    ],
  },
  {
    titulo: "Em preparo",
    dot: "bg-amber-400",
    pedidos: [
      { n: 1045, cliente: "Lucas R.", itens: "2× Smash Duplo", total: "R$ 65,80", origem: "WhatsApp" },
      { n: 1044, cliente: "Ana C.", itens: "X-Costela · Coca", total: "R$ 45,80", origem: "QR mesa" },
    ],
  },
  {
    titulo: "Em entrega",
    dot: "bg-sky-500",
    pedidos: [{ n: 1041, cliente: "Pedro M.", itens: "Triplo Smash", total: "R$ 48,90", origem: "TikTok", pago: true }],
  },
];

function OrderCard({ o, fresh }: { o: MockOrder; fresh?: boolean }) {
  return (
    <div className={cn("rounded-md border border-zinc-200 bg-white p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]", fresh && "mk-new-order ring-1 ring-orange-400/60")}>
      <div className="flex items-center justify-between">
        <span className="text-[7px] font-bold text-zinc-900">#{o.n}</span>
        <span className="text-[6px] font-semibold text-zinc-900">{o.total}</span>
      </div>
      <p className="mt-0.5 truncate text-[6px] text-zinc-500">
        {o.cliente} · {o.itens}
      </p>
      <div className="mt-1 flex items-center gap-1">
        <span className="rounded bg-orange-50 px-1 text-[5.5px] font-medium text-orange-700">{o.origem}</span>
        {o.pago && <span className="rounded bg-emerald-50 px-1 text-[5.5px] font-medium text-emerald-700">Pix pago</span>}
      </div>
    </div>
  );
}

function LaptopScreen() {
  const side = [LayoutDashboard, Receipt, UtensilsCrossed, Link2, TrendingUp, QrCode];
  return (
    <div className="flex h-full w-full overflow-hidden bg-zinc-50 text-left">
      {/* sidebar */}
      <div className="flex w-[13%] flex-col items-center gap-2.5 bg-[#111113] py-2.5">
        <div className="grid size-5 place-items-center rounded-md bg-orange-600">
          <ChefHat className="size-3 text-white" aria-hidden />
        </div>
        {side.map((Icon, i) => (
          <div key={i} className={cn("grid size-5 place-items-center rounded-md", i === 1 ? "bg-white/10 text-white" : "text-zinc-500")}>
            <Icon className="size-2.5" aria-hidden />
          </div>
        ))}
      </div>
      {/* conteúdo */}
      <div className="flex min-w-0 flex-1 flex-col p-2.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[9px] font-bold text-zinc-900">Pedidos</p>
            <p className="text-[6px] text-zinc-500">Brasa Burger · Recebendo pedidos</p>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[6px] font-medium text-emerald-700">
              <span className="relative flex size-1.5">
                <span className="mk-ping absolute inline-flex size-full rounded-full bg-emerald-500" />
                <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
              </span>
              Online
            </span>
            <Bell className="size-2.5 text-zinc-400" aria-hidden />
          </div>
        </div>
        {/* KPIs */}
        <div className="mt-2 grid grid-cols-4 gap-1.5">
          {[
            ["Pedidos hoje", "48"],
            ["Faturamento", "R$ 3.214"],
            ["Ticket médio", "R$ 66,90"],
            ["Via anúncios", "62%"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-md border border-zinc-200 bg-white p-1.5">
              <p className="text-[5.5px] text-zinc-500">{k}</p>
              <p className="text-[8.5px] font-bold text-zinc-900">{v}</p>
            </div>
          ))}
        </div>
        {/* kanban */}
        <div className="mt-2 grid min-h-0 flex-1 grid-cols-3 gap-1.5">
          {COLS.map((c, ci) => (
            <div key={c.titulo} className="flex min-h-0 flex-col gap-1 rounded-md bg-zinc-100/80 p-1">
              <div className="flex items-center gap-1 px-0.5">
                <span className={cn("size-1.5 rounded-full", c.dot)} />
                <span className="text-[6.5px] font-semibold text-zinc-700">{c.titulo}</span>
                <span className="ml-auto text-[6px] text-zinc-400">{c.pedidos.length}</span>
              </div>
              {c.pedidos.map((o, i) => (
                <OrderCard key={o.n} o={o} fresh={ci === 0 && i === 0} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function LaptopFrame({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <div className="rounded-[14px] border border-zinc-300/80 bg-zinc-900 p-[1.6%] shadow-[0_30px_80px_-20px_rgba(234,88,12,0.35),0_18px_40px_-18px_rgba(0,0,0,0.35)]">
        <div className="relative aspect-[16/10] overflow-hidden rounded-[6px] bg-white">
          <LaptopScreen />
        </div>
      </div>
      {/* base */}
      <div className="relative mx-auto h-[10px] w-[112%] -translate-x-[5.4%] rounded-b-[14px] bg-gradient-to-b from-zinc-300 to-zinc-400 shadow-[0_10px_20px_-8px_rgba(0,0,0,0.35)]">
        <div className="absolute top-0 left-1/2 h-[4px] w-[16%] -translate-x-1/2 rounded-b-md bg-zinc-400/80" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Celular: cardápio do Brasa Burger                                         */
/* ------------------------------------------------------------------------ */

const PRODUTOS = [
  { nome: "Smash Duplo", desc: "2 blends 90g, cheddar inglês", preco: "R$ 32,90", img: IMG.burger2 },
  { nome: "Brasa Bacon", desc: "Blend 160g, bacon crocante", preco: "R$ 36,90", de: "R$ 43,90", img: IMG.burger3 },
  { nome: "Batata Cheddar & Bacon", desc: "Porção grande", preco: "R$ 28,90", img: IMG.fries3 },
];

function PhoneScreen() {
  return (
    <div className="flex h-full flex-col bg-[#FFF8F3] text-left">
      <div className="relative h-[27%] shrink-0">
        <Image src={img(IMG.burger4, 500)} alt="" fill sizes="220px" className="object-cover" preload />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute right-2.5 bottom-2 left-2.5 flex items-end gap-1.5">
          <div className="grid size-7 shrink-0 place-items-center rounded-full bg-[#EA580C] text-[9px] font-black text-white ring-2 ring-white">BB</div>
          <div className="min-w-0">
            <p className="text-[10px] leading-tight font-bold text-white">Brasa Burger</p>
            <p className="flex items-center gap-1 text-[6.5px] text-white/85">
              <Star className="size-2 fill-amber-400 text-amber-400" aria-hidden /> 4,8 · 30–40 min ·
              <span className="font-semibold text-emerald-300">Aberto agora</span>
            </p>
          </div>
        </div>
      </div>
      <div className="flex gap-1 overflow-hidden px-2.5 pt-2">
        {["Combos", "Burgers", "Porções", "Bebidas"].map((c, i) => (
          <span key={c} className={cn("shrink-0 rounded-full px-2 py-0.5 text-[6.5px] font-semibold", i === 1 ? "bg-[#EA580C] text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200")}>
            {c}
          </span>
        ))}
      </div>
      <div className="mx-2.5 mt-2 overflow-hidden rounded-xl bg-[#EA580C] p-2 text-white">
        <p className="text-[6px] font-semibold tracking-wide uppercase opacity-80">Destaque</p>
        <p className="text-[9px] font-bold">Combo Casal por R$ 79,90</p>
        <p className="text-[6px] opacity-85">2 Smash Duplo + batata + 2 latas</p>
      </div>
      <div className="mt-1.5 flex flex-col gap-1.5 px-2.5">
        {PRODUTOS.map((p) => (
          <div key={p.nome} className="flex items-center gap-1.5 rounded-xl bg-white p-1.5 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[7.5px] font-bold text-zinc-900">{p.nome}</p>
              <p className="truncate text-[6px] text-zinc-500">{p.desc}</p>
              <p className="mt-0.5 text-[7px] font-bold text-zinc-900">
                {p.preco} {p.de && <span className="ml-0.5 font-normal text-zinc-400 line-through">{p.de}</span>}
              </p>
            </div>
            <div className="relative size-9 shrink-0 overflow-hidden rounded-lg">
              <Image src={img(p.img, 160)} alt="" fill sizes="40px" className="object-cover" />
              <span className="absolute right-0.5 bottom-0.5 grid size-3 place-items-center rounded-full bg-[#EA580C] text-white">
                <Plus className="size-2" aria-hidden />
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-auto p-2.5">
        <div className="flex items-center justify-between rounded-xl bg-[#EA580C] px-2.5 py-1.5 text-white shadow-lg shadow-orange-600/30">
          <span className="flex items-center gap-1 text-[7px] font-semibold">
            <ShoppingBag className="size-2.5" aria-hidden /> 2 itens · Ver sacola
          </span>
          <span className="text-[7px] font-bold">R$ 69,80</span>
        </div>
      </div>
    </div>
  );
}

export function PhoneFrame({ className }: { className?: string }) {
  return (
    <div className={cn("relative aspect-[9/19] rounded-[28px] bg-zinc-900 p-[5px] shadow-[0_30px_60px_-15px_rgba(0,0,0,0.45)] ring-1 ring-zinc-700", className)}>
      <div className="relative h-full w-full overflow-hidden rounded-[23px] bg-white">
        <div className="absolute top-1.5 left-1/2 z-10 h-[14px] w-[34%] -translate-x-1/2 rounded-full bg-zinc-900" />
        <PhoneScreen />
      </div>
    </div>
  );
}

/** Composição do hero: notebook ao fundo + celular sobreposto + chips flutuantes */
export function HeroDevices() {
  return (
    <div className="relative mx-auto w-full max-w-[680px] pb-6">
      <div aria-hidden className="absolute -inset-x-10 -top-10 bottom-0 -z-10 rounded-full bg-[radial-gradient(closest-side,rgba(251,146,60,0.28),transparent)] blur-2xl" />
      <LaptopFrame className="mk-float-slow w-[88%]" />
      <PhoneFrame className="mk-float absolute right-0 -bottom-2 w-[30%] min-w-[118px]" />

      {/* chips */}
      <div className="mk-rise-4 absolute top-[8%] -left-2 hidden items-center gap-2 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur sm:flex">
        <span className="grid size-7 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
          <Receipt className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-[11px] font-semibold text-zinc-900">Pix aprovado</p>
          <p className="text-[10px] text-zinc-500">Pedido #1048 · R$ 102,80</p>
        </div>
      </div>
      <div className="mk-rise-4 absolute bottom-[18%] -left-3 hidden items-center gap-2 rounded-xl border border-zinc-200 bg-white/95 px-3 py-2 shadow-lg backdrop-blur sm:flex">
        <span className="grid size-7 place-items-center rounded-lg bg-orange-50 text-orange-600">
          <Clock className="size-4" aria-hidden />
        </span>
        <div>
          <p className="text-[11px] font-semibold text-zinc-900">Instagram · Stories</p>
          <p className="text-[10px] text-zinc-500">anúncio → landing → Pix em 4 min</p>
        </div>
      </div>
    </div>
  );
}
