"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { Bar, CartesianGrid, ComposedChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CircleDollarSign, Coins, Loader2, Megaphone, Pencil, PiggyBank, Plus, Target, Trash2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { EmptyState, KpiCard, PageHeader, Panel, PERIOD_LABEL, PeriodSelect, type PeriodPreset } from "@/components/shared/kit";
import { AXIS_TICK, CHART_TOOLTIP_STYLE, Field, KpiGrid, SortableHead, TableSkeleton, useSort } from "@/components/panel/pages2/common";
import { PlanErrorFallback } from "@/components/panel/plan/plan-gate";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useQuery } from "@/lib/services/use-query";
import { getCampaignRoi, presetPeriod, type CampaignRoi } from "@/lib/services/analytics";
import { deleteAdSpend, listAdSpend, PLATAFORMA_LABEL, saveAdSpend } from "@/lib/services/ad-spend";
import { listLinks } from "@/lib/services/tracking";
import { data as fmtData, moeda, numero } from "@/lib/format";
import type { AdSpend } from "@/lib/types";
import { cn } from "@/lib/utils";

type Linha = CampaignRoi["linhas"][number];
type SortKey = "campanha" | "investimento" | "pedidos" | "receita" | "ticket" | "cpa" | "roas" | "lucro";
const PLATAFORMAS = Object.keys(PLATAFORMA_LABEL) as AdSpend["plataforma"][];

const roasFmt = (v: number | null | undefined) => (v == null ? "—" : `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}×`);
const MARGEM_KEY = (rid: string) => `cardapio-roi-margem:${rid}`;

/** margem de contribuição por restaurante (preferência deste navegador) */
function useMargem(restaurantId?: string) {
  const [margem, setMargemState] = useState(35);
  useEffect(() => {
    if (!restaurantId) return;
    try {
      const v = Number(localStorage.getItem(MARGEM_KEY(restaurantId)));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- leitura única do localStorage após montar
      if (v > 0 && v < 100) setMargemState(v);
    } catch {
      /* sem storage */
    }
  }, [restaurantId]);
  const setMargem = (v: number) => {
    const n = Math.min(95, Math.max(1, Math.round(v)));
    setMargemState(n);
    try {
      if (restaurantId) localStorage.setItem(MARGEM_KEY(restaurantId), String(n));
    } catch {
      /* sem storage */
    }
  };
  return [margem, setMargem] as const;
}

export default function RoiPage() {
  const { restaurantId } = useCurrentRestaurant();
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const [margem, setMargem] = useMargem(restaurantId);
  const roi = useQuery(() => getCampaignRoi({ restaurantId: restaurantId!, ...presetPeriod(preset) }), [restaurantId, preset], { enabled: !!restaurantId });
  const spend = useQuery(() => listAdSpend(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  const links = useQuery(() => listLinks(restaurantId!), [restaurantId], { enabled: !!restaurantId, live: false });
  const [editing, setEditing] = useState<AdSpend | "novo" | null>(null);
  const [removing, setRemoving] = useState<AdSpend | null>(null);

  // lucro recalculado na hora com a margem escolhida (a API usa 35% por padrão)
  const m = margem / 100;
  const linhas = useMemo(() => (roi.data?.linhas ?? []).map((l) => ({ ...l, lucro: Math.round((l.receita * m - l.investimento) * 100) / 100 })), [roi.data, m]);
  const totais = roi.data?.totais;
  const lucroTotal = totais ? Math.round((totais.receita * m - totais.investimento) * 100) / 100 : 0;
  const loading = roi.loading || !roi.data;

  const sort = useSort<Linha, SortKey>(linhas, "investimento", {
    campanha: (l) => l.campanha,
    investimento: (l) => l.investimento,
    pedidos: (l) => l.pedidos,
    receita: (l) => l.receita,
    ticket: (l) => l.ticket,
    cpa: (l) => l.cpa ?? Number.POSITIVE_INFINITY,
    roas: (l) => l.roas ?? -1,
    lucro: (l) => l.lucro,
  });

  const chartData = useMemo(
    () =>
      linhas
        .filter((l) => l.pago)
        .slice(0, 8)
        .map((l) => ({ campanha: l.campanha, investimento: l.investimento, receita: l.receita })),
    [linhas],
  );

  const sugestoes = useMemo(() => [...new Set([...(links.data ?? []).map((l) => l.utm_campaign), ...linhas.map((l) => l.campanha)])].sort(), [links.data, linhas]);

  const remover = async () => {
    if (!removing) return;
    try {
      await deleteAdSpend(removing.id);
      toast.success("Investimento removido");
    } catch (e) {
      toast.error("Não foi possível remover", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setRemoving(null);
    }
  };

  return (
    <PlanErrorFallback error={roi.error ?? spend.error}>
      <div className="space-y-6">
        <PageHeader
          title="ROI de campanhas"
          description={`Quanto cada real investido em anúncios voltou em vendas · ${PERIOD_LABEL[preset].toLowerCase()}`}
          actions={
            <>
              <label className="flex h-8 items-center gap-2 rounded-lg border bg-card px-2.5 text-sm">
                <span className="text-muted-foreground">Margem</span>
                <input
                  type="number"
                  min={1}
                  max={95}
                  value={margem}
                  onChange={(e) => setMargem(Number(e.target.value) || 1)}
                  className="w-10 bg-transparent text-right font-semibold tabular outline-none"
                  aria-label="Margem de contribuição em porcentagem"
                />
                <span className="text-muted-foreground">%</span>
              </label>
              <PeriodSelect value={preset} onChange={setPreset} />
              <Button onClick={() => setEditing("novo")}>
                <Plus /> Lançar investimento
              </Button>
            </>
          }
        />

        <KpiGrid className="lg:grid-cols-5">
          <KpiCard label="Investimento" value={moeda(totais?.investimento ?? 0)} icon={Megaphone} loading={loading} hint="proporcional ao período" />
          <KpiCard label="Receita atribuída" value={moeda(totais?.receita ?? 0)} icon={CircleDollarSign} loading={loading} hint={totais ? `${numero(totais.pedidos)} pedidos de campanhas pagas` : undefined} />
          <KpiCard label="ROAS" value={roasFmt(totais?.investimento ? totais.roas : null)} icon={TrendingUp} loading={loading} hint="receita ÷ investimento" />
          <KpiCard label="Custo por pedido" value={totais?.cpa ? moeda(totais.cpa) : "—"} icon={Target} loading={loading} hint="CPA" />
          <KpiCard
            label="Lucro estimado"
            value={<span className={cn(lucroTotal < 0 && "text-destructive")}>{moeda(lucroTotal)}</span>}
            icon={PiggyBank}
            loading={loading}
            hint={`receita × ${margem}% − investimento`}
          />
        </KpiGrid>

        <Panel title="Investimento × receita por campanha" description="Campanhas com investimento lançado no período (até 8).">
          {loading ? (
            <Skeleton className="h-72" />
          ) : chartData.length === 0 ? (
            <EmptyState icon={Coins} title="Nenhum investimento no período" description="Lance quanto você investiu em cada campanha para ver o retorno de cada uma." action={<Button onClick={() => setEditing("novo")}><Plus /> Lançar investimento</Button>} />
          ) : (
            <div className="h-72" role="img" aria-label="Gráfico de investimento e receita por campanha">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={chartData} margin={{ top: 8, right: 0, left: -8, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="campanha" tick={AXIS_TICK} tickLine={false} axisLine={false} interval={0} tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 13)}…` : v)} />
                  <YAxis tick={AXIS_TICK} tickLine={false} axisLine={false} tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : String(Math.round(v)))} width={56} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} cursor={{ fill: "var(--muted)", opacity: 0.4 }} formatter={(v, name) => [moeda(Number(v)), name === "investimento" ? "Investimento" : "Receita"]} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v: string) => (v === "investimento" ? "Investimento" : "Receita")} />
                  <Bar dataKey="investimento" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                  <Bar dataKey="receita" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel title="Resultado por campanha" description="Pedidos e receita atribuídos pelo utm_campaign. Campanhas sem investimento aparecem como orgânicas." bodyClassName="p-0">
          {loading ? (
            <div className="p-5">
              <TableSkeleton cols={8} />
            </div>
          ) : sort.sorted.length === 0 ? (
            <EmptyState icon={Target} title="Nenhuma campanha com vendas no período" description="Use links rastreados com utm_campaign para atribuir as vendas às campanhas." />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <SortableHead label="Campanha" sortKey="campanha" active={sort.key} dir={sort.dir} onSort={sort.toggle} className="pl-4 sm:pl-5" />
                    <SortableHead label="Investimento" sortKey="investimento" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" />
                    <SortableHead label="Pedidos" sortKey="pedidos" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" />
                    <SortableHead label="Receita" sortKey="receita" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" />
                    <SortableHead label="Ticket" sortKey="ticket" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" />
                    <SortableHead label="CPA" sortKey="cpa" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" />
                    <SortableHead label="ROAS" sortKey="roas" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" />
                    <SortableHead label="Lucro" sortKey="lucro" active={sort.key} dir={sort.dir} onSort={sort.toggle} align="right" className="pr-4 sm:pr-5" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sort.sorted.map((l) => (
                    <TableRow key={l.campanha}>
                      <TableCell className="pl-4 sm:pl-5">
                        <p className="max-w-56 truncate font-medium">{l.campanha}</p>
                        <p className="max-w-56 truncate text-xs text-muted-foreground">
                          {l.plataforma ? PLATAFORMA_LABEL[l.plataforma] : "Orgânica"}
                          {l.linkNome && ` · ${l.linkNome}`}
                        </p>
                      </TableCell>
                      <TableCell className="text-right tabular">{l.investimento ? moeda(l.investimento) : "—"}</TableCell>
                      <TableCell className="text-right tabular">{numero(l.pedidos)}</TableCell>
                      <TableCell className="text-right font-medium tabular">{moeda(l.receita)}</TableCell>
                      <TableCell className="text-right tabular">{l.ticket ? moeda(l.ticket) : "—"}</TableCell>
                      <TableCell className="text-right tabular">{l.cpa != null ? moeda(l.cpa) : "—"}</TableCell>
                      <TableCell className={cn("text-right font-semibold tabular", l.roas != null && (l.roas >= 1 / m ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"))}>{roasFmt(l.roas)}</TableCell>
                      <TableCell className={cn("pr-4 text-right font-semibold tabular sm:pr-5", l.pago ? (l.lucro >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive") : "text-muted-foreground")}>
                        {moeda(l.lucro)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Panel>

        <Panel
          title="Investimentos lançados"
          description="Valor investido por campanha e período. Investimentos que cruzam o período entram proporcionalmente aos dias."
          bodyClassName="p-0"
          actions={
            <Button size="sm" variant="outline" onClick={() => setEditing("novo")}>
              <Plus /> Novo
            </Button>
          }
        >
          {spend.loading ? (
            <div className="p-5">
              <TableSkeleton cols={5} rows={3} />
            </div>
          ) : !spend.data?.length ? (
            <EmptyState icon={Megaphone} title="Nenhum investimento lançado" description="Ex.: R$ 600 no Meta para a campanha combo_casal de 01 a 30/11." />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="pl-4 sm:pl-5">Campanha</TableHead>
                    <TableHead>Plataforma</TableHead>
                    <TableHead>Período</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="pr-4 text-right sm:pr-5">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[...spend.data]
                    .sort((a, b) => b.inicio.localeCompare(a.inicio))
                    .map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="pl-4 font-medium sm:pl-5">{a.campanha}</TableCell>
                        <TableCell className="text-muted-foreground">{PLATAFORMA_LABEL[a.plataforma]}</TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground tabular">
                          {fmtData(a.inicio)} – {fmtData(a.fim)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular">{moeda(a.valor)}</TableCell>
                        <TableCell className="pr-4 sm:pr-5">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon-sm" aria-label={`Editar investimento da campanha ${a.campanha}`} onClick={() => setEditing(a)}>
                              <Pencil />
                            </Button>
                            <Button variant="ghost" size="icon-sm" aria-label={`Remover investimento da campanha ${a.campanha}`} onClick={() => setRemoving(a)}>
                              <Trash2 />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Panel>
      </div>

      {restaurantId && (
        <SpendDialog
          key={editing === "novo" ? "novo" : (editing?.id ?? "fechado")}
          open={!!editing}
          onOpenChange={(o) => !o && setEditing(null)}
          restaurantId={restaurantId}
          spend={editing && editing !== "novo" ? editing : undefined}
          sugestoes={sugestoes}
        />
      )}

      <AlertDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover este investimento?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing && `${moeda(removing.valor)} em ${removing.campanha} (${fmtData(removing.inicio)} – ${fmtData(removing.fim)}). O ROI da campanha será recalculado.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => void remover()}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PlanErrorFallback>
  );
}

// ---------------------------------------------------------------------------
// Formulário de investimento (AdSpend)
// ---------------------------------------------------------------------------
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const schema = z
  .object({
    campanha: z
      .string()
      .trim()
      .min(1, "Informe a campanha (utm_campaign)")
      .regex(/^[a-z0-9_-]+$/i, "Use o mesmo utm_campaign do link: letras, números, - e _"),
    plataforma: z.enum(PLATAFORMAS as [AdSpend["plataforma"], ...AdSpend["plataforma"][]]),
    inicio: z.string().regex(DATE, "Data inválida"),
    fim: z.string().regex(DATE, "Data inválida"),
    valor: z.number({ error: "Informe o valor" }).positive("Informe um valor maior que zero").max(10_000_000),
  })
  .refine((v) => v.fim >= v.inicio, { path: ["fim"], message: "O fim deve ser depois do início" });
type FormValues = z.infer<typeof schema>;

const toInputDate = (iso: string) => format(new Date(iso), "yyyy-MM-dd");
const startOfDayIso = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const endOfDayIso = (d: string) => new Date(`${d}T23:59:59`).toISOString();

function SpendDialog({
  open,
  onOpenChange,
  restaurantId,
  spend,
  sugestoes,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  restaurantId: string;
  spend?: AdSpend;
  sugestoes: string[];
}) {
  const hoje = new Date();
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: spend
      ? { campanha: spend.campanha, plataforma: spend.plataforma, inicio: toInputDate(spend.inicio), fim: toInputDate(spend.fim), valor: spend.valor }
      : { campanha: sugestoes[0] ?? "", plataforma: "meta", inicio: format(subDays(hoje, 29), "yyyy-MM-dd"), fim: format(hoje, "yyyy-MM-dd"), valor: undefined as unknown as number },
  });
  const e = form.formState.errors;

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      await saveAdSpend({ id: spend?.id, restaurantId, campanha: v.campanha.trim(), plataforma: v.plataforma, inicio: startOfDayIso(v.inicio), fim: endOfDayIso(v.fim), valor: v.valor });
      toast.success(spend ? "Investimento atualizado" : "Investimento lançado", { description: `${moeda(v.valor)} · ${v.campanha}` });
      onOpenChange(false);
    } catch (err) {
      toast.error("Não foi possível salvar", { description: err instanceof Error ? err.message : undefined });
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{spend ? "Editar investimento" : "Lançar investimento"}</DialogTitle>
          <DialogDescription>Quanto você investiu numa campanha de anúncio. Use o mesmo utm_campaign dos links rastreados.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4">
          <Field id="spend-campanha" label="Campanha (utm_campaign)" error={e.campanha?.message} hint={sugestoes.length ? "Sugestões vêm dos seus links rastreados." : undefined}>
            <Input id="spend-campanha" list="spend-campanhas" autoComplete="off" placeholder="combo_casal" aria-invalid={!!e.campanha} {...form.register("campanha")} />
            <datalist id="spend-campanhas">
              {sugestoes.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field id="spend-plataforma" label="Plataforma" error={e.plataforma?.message}>
            <Controller
              control={form.control}
              name="plataforma"
              render={({ field }) => (
                <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                  <SelectTrigger id="spend-plataforma" className="w-full">
                    <SelectValue>{(v: AdSpend["plataforma"]) => PLATAFORMA_LABEL[v]}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PLATAFORMAS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {PLATAFORMA_LABEL[p]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="spend-inicio" label="Início" error={e.inicio?.message}>
              <Input id="spend-inicio" type="date" aria-invalid={!!e.inicio} {...form.register("inicio")} />
            </Field>
            <Field id="spend-fim" label="Fim" error={e.fim?.message}>
              <Input id="spend-fim" type="date" aria-invalid={!!e.fim} {...form.register("fim")} />
            </Field>
          </div>
          <Field id="spend-valor" label="Valor investido (R$)" error={e.valor?.message}>
            <Input id="spend-valor" type="number" step="0.01" min="0" inputMode="decimal" placeholder="600,00" aria-invalid={!!e.valor} {...form.register("valor", { valueAsNumber: true })} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="animate-spin" />} {spend ? "Salvar" : "Lançar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
