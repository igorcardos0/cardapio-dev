"use client";

import { useState } from "react";
import Link from "next/link";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, BadgeDollarSign, Percent, Plus, Receipt, ShoppingBag, Store, TrendingUp, Wallet, Zap } from "lucide-react";
import { getPlatformDashboard } from "@/lib/services/analytics";
import { useQuery } from "@/lib/services/use-query";
import { hora, moeda, moedaCompacta, numero, relativo } from "@/lib/format";
import { METODO_LABEL } from "@/lib/services/orders";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BarMeter, EmptyState, KpiCard, PageHeader, Panel, RestaurantLogo } from "@/components/shared/kit";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { axisProps, chartTooltip, ColorDot } from "@/components/admin/common";
import { OrderSheet } from "@/components/admin/order-sheet";

export default function AdminDashboardPage() {
  const { data, loading } = useQuery(() => getPlatformDashboard(), []);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [rankBy, setRankBy] = useState<"gmv" | "pedidos">("gmv");

  // ids já vistos no 1º carregamento → os que chegarem depois ganham destaque
  const [known, setKnown] = useState<Set<string> | null>(null);
  if (data && known === null) setKnown(new Set(data.aoVivo.map((o) => o.id)));

  const ranking = data ? [...data.ranking].sort((a, b) => (rankBy === "gmv" ? b.gmv - a.gmv : b.pedidos - a.pedidos)) : [];
  const rankMax = ranking.length ? Math.max(...ranking.map((r) => (rankBy === "gmv" ? r.gmv : r.pedidos)), 1) : 1;
  const delta = (a: number, b: number) => (b ? (a - b) / b : undefined);
  const cores = new Map((data?.restaurantesCores ?? []).map((r) => [r.id, r]));

  return (
    <>
      <PageHeader
        title="Visão geral da plataforma"
        description="Todos os restaurantes, pedidos e receita em um só lugar."
        actions={
          <Button nativeButton={false} render={<Link href="/admin/restaurantes/novo" />}>
            <Plus /> Novo cliente
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard
          label="Restaurantes ativos"
          icon={Store}
          loading={loading}
          value={data ? numero(data.restaurantes.ativos) : "—"}
          hint={data && `${data.restaurantes.trial} em trial · ${data.restaurantes.suspensos} suspenso${data.restaurantes.suspensos === 1 ? "" : "s"}`}
        />
        <KpiCard label="Pedidos hoje" icon={ShoppingBag} loading={loading} value={data ? numero(data.pedidosHoje) : "—"} hint={data && `${moeda(data.gmvHoje)} em vendas`} />
        <KpiCard
          label="Pedidos no mês"
          icon={Receipt}
          loading={loading}
          value={data ? numero(data.pedidosMes) : "—"}
          delta={data ? delta(data.pedidosMes, data.pedidosMesAnterior) : undefined}
          hint="vs mesmo período do mês anterior"
        />
        <KpiCard label="GMV do mês" icon={TrendingUp} loading={loading} value={data ? moedaCompacta(data.gmvMes) : "—"} delta={data ? delta(data.gmvMes, data.gmvMesAnterior) : undefined} hint="vs mesmo período do mês anterior" />
        <KpiCard label="MRR" icon={BadgeDollarSign} loading={loading} value={data ? moeda(data.mrr) : "—"} hint="assinaturas pagantes" />
        <KpiCard label="Receita de taxas (mês)" icon={Percent} loading={loading} value={data ? moeda(data.receitaTaxasMes) : "—"} hint="sobre pagamentos online" />
        <KpiCard label="Ticket médio global" icon={Wallet} loading={loading} value={data ? moeda(data.ticketMedio) : "—"} hint="pedidos do mês" />
        <KpiCard label="Receita da plataforma" icon={Zap} loading={loading} value={data ? moeda(data.mrr + data.receitaTaxasMes) : "—"} hint="MRR + taxas do mês" />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 xl:grid-cols-3">
        <Panel title="Pedidos por dia" description="Últimos 30 dias, empilhado por restaurante" className="xl:col-span-2">
          {loading || !data ? (
            <Skeleton className="h-72 w-full" />
          ) : (
            <>
              <div className="h-72" role="img" aria-label="Gráfico de barras empilhadas de pedidos por dia, por restaurante">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.porDia} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={16} />
                    <YAxis {...axisProps} allowDecimals={false} />
                    <Tooltip {...chartTooltip} />
                    {data.restaurantesCores.map((r, i) => (
                      <Bar key={r.id} dataKey={r.id} name={r.nome} stackId="pedidos" fill={r.cor} radius={i === data.restaurantesCores.length - 1 ? [4, 4, 0, 0] : 0} maxBarSize={22} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground" aria-label="Legenda">
                {data.restaurantesCores.map((r) => (
                  <li key={r.id} className="flex items-center gap-1.5">
                    <ColorDot color={r.cor} /> {r.nome}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel
          title="Ranking do mês"
          actions={
            <div className="flex rounded-lg bg-muted p-0.5 text-xs" role="group" aria-label="Ordenar ranking">
              {(["gmv", "pedidos"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={rankBy === k}
                  onClick={() => setRankBy(k)}
                  className={cn("rounded-md px-2 py-1 font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", rankBy === k ? "bg-background shadow-sm" : "text-muted-foreground")}
                >
                  {k === "gmv" ? "GMV" : "Pedidos"}
                </button>
              ))}
            </div>
          }
        >
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <ol className="space-y-3">
              {ranking.map((r, i) => (
                <li key={r.restaurantId}>
                  <Link href={`/admin/restaurantes/${r.restaurantId}`} className="group flex items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                    <span className="w-4 text-xs font-semibold text-muted-foreground tabular">{i + 1}</span>
                    <RestaurantLogo src={r.logoUrl} nome={r.nome} size={32} className="ring-1 ring-border" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium group-hover:underline">{r.nome}</span>
                        <span className="shrink-0 text-sm font-semibold tabular">{rankBy === "gmv" ? moedaCompacta(r.gmv) : numero(r.pedidos)}</span>
                      </div>
                      <BarMeter value={rankBy === "gmv" ? r.gmv : r.pedidos} max={rankMax} color={r.cor} className="mt-1 h-1.5" />
                      <span className="text-[11px] text-muted-foreground">{rankBy === "gmv" ? `${numero(r.pedidos)} pedidos` : moeda(r.gmv)}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel
        className="mt-4 lg:mt-6"
        title={
          <span className="flex items-center gap-2">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            Pedidos entrando ao vivo
          </span>
        }
        description="Atualiza sozinho a cada novo pedido em qualquer restaurante"
        actions={
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/admin/pedidos" />}>
            Ver todos <ArrowRight />
          </Button>
        }
        bodyClassName="p-0"
      >
        {loading || !data ? (
          <div className="space-y-2 p-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : data.aoVivo.length === 0 ? (
          <EmptyState icon={ShoppingBag} title="Nenhum pedido ainda" />
        ) : (
          <ul className="divide-y" aria-live="polite">
            {data.aoVivo.map((o) => {
              const r = cores.get(o.restaurantId);
              const novo = known !== null && !known.has(o.id);
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    onClick={() => setOrderId(o.id)}
                    className={cn(
                      "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none sm:px-5",
                      novo && "animate-in fade-in slide-in-from-top-2 bg-brand-soft duration-500",
                    )}
                  >
                    <ColorDot color={r?.cor ?? "#a1a1aa"} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 text-sm">
                        <span className="font-semibold tabular">#{o.numero}</span>
                        <span className="truncate text-muted-foreground">{r?.nome}</span>
                        {novo &&<span className="rounded-full bg-brand px-1.5 py-px text-[10px] font-semibold text-white uppercase">Novo</span>}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {o.cliente.nome} · {METODO_LABEL[o.metodoPagamento]} · {o.itens.length} {o.itens.length > 1 ? "itens" : "item"}
                      </p>
                    </div>
                    <OrderStatusBadge status={o.status} className="hidden sm:inline-flex" />
                    <div className="w-24 shrink-0 text-right">
                      <p className="text-sm font-semibold tabular">{moeda(o.total)}</p>
                      <p className="text-[11px] text-muted-foreground" title={relativo(o.criadoEm)}>
                        {hora(o.criadoEm)}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <OrderSheet orderId={orderId} onOpenChange={(o) => !o && setOrderId(null)} />
    </>
  );
}
