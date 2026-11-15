"use client";

import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, Monitor, Smartphone, Tablet } from "lucide-react";
import { BarMeter } from "@/components/shared/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AXIS_TICK, CHART_COLORS, CHART_TOOLTIP_STYLE } from "@/components/panel/pages2/common";
import type { Report } from "@/lib/services/analytics";
import { DIA_LABEL } from "@/lib/restaurant-status";
import { moeda, numero, percentual } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Dispositivo } from "@/lib/types";

const compact = (v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(Math.round(v)));

// ---------- série diária ----------
export function DailyChart({ serie }: { serie: Report["serie"] }) {
  return (
    <div className="h-72" role="img" aria-label="Gráfico de faturamento e pedidos por dia">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={serie} margin={{ top: 8, right: 0, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="rep-fat" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--brand)" stopOpacity={0.28} />
              <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis yAxisId="fat" tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={compact} width={52} />
          <YAxis yAxisId="ped" orientation="right" tick={AXIS_TICK} tickLine={false} axisLine={false} width={32} allowDecimals={false} />
          <Tooltip
            contentStyle={CHART_TOOLTIP_STYLE}
            cursor={{ stroke: "var(--border)" }}
            formatter={(v, name) => (name === "faturamento" ? [moeda(Number(v)), "Faturamento"] : [numero(Number(v)), "Pedidos"])}
          />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => (v === "faturamento" ? "Faturamento" : "Pedidos")} />
          <Bar yAxisId="ped" dataKey="pedidos" fill="var(--chart-2)" fillOpacity={0.35} radius={[4, 4, 0, 0]} maxBarSize={18} />
          <Area yAxisId="fat" type="monotone" dataKey="faturamento" stroke="var(--brand)" strokeWidth={2} fill="url(#rep-fat)" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- por forma de pagamento ----------
export function PaymentDonut({ rows }: { rows: Report["porPagamento"] }) {
  const total = rows.reduce((s, r) => s + r.valor, 0);
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted-foreground">Sem pedidos no período.</p>;
  return (
    <div className="grid items-center gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
      <div className="relative mx-auto size-44" role="img" aria-label="Gráfico de rosca do faturamento por forma de pagamento">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="valor" nameKey="label" innerRadius={52} outerRadius={80} paddingAngle={2} stroke="none">
              {rows.map((r, i) => (
                <Cell key={r.metodo} fill={CHART_COLORS[i % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={CHART_TOOLTIP_STYLE} formatter={(v) => moeda(Number(v))} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] text-muted-foreground">Total</span>
          <span className="text-sm font-semibold tabular">{compact(total)}</span>
        </div>
      </div>
      <ul className="grid gap-2.5">
        {rows.map((r, i) => (
          <li key={r.metodo} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} aria-hidden />
            <span className="min-w-0 flex-1 truncate">{r.label}</span>
            <span className="text-xs text-muted-foreground tabular">{numero(r.pedidos)} ped.</span>
            <span className="w-24 text-right font-medium tabular">{moeda(r.valor)}</span>
            <span className="w-12 text-right text-xs text-muted-foreground tabular">{percentual(total ? r.valor / total : 0)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- por origem ----------
export function OriginTable({ rows }: { rows: Report["porOrigem"] }) {
  const total = rows.reduce((s, r) => s + r.receita, 0);
  if (!rows.length) return <p className="p-6 text-center text-sm text-muted-foreground">Sem pedidos no período.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4 sm:pl-5">Origem</TableHead>
          <TableHead className="text-right">Pedidos</TableHead>
          <TableHead className="text-right">Receita</TableHead>
          <TableHead className="text-right">Ticket</TableHead>
          <TableHead className="min-w-32 pr-4 sm:pr-5">% da receita</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.origem}>
            <TableCell className="pl-4 font-medium sm:pl-5">{r.label}</TableCell>
            <TableCell className="text-right tabular">{numero(r.pedidos)}</TableCell>
            <TableCell className="text-right tabular">{moeda(r.receita)}</TableCell>
            <TableCell className="text-right tabular">{moeda(r.ticket)}</TableCell>
            <TableCell className="pr-4 sm:pr-5">
              <div className="flex items-center gap-2">
                <BarMeter value={r.receita} max={total} className="w-20" />
                <span className="w-12 text-xs text-muted-foreground tabular">{percentual(total ? r.receita / total : 0)}</span>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// ---------- por campanha ----------
export function CampaignTable({ rows }: { rows: Report["porCampanha"] }) {
  if (!rows.length) return <p className="p-6 text-center text-sm text-muted-foreground">Nenhum pedido com utm_campaign no período.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4 sm:pl-5">Campanha</TableHead>
          <TableHead>Origem</TableHead>
          <TableHead className="text-right">Pedidos</TableHead>
          <TableHead className="text-right">Receita</TableHead>
          <TableHead className="text-right">Ticket</TableHead>
          <TableHead className="pr-4 text-right sm:pr-5">% via landing</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r.campanha}>
            <TableCell className="max-w-60 pl-4 sm:pl-5">
              <p className="truncate font-mono text-xs font-medium">{r.campanha}</p>
              {r.linkNome && <p className="truncate text-xs text-muted-foreground">{r.linkNome}</p>}
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {r.origemLabel}
              {r.medium && <span className="text-xs text-muted-foreground"> · {r.medium}</span>}
            </TableCell>
            <TableCell className="text-right tabular">{numero(r.pedidos)}</TableCell>
            <TableCell className="text-right font-medium tabular">{moeda(r.receita)}</TableCell>
            <TableCell className="text-right tabular">{moeda(r.ticket)}</TableCell>
            <TableCell className="pr-4 text-right tabular sm:pr-5">{percentual(r.viaLanding)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

// ---------- funil ----------
export function FunnelBars({ funil }: { funil: Report["funil"] }) {
  const max = Math.max(1, ...funil.map((f) => f.valor));
  return (
    <ol className="grid gap-1" aria-label="Funil de conversão">
      {funil.map((f, i) => {
        const width = Math.max(3, (f.valor / max) * 100);
        return (
          <li key={f.etapa}>
            {i > 0 && (
              <p className="flex items-center gap-1 py-0.5 pl-1 text-[11px] text-muted-foreground">
                <ArrowDown className="size-3" aria-hidden />
                {f.queda < 0 ? (
                  <>
                    <span className="font-medium tabular text-emerald-600">+{percentual(-f.queda)}</span>
                    <span>inclui quem entrou direto no cardápio</span>
                  </>
                ) : (
                  <>
                    <span className={cn("font-medium tabular", f.queda > 0.5 ? "text-rose-600" : "text-muted-foreground")}>−{percentual(f.queda)}</span>
                    <span>de queda · {percentual(f.conversaoEtapa)} seguiram</span>
                  </>
                )}
              </p>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[200px_minmax(0,1fr)_auto]">
              <span className="truncate text-sm font-medium sm:order-none">
                <span className="mr-1.5 text-xs text-muted-foreground tabular">{i + 1}.</span>
                {f.label}
              </span>
              <div className="col-span-2 h-8 overflow-hidden rounded-md bg-muted sm:col-span-1">
                <div
                  className="flex h-full items-center rounded-md px-2 text-xs font-semibold text-white transition-all"
                  style={{ width: `${width}%`, background: "var(--brand)", opacity: 0.45 + 0.55 * (1 - i / Math.max(1, funil.length - 1)) }}
                  title={`${f.label}: ${numero(f.valor)} (${percentual(f.pctTopo)} do topo)`}
                >
                  {width > 14 && <span className="tabular">{numero(f.valor)}</span>}
                </div>
              </div>
              <span className="row-start-1 text-right text-sm sm:row-start-auto">
                <span className="font-semibold tabular">{numero(f.valor)}</span>
                <span className="ml-1.5 text-xs text-muted-foreground tabular">{percentual(f.pctTopo)}</span>
              </span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// ---------- landing × direto ----------
export function LandingVsDirect({ rows }: { rows: Report["landingVsDireto"] }) {
  const metrics: { key: "pedidos" | "receita" | "ticket" | "conversao"; label: string; fmt: (v: number) => string }[] = [
    { key: "pedidos", label: "Pedidos", fmt: numero },
    { key: "receita", label: "Receita", fmt: moeda },
    { key: "ticket", label: "Ticket médio", fmt: moeda },
    { key: "conversao", label: "Conversão", fmt: percentual },
  ];
  return (
    <div className="grid gap-4">
      {metrics.map((m) => {
        const max = Math.max(...rows.map((r) => r[m.key]), 0.0001);
        const best = rows.reduce((a, b) => (b[m.key] > a[m.key] ? b : a), rows[0]!);
        return (
          <div key={m.key}>
            <p className="mb-1.5 text-xs font-medium text-muted-foreground">{m.label}</p>
            <div className="grid gap-1.5">
              {rows.map((r, i) => (
                <div key={r.grupo} className="grid grid-cols-[120px_minmax(0,1fr)_96px] items-center gap-2 text-sm">
                  <span className="truncate">{r.grupo}</span>
                  <BarMeter value={r[m.key]} max={max} color={i === 0 ? "var(--brand)" : "var(--chart-2)"} />
                  <span className={cn("text-right tabular", best.grupo === r.grupo && rows.length > 1 && "font-semibold")}>{m.fmt(r[m.key])}</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------- first × last touch ----------
export function TouchChart({ rows }: { rows: Report["firstVsLast"] }) {
  if (!rows.length) return <p className="py-10 text-center text-sm text-muted-foreground">Sem atribuições no período.</p>;
  return (
    <div className="h-64" role="img" aria-label="Gráfico de barras comparando atribuição por primeiro e último toque">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 0, left: -20, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={false} interval={0} />
          <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "var(--muted)" }} formatter={(v, n) => [numero(Number(v)), n === "firstTouch" ? "Primeiro toque" : "Último toque"]} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => (v === "firstTouch" ? "Primeiro toque" : "Último toque")} />
          <Bar dataKey="firstTouch" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={22} />
          <Bar dataKey="lastTouch" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={22} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------- heatmap ----------
const HEAT_ORDER = [1, 2, 3, 4, 5, 6, 0];
export function Heatmap({ data }: { data: number[][] }) {
  const max = Math.max(1, ...data.flat());
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[640px]" role="table" aria-label="Pedidos por dia da semana e hora">
        <div role="row" className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-[3px] pb-1">
          <span role="columnheader" />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h} role="columnheader" className="text-center text-[10px] text-muted-foreground tabular">
              {h % 3 === 0 ? `${h}h` : ""}
            </span>
          ))}
        </div>
        {HEAT_ORDER.map((d) => (
          <div key={d} role="row" className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-[3px] py-[1.5px]">
            <span role="rowheader" className="text-xs text-muted-foreground">
              {DIA_LABEL[d]!.slice(0, 3)}
            </span>
            {Array.from({ length: 24 }, (_, h) => {
              const v = data[d]?.[h] ?? 0;
              const label = `${DIA_LABEL[d]}, ${h}h–${h + 1}h: ${numero(v)} pedido${v === 1 ? "" : "s"}`;
              return (
                <span key={h} role="cell" title={label} aria-label={label} className="relative aspect-square rounded-[4px] bg-muted">
                  {v > 0 && <span className="absolute inset-0 rounded-[4px]" style={{ background: "var(--brand)", opacity: 0.12 + 0.88 * (v / max) }} />}
                </span>
              );
            })}
          </div>
        ))}
        <div className="mt-3 flex items-center justify-end gap-2 text-[11px] text-muted-foreground">
          Menos
          {[0.12, 0.34, 0.56, 0.78, 1].map((o) => (
            <span key={o} className="size-3 rounded-[3px]" style={{ background: "var(--brand)", opacity: o }} aria-hidden />
          ))}
          Mais
        </div>
      </div>
    </div>
  );
}

// ---------- produtos ----------
export function ProductRanking({ rows, tone = "top" }: { rows: Report["topProdutos"]; tone?: "top" | "bottom" }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted-foreground">Sem vendas no período.</p>;
  const max = Math.max(1, ...rows.map((r) => r.quantidade));
  return (
    <ol className="grid gap-3">
      {rows.map((p, i) => (
        <li key={p.productId} className="grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="text-xs text-muted-foreground tabular">{i + 1}</span>
          <div className="min-w-0">
            <p className="truncate font-medium">{p.nome}</p>
            <BarMeter value={p.quantidade} max={max} className="mt-1 h-1.5" color={tone === "bottom" ? "var(--chart-5)" : undefined} />
          </div>
          <div className="text-right">
            <p className="font-medium tabular">{numero(p.quantidade)} un.</p>
            <p className="text-xs text-muted-foreground tabular">{moeda(p.receita)}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---------- dispositivos ----------
const DEVICE: Record<Dispositivo, { label: string; icon: typeof Smartphone; color: string }> = {
  mobile: { label: "Celular", icon: Smartphone, color: "var(--brand)" },
  desktop: { label: "Computador", icon: Monitor, color: "var(--chart-2)" },
  tablet: { label: "Tablet", icon: Tablet, color: "var(--chart-3)" },
};
export function Devices({ data }: { data: Report["dispositivos"] }) {
  const total = Object.values(data).reduce((s, v) => s + v, 0);
  return (
    <ul className="grid gap-3">
      {(Object.keys(DEVICE) as Dispositivo[]).map((k) => {
        const d = DEVICE[k];
        return (
          <li key={k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 text-sm">
            <span className="flex items-center gap-2">
              <d.icon className="size-4 text-muted-foreground" aria-hidden /> {d.label}
            </span>
            <span className="tabular">
              <span className="font-medium">{percentual(total ? data[k] / total : 0)}</span>
              <span className="ml-1.5 text-xs text-muted-foreground">{numero(data[k])}</span>
            </span>
            <BarMeter value={data[k]} max={total} color={d.color} className="col-span-2" />
          </li>
        );
      })}
    </ul>
  );
}
