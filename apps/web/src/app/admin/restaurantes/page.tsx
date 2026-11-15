"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Plus, Store } from "lucide-react";
import { getRestaurantsHealth } from "@/lib/services/analytics";
import { useQuery } from "@/lib/services/use-query";
import { moeda, numero, relativo } from "@/lib/format";
import { SEGMENTO_LABEL } from "@/lib/mock/catalog";
import type { PlanoId, StatusRestaurante } from "@/lib/types";
import { PLANOS, PLANOS_ORDEM, PlanBadge } from "@/components/shared/plan";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, KpiCard, PageHeader, Panel, RestaurantLogo } from "@/components/shared/kit";
import {
  FilterSelect,
  HealthBadge,
  Pagination,
  RestaurantStatusBadge,
  SearchInput,
  STATUS_RESTAURANTE_LABEL,
  SubscriptionStatusBadge,
  TableSkeleton,
  TODOS,
  usePagination,
} from "@/components/admin/common";
import { RestaurantActions } from "@/components/admin/restaurant-actions";

export default function AdminRestaurantsPage() {
  const router = useRouter();
  const { data, loading } = useQuery(() => getRestaurantsHealth(), []);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusRestaurante | typeof TODOS>(TODOS);
  const [plano, setPlano] = useState<PlanoId | typeof TODOS>(TODOS);
  const [cidade, setCidade] = useState<string>(TODOS);

  const cidades = useMemo(() => [...new Set((data ?? []).map((h) => h.restaurant.endereco.cidade))].sort(), [data]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (data ?? [])
      .filter(
        (h) =>
          (status === TODOS || h.restaurant.status === status) &&
          (plano === TODOS || h.restaurant.plano === plano) &&
          (cidade === TODOS || h.restaurant.endereco.cidade === cidade) &&
          (!t || h.restaurant.nome.toLowerCase().includes(t) || h.restaurant.slug.includes(t) || h.restaurant.dono.nome.toLowerCase().includes(t)),
      )
      .sort((a, b) => b.gmvMes - a.gmvMes);
  }, [data, q, status, plano, cidade]);
  const pg = usePagination(rows, 25, `${q}|${status}|${plano}|${cidade}`);
  const alertas = (data ?? []).filter((h) => h.saude === "alerta" || h.saude === "atencao").length;

  return (
    <>
      <PageHeader
        title="Restaurantes"
        description="Saúde, volume e assinatura de cada cliente da plataforma."
        actions={
          <Button nativeButton={false} render={<Link href="/admin/restaurantes/novo" />}>
            <Plus /> Novo cliente
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Total" loading={loading} value={numero(data?.length ?? 0)} />
        <KpiCard label="Ativos" loading={loading} value={numero((data ?? []).filter((h) => h.restaurant.status === "ativo").length)} />
        <KpiCard label="Em trial" loading={loading} value={numero((data ?? []).filter((h) => h.restaurant.status === "trial").length)} />
        <KpiCard label="Precisam de atenção" icon={AlertTriangle} loading={loading} value={numero(alertas)} hint="sem pedidos recentes" />
      </div>

      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-3 sm:px-5">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, slug ou dono" className="w-full sm:w-64" />
          <FilterSelect
            value={status}
            onChange={setStatus}
            allLabel="Todos os status"
            ariaLabel="Filtrar por status"
            options={(Object.keys(STATUS_RESTAURANTE_LABEL) as StatusRestaurante[]).map((s) => ({ value: s, label: STATUS_RESTAURANTE_LABEL[s] }))}
          />
          <FilterSelect value={plano} onChange={setPlano} allLabel="Todos os planos" ariaLabel="Filtrar por plano" options={PLANOS_ORDEM.map((p) => ({ value: p, label: PLANOS[p].nome }))} />
          <FilterSelect value={cidade} onChange={setCidade} allLabel="Todas as cidades" ariaLabel="Filtrar por cidade" options={cidades.map((c) => ({ value: c, label: c }))} />
          <span className="ml-auto text-xs text-muted-foreground tabular">{numero(rows.length)} restaurante(s)</span>
        </div>

        {loading ? (
          <TableSkeleton rows={6} cols={8} />
        ) : rows.length === 0 ? (
          <EmptyState icon={Store} title="Nenhum restaurante encontrado" description="Tente outro termo ou limpe os filtros." />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-4 sm:pl-5">Restaurante</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Plano</TableHead>
                  <TableHead>Cidade</TableHead>
                  <TableHead className="text-right">Pedidos (mês)</TableHead>
                  <TableHead className="text-right">GMV (mês)</TableHead>
                  <TableHead>Última atividade</TableHead>
                  <TableHead>Saúde</TableHead>
                  <TableHead>Assinatura</TableHead>
                  <TableHead className="pr-4 text-right sm:pr-5">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pg.slice.map((h) => {
                  const r = h.restaurant;
                  return (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => router.push(`/admin/restaurantes/${r.id}`)}>
                      <TableCell className="pl-4 sm:pl-5">
                        <Link href={`/admin/restaurantes/${r.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                          <RestaurantLogo src={r.logoUrl} nome={r.nome} size={36} className="ring-1 ring-border" />
                          <span className="min-w-0">
                            <span className="block max-w-48 truncate font-medium">{r.nome}</span>
                            <span className="block text-xs text-muted-foreground">
                              /{r.slug} · {SEGMENTO_LABEL[r.segmento]}
                            </span>
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <RestaurantStatusBadge status={r.status} />
                      </TableCell>
                      <TableCell>
                        <PlanBadge plano={r.plano} />
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {r.endereco.cidade}/{r.endereco.uf}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular">{numero(h.pedidosMes)}</TableCell>
                      <TableCell className="text-right font-medium tabular">{moeda(h.gmvMes)}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{h.ultimaAtividade ? relativo(h.ultimaAtividade) : "—"}</TableCell>
                      <TableCell>
                        <HealthBadge saude={h.saude} dias={h.diasSemPedido} />
                      </TableCell>
                      <TableCell>
                        <SubscriptionStatusBadge status={h.assinatura} />
                      </TableCell>
                      <TableCell className="pr-4 text-right sm:pr-5" onClick={(e) => e.stopPropagation()}>
                        <RestaurantActions restaurant={r} />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination {...pg} />
          </>
        )}
      </Panel>
    </>
  );
}
