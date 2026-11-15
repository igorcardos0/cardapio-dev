"use client";

import { ShoppingBag } from "lucide-react";
import { METODO_LABEL } from "@/lib/services/orders";
import { ORIGEM_LABEL } from "@/lib/tracking/normalize";
import { dataHora, moeda } from "@/lib/format";
import type { Order } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/shared/kit";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { ColorDot, Pagination, TableSkeleton, usePagination, useRestaurantMap } from "./common";

/** Tabela paginada de pedidos (admin). Clique/Enter abre o detalhe. */
export function OrdersTable({
  orders,
  loading,
  onOpen,
  showRestaurant = true,
  pageSize = 25,
  resetKey,
  highlightIds,
}: {
  orders: Order[] | undefined;
  loading: boolean;
  onOpen: (id: string) => void;
  showRestaurant?: boolean;
  pageSize?: number;
  resetKey?: string;
  highlightIds?: Set<string>;
}) {
  const rmap = useRestaurantMap();
  const pg = usePagination(orders, pageSize, resetKey);

  if (loading) return <TableSkeleton cols={showRestaurant ? 7 : 6} />;
  if (!orders?.length) return <EmptyState icon={ShoppingBag} title="Nenhum pedido encontrado" description="Ajuste os filtros ou o período para ver mais resultados." />;

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-4 sm:pl-5">Nº</TableHead>
            {showRestaurant && <TableHead>Restaurante</TableHead>}
            <TableHead>Cliente</TableHead>
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Pagamento</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Origem / campanha</TableHead>
            <TableHead className="pr-4 sm:pr-5">Data</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pg.slice.map((o) => {
            const r = rmap.get(o.restaurantId);
            return (
              <TableRow
                key={o.id}
                tabIndex={0}
                role="button"
                aria-label={`Abrir pedido #${o.numero}`}
                onClick={() => onOpen(o.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpen(o.id);
                  }
                }}
                className={cn("cursor-pointer focus-visible:bg-muted focus-visible:outline-none", (o.aoVivo || highlightIds?.has(o.id)) && "bg-brand-soft/60")}
              >
                <TableCell className="pl-4 font-semibold tabular sm:pl-5">#{o.numero}</TableCell>
                {showRestaurant && (
                  <TableCell>
                    <span className="flex items-center gap-2">
                      <ColorDot color={r?.tema.primary ?? "#a1a1aa"} />
                      <span className="max-w-36 truncate">{r?.nome ?? o.restaurantId}</span>
                    </span>
                  </TableCell>
                )}
                <TableCell className="max-w-40 truncate">{o.cliente.nome}</TableCell>
                <TableCell className="text-right font-medium tabular">{moeda(o.total)}</TableCell>
                <TableCell className="text-muted-foreground">{METODO_LABEL[o.metodoPagamento]}</TableCell>
                <TableCell>
                  <OrderStatusBadge status={o.status} />
                </TableCell>
                <TableCell>
                  <span className="block text-sm">{ORIGEM_LABEL[o.origem.origem]}</span>
                  {o.origem.utm_campaign && <span className="block max-w-40 truncate font-mono text-xs text-muted-foreground">{o.origem.utm_campaign}</span>}
                </TableCell>
                <TableCell className="pr-4 whitespace-nowrap text-muted-foreground tabular sm:pr-5">{dataHora(o.criadoEm)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Pagination {...pg} />
    </>
  );
}
