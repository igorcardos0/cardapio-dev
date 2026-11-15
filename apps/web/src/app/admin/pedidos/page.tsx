"use client";

import { useMemo, useState } from "react";
import { Download, FilterX } from "lucide-react";
import { listOrders, METODO_LABEL, STATUS_LABEL } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import { downloadCSV } from "@/lib/csv";
import { dataHora, moeda, numero } from "@/lib/format";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import type { MetodoPagamento, OrigemNormalizada, StatusPedido } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel, PeriodSelect, type PeriodPreset } from "@/components/shared/kit";
import { FilterSelect, initialParam, ORIGEM_OPTIONS, RestaurantSelect, SearchInput, TODOS, useDebounced, usePeriod, useRestaurantMap } from "@/components/admin/common";
import { OrdersTable } from "@/components/admin/orders-table";
import { OrderSheet } from "@/components/admin/order-sheet";

const STATUS_OPTIONS = (Object.keys(STATUS_LABEL) as StatusPedido[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }));
const METODO_OPTIONS = (Object.keys(METODO_LABEL) as MetodoPagamento[]).map((m) => ({ value: m, label: METODO_LABEL[m] }));

export default function AdminOrdersPage() {
  const [preset, setPreset] = useState<PeriodPreset>("30d");
  const [restaurantId, setRestaurantId] = useState(TODOS);
  const [status, setStatus] = useState<StatusPedido | typeof TODOS>(TODOS);
  const [metodo, setMetodo] = useState<MetodoPagamento | typeof TODOS>(TODOS);
  const [origem, setOrigem] = useState<OrigemNormalizada | typeof TODOS>(TODOS);
  const [q, setQ] = useState(() => initialParam("busca"));
  const [orderId, setOrderId] = useState<string | null>(null);
  const search = useDebounced(q);
  const period = usePeriod(preset);
  const rmap = useRestaurantMap();

  const { data, loading } = useQuery(
    () =>
      listOrders({
        ...period,
        restaurantId: restaurantId === TODOS ? undefined : restaurantId,
        status: status === TODOS ? undefined : status,
        metodo: metodo === TODOS ? undefined : metodo,
        origem: origem === TODOS ? undefined : origem,
        search: search || undefined,
      }),
    [period, restaurantId, status, metodo, origem, search],
  );
  const resetKey = [preset, restaurantId, status, metodo, origem, search].join("|");
  const gmv = useMemo(() => (data ?? []).filter((o) => o.status !== "cancelado" && o.status !== "aguardando_pagamento").reduce((s, o) => s + o.total, 0), [data]);
  const filtered = restaurantId !== TODOS || status !== TODOS || metodo !== TODOS || origem !== TODOS || !!q;

  const exportCsv = () => {
    if (!data) return;
    downloadCSV(
      `pedidos-${preset}`,
      data.slice(0, 5000).map((o) => ({
        numero: o.numero,
        restaurante: rmap.get(o.restaurantId)?.nome ?? o.restaurantId,
        cliente: o.cliente.nome,
        total: o.total,
        pagamento: METODO_LABEL[o.metodoPagamento],
        status: STATUS_LABEL[o.status],
        origem: ORIGEM_LABEL[o.origem.origem],
        campanha: o.origem.utm_campaign ?? "",
        data: dataHora(o.criadoEm),
      })),
    );
  };

  return (
    <>
      <PageHeader
        title="Pedidos"
        description="Todos os pedidos de todos os restaurantes, com origem e jornada."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={!data?.length}>
            <Download /> Exportar CSV
          </Button>
        }
      />
      <Panel bodyClassName="p-0">
        <div className="flex flex-wrap items-center gap-2 border-b p-3 sm:px-5">
          <SearchInput value={q} onChange={setQ} placeholder="Nº, cliente, telefone ou endereço" className="w-full sm:w-64" />
          <PeriodSelect value={preset} onChange={setPreset} />
          <RestaurantSelect value={restaurantId} onChange={setRestaurantId} />
          <FilterSelect value={status} onChange={setStatus} options={STATUS_OPTIONS} allLabel="Todos os status" ariaLabel="Filtrar por status" />
          <FilterSelect value={metodo} onChange={setMetodo} options={METODO_OPTIONS} allLabel="Todo pagamento" ariaLabel="Filtrar por forma de pagamento" className="w-44" />
          <FilterSelect value={origem} onChange={setOrigem} options={ORIGEM_OPTIONS} allLabel="Todas as origens" ariaLabel="Filtrar por origem" />
          {filtered && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRestaurantId(TODOS);
                setStatus(TODOS);
                setMetodo(TODOS);
                setOrigem(TODOS);
                setQ("");
              }}
            >
              <FilterX /> Limpar
            </Button>
          )}
          <span className="ml-auto text-xs text-muted-foreground tabular">
            {data ? `${numero(data.length)} pedidos · ${moeda(gmv)} em vendas` : "Carregando…"}
          </span>
        </div>
        <OrdersTable orders={data} loading={loading} onOpen={setOrderId} resetKey={resetKey} />
      </Panel>
      <OrderSheet orderId={orderId} onOpenChange={(o) => !o && setOrderId(null)} />
    </>
  );
}
