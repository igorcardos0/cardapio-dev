"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Clock, Link2, Monitor, MousePointerClick, ShoppingBag, Smartphone, Tablet, Target, TrendingUp } from "lucide-react";
import { getPlatformTracking } from "@/lib/services/analytics";
import { listOrders } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { dataHora, moeda, moedaCompacta, numero, percentual } from "@/lib/format";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import type { Dispositivo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarMeter, CopyButton, EmptyState, KpiCard, PageHeader, Panel, PeriodSelect, Sparkline, type PeriodPreset } from "@/components/shared/kit";
import { axisProps, chartTooltip, CHART_COLORS, ColorDot, eixoMoeda, RestaurantSelect, TableSkeleton, TODOS, usePeriod, useRestaurantMap } from "@/components/admin/common";
import { OrderSheet } from "@/components/admin/order-sheet";

const DEVICE: Record<Dispositivo, { label: string; icon: typeof Smartphone }> = {
  mobile: { label: "Mobile", icon: Smartphone },
  desktop: { label: "Desktop", icon: Monitor },
  tablet: { label: "Tablet", icon: Tablet },
};

export default function AdminTrackingPage() {
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const [restaurantId, setRestaurantId] = useState(TODOS);
  const [compare, setCompare] = useState<"conversaoGeral" | "conversaoLanding" | "gmv">("conversaoGeral");
  const [orderId, setOrderId] = useState<string | null>(null);
  const period = usePeriod(preset);
  const rid = restaurantId === TODOS ? undefined : restaurantId;
  const { data, loading } = useQuery(() => getPlatformTracking({ ...period, restaurantId: rid }), [period, rid]);
  const { data: recentes, loading: loadingRecentes } = useQuery(
    async () => (await listOrders({ ...period, restaurantId: rid, status: ["novo", "em_preparo", "pronto", "em_entrega", "concluido"] })).filter((o) => o.origem.utm_campaign).slice(0, 10),
    [period, rid],
  );
  const rmap = useRestaurantMap();

  const s = data?.resumo;
  const viaLanding = data?.landingVsDireto[0];
  const maxOrigem = Math.max(1, ...(data?.porOrigem ?? []).map((o) => o.receita));
  const devTotal = data ? data.dispositivos.mobile + data.dispositivos.desktop + data.dispositivos.tablet : 0;
  const compareData = useMemo(() => (data?.porRestaurante ?? []).map((r) => ({ ...r, valor: r[compare] })).sort((a, b) => b.valor - a.valor), [data, compare]);

  return (
    <>
      <PageHeader
        title="Tracking e atribuição"
        description="De onde vêm os pedidos: anúncio → landing → cardápio → pagamento, em toda a plataforma."
        actions={
          <>
            <RestaurantSelect value={restaurantId} onChange={setRestaurantId} />
            <PeriodSelect value={preset} onChange={setPreset} />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <KpiCard label="Pedidos no período" icon={ShoppingBag} loading={loading} value={s ? numero(s.pedidos) : "—"} />
        <KpiCard label="GMV" icon={TrendingUp} loading={loading} value={s ? moedaCompacta(s.faturamento) : "—"} />
        <KpiCard label="Pedidos via landing" icon={MousePointerClick} loading={loading} value={viaLanding && s ? percentual(s.pedidos ? viaLanding.pedidos / s.pedidos : 0) : "—"} hint={viaLanding && `${numero(viaLanding.pedidos)} pedidos · ${moeda(viaLanding.receita)}`} />
        <KpiCard label="Tempo até a compra" icon={Clock} loading={loading} value={data ? `${data.tempoMedioCompra} min` : "—"} hint="1ª visita → pagamento" />
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 xl:grid-cols-5">
        <Panel title="Funil consolidado" description="Landing → venda, com conversão e queda em cada etapa" className="xl:col-span-3">
          {loading || !data ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <ol className="space-y-2.5">
              {data.funil.map((f, i) => (
                <li key={f.etapa} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 sm:grid-cols-[180px_1fr_120px]">
                  <span className="text-sm">{f.label}</span>
                  <span className="text-right text-sm font-semibold tabular sm:order-last">
                    {numero(f.valor)}
                    {i > 0 && (
                      <span className={cn("ml-1.5 text-xs font-normal", f.queda > 0.5 ? "text-rose-600" : f.queda < 0 ? "text-emerald-600" : "text-muted-foreground")} title={f.queda < 0 ? "Inclui visitas diretas no cardápio" : "Queda em relação à etapa anterior"}>
                        {f.queda < 0 ? `+${percentual(-f.queda)}` : `−${percentual(f.queda)}`}
                      </span>
                    )}
                  </span>
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
                    <div className="h-6 flex-1 overflow-hidden rounded-md bg-muted">
                      <div className="flex h-full items-center rounded-md bg-brand/85 px-2 text-[11px] font-medium text-white transition-all" style={{ width: `${Math.max(3, f.pctTopo * 100)}%` }}>
                        {f.pctTopo >= 0.12 && percentual(f.pctTopo)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title="Por origem" description="Receita e pedidos" className="xl:col-span-2">
          {loading || !data ? (
            <Skeleton className="h-80 w-full" />
          ) : !data.porOrigem.length ? (
            <p className="text-sm text-muted-foreground">Sem pedidos no período.</p>
          ) : (
            <ul className="space-y-3">
              {data.porOrigem.map((o, i) => (
                <li key={o.origem}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium">{o.label}</span>
                    <span className="tabular">{moeda(o.receita)}</span>
                  </div>
                  <BarMeter value={o.receita} max={maxOrigem} color={CHART_COLORS[i % CHART_COLORS.length]} className="mt-1 h-1.5" />
                  <span className="text-[11px] text-muted-foreground">
                    {numero(o.pedidos)} pedidos · ticket {moeda(o.ticket)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Por campanha (UTM)" className="mt-4 lg:mt-6" bodyClassName="p-0">
        {loading || !data ? (
          <TableSkeleton rows={5} />
        ) : !data.porCampanha.length ? (
          <EmptyState icon={Target} title="Nenhuma campanha no período" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 sm:pl-5">Campanha</TableHead>
                <TableHead>Source / medium</TableHead>
                <TableHead>Link</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
                <TableHead className="text-right">GMV</TableHead>
                <TableHead className="text-right">Ticket</TableHead>
                <TableHead className="pr-4 text-right sm:pr-5">Via landing</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.porCampanha.slice(0, 15).map((c) => (
                <TableRow key={c.campanha}>
                  <TableCell className="pl-4 font-mono text-xs font-medium sm:pl-5">{c.campanha}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {c.source ?? c.origemLabel} / {c.medium ?? "—"}
                  </TableCell>
                  <TableCell className="max-w-40 truncate text-muted-foreground">{c.linkNome ?? "—"}</TableCell>
                  <TableCell className="text-right tabular">{numero(c.pedidos)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{moeda(c.receita)}</TableCell>
                  <TableCell className="text-right tabular">{moeda(c.ticket)}</TableCell>
                  <TableCell className="pr-4 text-right tabular sm:pr-5">{percentual(c.viaLanding)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Panel title="Landings e conversão por restaurante" className="mt-4 lg:mt-6" bodyClassName="p-0">
        {loading || !data ? (
          <TableSkeleton rows={6} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 sm:pl-5">Restaurante</TableHead>
                <TableHead className="text-right">Visitas landing</TableHead>
                <TableHead className="text-right">CTR do botão</TableHead>
                <TableHead className="text-right">Conversão landing</TableHead>
                <TableHead className="text-right">Visitas cardápio</TableHead>
                <TableHead className="text-right">Conversão geral</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
                <TableHead className="pr-4 text-right sm:pr-5">GMV</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.porRestaurante.map((r) => (
                <TableRow key={r.restaurantId}>
                  <TableCell className="pl-4 sm:pl-5">
                    <span className="flex items-center gap-2 font-medium">
                      <ColorDot color={r.cor} /> {r.nome}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular">{numero(r.landingVisitas)}</TableCell>
                  <TableCell className="text-right tabular">{percentual(r.ctrLanding)}</TableCell>
                  <TableCell className="text-right tabular">{percentual(r.conversaoLanding)}</TableCell>
                  <TableCell className="text-right tabular">{numero(r.visitasCardapio)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{percentual(r.conversaoGeral)}</TableCell>
                  <TableCell className="text-right tabular">{numero(r.pedidos)}</TableCell>
                  <TableCell className="pr-4 text-right font-medium tabular sm:pr-5">{moeda(r.gmv)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <div className="mt-4 grid gap-4 lg:mt-6 xl:grid-cols-2">
        <Panel
          title="Comparação entre restaurantes"
          actions={
            <div className="flex rounded-lg bg-muted p-0.5 text-xs" role="group" aria-label="Métrica de comparação">
              {(
                [
                  ["conversaoGeral", "Conv. geral"],
                  ["conversaoLanding", "Conv. landing"],
                  ["gmv", "GMV"],
                ] as const
              ).map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={compare === k}
                  onClick={() => setCompare(k)}
                  className={cn("rounded-md px-2 py-1 font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", compare === k ? "bg-background shadow-sm" : "text-muted-foreground")}
                >
                  {l}
                </button>
              ))}
            </div>
          }
        >
          {loading || !data ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="h-64" role="img" aria-label="Gráfico comparando restaurantes">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={compareData} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" {...axisProps} tickFormatter={(v: number) => (compare === "gmv" ? eixoMoeda(v) : percentual(v))} />
                  <YAxis type="category" dataKey="nome" {...axisProps} width={110} />
                  <Tooltip {...chartTooltip} formatter={(v) => [compare === "gmv" ? moeda(Number(v)) : percentual(Number(v)), compare === "gmv" ? "GMV" : "Conversão"]} />
                  <Bar dataKey="valor" radius={[0, 6, 6, 0]} maxBarSize={22}>
                    {compareData.map((r) => (
                      <Cell key={r.restaurantId} fill={r.cor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="First touch × last touch" description="Pedidos atribuídos ao primeiro e ao último contato">
          {loading || !data ? (
            <Skeleton className="h-64 w-full" />
          ) : !data.firstVsLast.length ? (
            <p className="text-sm text-muted-foreground">Sem atribuições no período.</p>
          ) : (
            <div className="h-64" role="img" aria-label="Gráfico first touch versus last touch por origem">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.firstVsLast} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="label" {...axisProps} interval={0} fontSize={10} />
                  <YAxis {...axisProps} allowDecimals={false} />
                  <Tooltip {...chartTooltip} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="firstTouch" name="First touch" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="lastTouch" name="Last touch" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 xl:grid-cols-3">
        <Panel title="Dispositivos" description="Pedidos atribuídos">
          {loading || !data ? (
            <Skeleton className="h-40 w-full" />
          ) : (
            <ul className="space-y-4">
              {(Object.keys(DEVICE) as Dispositivo[]).map((d, i) => {
                const v = data.dispositivos[d];
                const Icon = DEVICE[d].icon;
                return (
                  <li key={d}>
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2">
                        <Icon className="size-4 text-muted-foreground" aria-hidden /> {DEVICE[d].label}
                      </span>
                      <span className="tabular">
                        <strong>{percentual(devTotal ? v / devTotal : 0)}</strong> <span className="text-muted-foreground">· {numero(v)}</span>
                      </span>
                    </div>
                    <BarMeter value={v} max={devTotal} color={CHART_COLORS[i]} className="mt-1.5" />
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel title="Últimos pedidos com campanha" description="Clique para ver a jornada completa" className="xl:col-span-2" bodyClassName="p-0">
          {loadingRecentes ? (
            <TableSkeleton rows={5} cols={4} />
          ) : !recentes?.length ? (
            <EmptyState icon={Target} title="Nenhum pedido com campanha" className="py-8" />
          ) : (
            <ul className="divide-y">
              {recentes.map((o) => {
                const r = rmap.get(o.restaurantId);
                return (
                  <li key={o.id}>
                    <button type="button" onClick={() => setOrderId(o.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none sm:px-5">
                      <ColorDot color={r?.tema.primary ?? "#a1a1aa"} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">
                          <span className="font-semibold tabular">#{o.numero}</span> <span className="text-muted-foreground">{r?.nome}</span>
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {ORIGEM_LABEL[o.origem.origem]} · {o.origem.utm_medium ?? "—"} · <span className="font-mono">{o.origem.utm_campaign}</span>
                          {o.origem.passouLanding && " · via landing"}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold tabular">{moeda(o.total)}</p>
                        <p className="text-[11px] text-muted-foreground tabular">{dataHora(o.criadoEm)}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title={
          <span className="flex items-center gap-2">
            <Link2 className="size-4 text-muted-foreground" aria-hidden /> Top links rastreados
          </span>
        }
        className="mt-4 lg:mt-6"
        bodyClassName="p-0"
      >
        {loading || !data ? (
          <TableSkeleton rows={6} />
        ) : !data.topLinks.length ? (
          <EmptyState icon={Link2} title="Nenhum link rastreado" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4 sm:pl-5">Link</TableHead>
                <TableHead>Restaurante</TableHead>
                <TableHead className="text-right">Cliques</TableHead>
                <TableHead className="text-right">Pedidos</TableHead>
                <TableHead className="text-right">Receita</TableHead>
                <TableHead className="text-right">Conversão</TableHead>
                <TableHead>Tendência (14 d)</TableHead>
                <TableHead className="pr-4 sm:pr-5">
                  <span className="sr-only">Copiar</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.topLinks.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="pl-4 sm:pl-5">
                    <span className="block max-w-56 truncate font-medium">{l.nome}</span>
                    <span className="block font-mono text-xs text-muted-foreground">
                      {l.utm_source}/{l.utm_medium} · {l.utm_campaign}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{l.restaurantNome}</TableCell>
                  <TableCell className="text-right tabular">{numero(l.cliques)}</TableCell>
                  <TableCell className="text-right tabular">{numero(l.pedidos)}</TableCell>
                  <TableCell className="text-right font-medium tabular">{moeda(l.receita)}</TableCell>
                  <TableCell className="text-right tabular">{percentual(l.conversao)}</TableCell>
                  <TableCell>
                    <Sparkline data={l.tendencia} />
                  </TableCell>
                  <TableCell className="pr-4 sm:pr-5">
                    <CopyButton value={l.urlFinal} size="icon-sm" variant="ghost" label="Copiar URL do link" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <OrderSheet orderId={orderId} onOpenChange={(o) => !o && setOrderId(null)} />
    </>
  );
}
