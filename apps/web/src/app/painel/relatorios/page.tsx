"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Ban, ChevronDown, CircleDollarSign, Download, Hourglass, Receipt, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { KpiCard, PageHeader, Panel, PERIOD_LABEL, PeriodSelect, type PeriodPreset } from "@/components/shared/kit";
import { KpiGrid, TableSkeleton } from "@/components/panel/pages2/common";
import { CampaignTable, DailyChart, Devices, FunnelBars, Heatmap, LandingVsDirect, OriginTable, PaymentDonut, ProductRanking, TouchChart } from "@/components/panel/pages2/report-sections";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { PlanErrorFallback, UpgradeCard, useRestaurantPlan } from "@/components/panel/plan/plan-gate";
import { useQuery } from "@/lib/services/use-query";
import { getReport, presetPeriod, type Report } from "@/lib/services/analytics";
import { downloadCSV } from "@/lib/csv";
import { moeda, numero, percentual } from "@/lib/format";

const delta = (cur: number, prev: number) => (prev > 0 ? (cur - prev) / prev : undefined);

type CsvKind = "dia" | "origem" | "campanha" | "funil" | "pagamento" | "produtos";
const CSV_LABEL: Record<CsvKind, string> = {
  dia: "Pedidos por dia",
  origem: "Por origem",
  campanha: "Por campanha",
  funil: "Funil de conversão",
  pagamento: "Por forma de pagamento",
  produtos: "Produtos mais vendidos",
};

function csvRows(r: Report, kind: CsvKind) {
  switch (kind) {
    case "dia":
      return r.serie.map((s) => ({ data: s.data, pedidos: s.pedidos, faturamento: s.faturamento }));
    case "origem":
      return r.porOrigem.map((o) => ({ origem: o.label, pedidos: o.pedidos, receita: o.receita, ticket_medio: o.ticket }));
    case "campanha":
      return r.porCampanha.map((c) => ({
        campanha: c.campanha,
        link: c.linkNome ?? "",
        origem: c.origemLabel,
        utm_source: c.source ?? "",
        utm_medium: c.medium ?? "",
        pedidos: c.pedidos,
        receita: c.receita,
        ticket_medio: c.ticket,
        pct_via_landing: Math.round(c.viaLanding * 1000) / 10,
      }));
    case "funil":
      return r.funil.map((f, i) => ({
        etapa: `${i + 1}. ${f.label}`,
        valor: f.valor,
        pct_do_topo: Math.round(f.pctTopo * 1000) / 10,
        conversao_etapa: Math.round(f.conversaoEtapa * 1000) / 10,
        queda: Math.round(f.queda * 1000) / 10,
      }));
    case "pagamento":
      return r.porPagamento.map((p) => ({ forma: p.label, pedidos: p.pedidos, valor: p.valor }));
    case "produtos":
      return r.topProdutos.map((p) => ({ produto: p.nome, quantidade: p.quantidade, receita: p.receita }));
  }
}

export default function RelatoriosPage() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const q = useQuery(() => getReport({ restaurantId: restaurantId!, ...presetPeriod(preset) }), [restaurantId, preset], { enabled: !!restaurantId });
  const r = q.data;
  const loading = q.loading || !r;
  const plan = useRestaurantPlan();
  // funil e atribuição: Profissional+ (a API devolve esses blocos zerados para o Básico)
  const funil = plan.isAdmin || plan.tem("funil_atribuicao");
  const csvKinds: CsvKind[] = funil ? ["dia", "origem", "campanha", "funil"] : ["dia", "origem"];

  function exportCsv(kind: CsvKind) {
    if (!r) return;
    const rows = csvRows(r, kind);
    if (!rows.length) {
      toast.info("Nada para exportar neste período");
      return;
    }
    downloadCSV(`${restaurant?.slug ?? "relatorio"}-${kind}-${preset}`, rows);
    toast.success(`${CSV_LABEL[kind]} exportado`);
  }

  const res = r?.resumo;
  const ticketAnterior = res && res.pedidosAnterior ? res.faturamentoAnterior / res.pedidosAnterior : 0;

  return (
    <PlanErrorFallback error={q.error}>
      <div className="space-y-6">
        <PageHeader
          title="Relatórios"
          description={`Vendas, origem dos pedidos${funil ? " e funil de conversão" : ""} · ${PERIOD_LABEL[preset].toLowerCase()}`}
          actions={
            <>
              <PeriodSelect value={preset} onChange={setPreset} />
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button variant="outline" disabled={!r}>
                      <Download /> Exportar CSV <ChevronDown className="opacity-60" />
                    </Button>
                  }
                />
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Exportar</DropdownMenuLabel>
                    {csvKinds.map((k) => (
                      <DropdownMenuItem key={k} onClick={() => exportCsv(k)}>
                        {CSV_LABEL[k]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    {(["pagamento", "produtos"] as CsvKind[]).map((k) => (
                      <DropdownMenuItem key={k} onClick={() => exportCsv(k)}>
                        {CSV_LABEL[k]}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          }
        />

        <KpiGrid>
          <KpiCard
            label="Faturamento"
            value={moeda(res?.faturamento ?? 0)}
            icon={CircleDollarSign}
            loading={loading}
            delta={res ? delta(res.faturamento, res.faturamentoAnterior) : undefined}
            hint="vs período anterior"
          />
          <KpiCard
            label="Pedidos"
            value={numero(res?.pedidos ?? 0)}
            icon={ShoppingBag}
            loading={loading}
            delta={res ? delta(res.pedidos, res.pedidosAnterior) : undefined}
            hint="vs período anterior"
          />
          <KpiCard label="Ticket médio" value={moeda(res?.ticketMedio ?? 0)} icon={Receipt} loading={loading} delta={res ? delta(res.ticketMedio, ticketAnterior) : undefined} />
          <KpiCard
            label="Cancelamento"
            value={percentual(res?.taxaCancelamento ?? 0)}
            icon={Ban}
            loading={loading}
            hint={res ? `${numero(res.cancelados)} cancelado${res.cancelados === 1 ? "" : "s"}` : undefined}
          />
        </KpiGrid>

        <Panel title="Faturamento e pedidos por dia">{loading ? <Skeleton className="h-72" /> : <DailyChart serie={r.serie} />}</Panel>

        {funil ? (
          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
            <Panel title="Funil completo" description="Da visita na landing até o pedido pago — % do topo e queda entre etapas.">
              {loading ? <Skeleton className="h-96" /> : <FunnelBars funil={r.funil} />}
            </Panel>
            <div className="space-y-6">
              <Panel title="Com landing × direto no cardápio" description="Quem passou pela landing antes de comprar vs. quem foi direto.">
                {loading ? <Skeleton className="h-64" /> : <LandingVsDirect rows={r.landingVsDireto} />}
              </Panel>
              <Panel title="Tempo até a compra">
                {loading ? (
                  <Skeleton className="h-14" />
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Hourglass className="size-5" aria-hidden />
                    </span>
                    <div>
                      <p className="text-2xl font-bold tracking-tight tabular">{r.tempoMedioCompra} min</p>
                      <p className="text-xs text-muted-foreground">em média entre a primeira visita e o pagamento</p>
                    </div>
                  </div>
                )}
              </Panel>
            </div>
          </div>
        ) : (
          <UpgradeCard recurso="funil_atribuicao" />
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Por forma de pagamento">{loading ? <Skeleton className="h-44" /> : <PaymentDonut rows={r.porPagamento} />}</Panel>
          {funil ? (
            <Panel title="Atribuição: primeiro × último toque" description="Qual canal trouxe o cliente pela primeira vez e qual fechou a venda.">
              {loading ? <Skeleton className="h-64" /> : <TouchChart rows={r.firstVsLast} />}
            </Panel>
          ) : (
            <Panel title="Atribuição: primeiro × último toque">
              <UpgradeCard recurso="funil_atribuicao" compact className="py-8" />
            </Panel>
          )}
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Por origem" bodyClassName="p-0">
            {loading ? (
              <div className="p-5">
                <TableSkeleton cols={4} />
              </div>
            ) : (
              <OriginTable rows={r.porOrigem} />
            )}
          </Panel>
          <Panel title="Por campanha" bodyClassName="p-0">
            {loading ? (
              <div className="p-5">
                <TableSkeleton cols={5} />
              </div>
            ) : funil ? (
              <CampaignTable rows={r.porCampanha} />
            ) : (
              <div className="p-5">
                <UpgradeCard recurso="links_rastreados" compact className="py-8" />
              </div>
            )}
          </Panel>
        </div>

        <Panel title="Quando chegam os pedidos" description="Dia da semana × hora · quanto mais forte, mais pedidos.">
          {loading ? <Skeleton className="h-56" /> : <Heatmap data={r.heatmap} />}
        </Panel>

        <div className="grid gap-6 lg:grid-cols-3">
          <Panel title="Mais vendidos">{loading ? <Skeleton className="h-72" /> : <ProductRanking rows={r.topProdutos.slice(0, 8)} />}</Panel>
          <Panel title="Menos vendidos" description="Candidatos a promoção ou revisão.">
            {loading ? <Skeleton className="h-48" /> : <ProductRanking rows={r.bottomProdutos} tone="bottom" />}
          </Panel>
          <Panel title="Dispositivos" description="Dos pedidos com sessão rastreada.">
            {loading ? <Skeleton className="h-40" /> : <Devices data={r.dispositivos} />}
          </Panel>
        </div>
      </div>
    </PlanErrorFallback>
  );
}
