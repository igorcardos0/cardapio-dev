"use client";

import { useMemo, useState } from "react";
import { CalendarDays, CircleDollarSign, MapPin, MessageCircle, Receipt, Search, ShoppingBag, UserRound, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { EmptyState, KpiCard, PageHeader, Panel } from "@/components/shared/kit";
import { OrderStatusBadge } from "@/components/shared/status-badge";
import { KpiGrid, Pagination, SortableHead, TableSkeleton, usePagination, useSort } from "@/components/panel/pages2/common";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { useQuery } from "@/lib/services/use-query";
import { getCustomer, listCustomers } from "@/lib/services/customers";
import { METODO_LABEL, TIPO_LABEL } from "@/lib/services/orders";
import { data, dataHora, enderecoLinha, iniciais, moeda, numero, relativo, somenteDigitos, telefone, whatsappLink } from "@/lib/format";
import type { Customer } from "@/lib/types";

type SortKey = "nome" | "gasto" | "pedidos" | "ticket" | "ultimo";

export default function ClientesPage() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const customers = useQuery(() => listCustomers(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const digits = somenteDigitos(term);
    const list = customers.data ?? [];
    if (!term) return list;
    return list.filter((c) => c.nome.toLowerCase().includes(term) || (digits.length >= 3 && c.telefone.includes(digits)));
  }, [customers.data, q]);

  const { sorted, key, dir, toggle } = useSort<Customer, SortKey>(filtered, "gasto", {
    nome: (c) => c.nome,
    gasto: (c) => c.totalGasto,
    pedidos: (c) => c.totalPedidos,
    ticket: (c) => c.ticketMedio,
    ultimo: (c) => c.ultimoPedido ?? "",
  });
  const pag = usePagination(sorted, 15);
  const head = { active: key, dir, onSort: toggle };

  const all = customers.data ?? [];
  const totalGasto = all.reduce((s, c) => s + c.totalGasto, 0);
  const recorrentes = all.filter((c) => c.totalPedidos > 1).length;
  const [cutoff] = useState(() => new Date(Date.now() - 30 * 86400_000).toISOString());
  const ativos30 = all.filter((c) => c.ultimoPedido && c.ultimoPedido >= cutoff).length;

  const saudacao = (nome: string) => `Oi, ${nome.split(" ")[0]}! Aqui é do ${restaurant?.nome ?? "restaurante"}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Clientes" description="Quem compra com você, quanto gasta e quando voltou pela última vez." />

      <KpiGrid>
        <KpiCard label="Clientes" value={numero(all.length)} icon={Users} loading={customers.loading} />
        <KpiCard label="Recorrentes" value={numero(recorrentes)} icon={UserRound} loading={customers.loading} hint={all.length ? `${Math.round((recorrentes / all.length) * 100)}% da base` : undefined} />
        <KpiCard label="Ativos (30 dias)" value={numero(ativos30)} icon={CalendarDays} loading={customers.loading} />
        <KpiCard label="Total gasto" value={moeda(totalGasto)} icon={CircleDollarSign} loading={customers.loading} />
      </KpiGrid>

      <Panel
        title="Lista de clientes"
        actions={
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                pag.setPage(0);
              }}
              placeholder="Buscar por nome ou telefone"
              aria-label="Buscar clientes"
              className="pl-8"
            />
          </div>
        }
        bodyClassName="p-0"
      >
        {customers.loading ? (
          <div className="p-5">
            <TableSkeleton cols={5} rows={10} />
          </div>
        ) : !pag.total ? (
          <EmptyState icon={Users} title={q ? "Nenhum cliente encontrado" : "Nenhum cliente ainda"} description={q ? "Tente outro nome ou telefone." : "Os clientes aparecem aqui depois do primeiro pedido."} />
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHead label="Cliente" sortKey="nome" {...head} className="pl-4 sm:pl-5" />
                  <SortableHead label="Total gasto" sortKey="gasto" align="right" {...head} />
                  <SortableHead label="Pedidos" sortKey="pedidos" align="right" {...head} />
                  <SortableHead label="Ticket médio" sortKey="ticket" align="right" {...head} />
                  <SortableHead label="Último pedido" sortKey="ultimo" {...head} />
                  <TableHead className="pr-4 text-right sm:pr-5">WhatsApp</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pag.slice.map((c) => (
                  <TableRow key={c.id} className="cursor-pointer" onClick={() => setSelected(c.id)}>
                    <TableCell className="pl-4 sm:pl-5">
                      <button
                        type="button"
                        className="flex items-center gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(c.id);
                        }}
                        aria-label={`Ver perfil de ${c.nome}`}
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand">{iniciais(c.nome) || "?"}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{c.nome}</span>
                          <span className="block text-xs text-muted-foreground tabular">{telefone(c.telefone)}</span>
                        </span>
                      </button>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular">{moeda(c.totalGasto)}</TableCell>
                    <TableCell className="text-right tabular">{numero(c.totalPedidos)}</TableCell>
                    <TableCell className="text-right tabular">{moeda(c.ticketMedio)}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{c.ultimoPedido ? relativo(c.ultimoPedido) : "—"}</TableCell>
                    <TableCell className="pr-4 text-right sm:pr-5">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-emerald-600 hover:text-emerald-700"
                        aria-label={`Conversar com ${c.nome} no WhatsApp`}
                        onClick={(e) => e.stopPropagation()}
                        render={<a href={whatsappLink(c.telefone, saudacao(c.nome))} target="_blank" rel="noreferrer" />}
                      >
                        <MessageCircle />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination {...pag} />
          </>
        )}
      </Panel>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {selected && <CustomerProfile id={selected} saudacao={saudacao} />}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function CustomerProfile({ id, saudacao }: { id: string; saudacao: (nome: string) => string }) {
  const q = useQuery(() => getCustomer(id), [id]);
  if (q.loading)
    return (
      <div className="space-y-4 p-4">
        <SheetHeader className="p-0">
          <SheetTitle>Carregando cliente…</SheetTitle>
        </SheetHeader>
        <Skeleton className="h-14 w-2/3" />
        <div className="grid grid-cols-2 gap-3">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
        <Skeleton className="h-40" />
      </div>
    );
  if (!q.data)
    return (
      <SheetHeader>
        <SheetTitle>Cliente não encontrado</SheetTitle>
      </SheetHeader>
    );
  const { customer: c, orders } = q.data;
  return (
    <>
      <SheetHeader className="border-b">
        <div className="flex items-center gap-3 pr-8">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-soft text-base font-semibold text-brand">{iniciais(c.nome) || "?"}</span>
          <div className="min-w-0">
            <SheetTitle className="truncate text-lg">{c.nome}</SheetTitle>
            <SheetDescription className="tabular">{telefone(c.telefone)}</SheetDescription>
          </div>
        </div>
        <Button size="sm" variant="outline" className="mt-3 w-fit" render={<a href={whatsappLink(c.telefone, saudacao(c.nome))} target="_blank" rel="noreferrer" />}>
          <MessageCircle className="text-emerald-600" /> Chamar no WhatsApp
        </Button>
      </SheetHeader>

      <div className="space-y-6 px-4 pb-6">
        <div className="grid grid-cols-2 gap-3">
          <MiniKpi icon={CircleDollarSign} label="Total gasto" value={moeda(c.totalGasto)} />
          <MiniKpi icon={ShoppingBag} label="Pedidos" value={numero(c.totalPedidos)} />
          <MiniKpi icon={Receipt} label="Ticket médio" value={moeda(c.ticketMedio)} />
          <MiniKpi icon={CalendarDays} label="Cliente desde" value={c.primeiroPedido ? data(c.primeiroPedido) : "—"} />
        </div>

        <section aria-labelledby="enderecos">
          <h3 id="enderecos" className="mb-2 text-sm font-semibold">
            Endereços
          </h3>
          {c.enderecos.length ? (
            <ul className="grid gap-2">
              {c.enderecos.map((e, i) => (
                <li key={i} className="flex items-start gap-2 rounded-lg border p-3 text-sm">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span>
                    {enderecoLinha(e)}
                    <span className="block text-xs text-muted-foreground">
                      {e.cidade}/{e.uf}
                      {e.referencia ? ` · ${e.referencia}` : ""}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Só retirada ou mesa — nenhum endereço salvo.</p>
          )}
        </section>

        <section aria-labelledby="historico">
          <h3 id="historico" className="mb-2 text-sm font-semibold">
            Histórico de pedidos <span className="font-normal text-muted-foreground">({orders.length})</span>
          </h3>
          {orders.length ? (
            <ul className="divide-y rounded-lg border">
              {orders.slice(0, 50).map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tabular">#{o.numero}</span>
                      <OrderStatusBadge status={o.status} />
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{o.itens.map((it) => `${it.quantidade}× ${it.nome}`).join(", ")}</p>
                    <p className="text-xs text-muted-foreground">
                      {dataHora(o.criadoEm)} · {TIPO_LABEL[o.tipo]} · {METODO_LABEL[o.metodoPagamento]}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium tabular">{moeda(o.total)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhum pedido.</p>
          )}
        </section>
      </div>
    </>
  );
}

function MiniKpi({ icon: Icon, label, value }: { icon: typeof Receipt; label: string; value: string }) {
  return (
    <div className="rounded-xl border p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-lg font-semibold tabular">{value}</p>
    </div>
  );
}
