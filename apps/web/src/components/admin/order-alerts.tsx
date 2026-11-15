"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { playBeep } from "@/components/shared/live-orders";
import { useQuery } from "@/lib/services/use-query";
import { listOrders } from "@/lib/services/orders";
import { moeda } from "@/lib/format";

/**
 * Aviso de pedido novo no admin (toast + bipe). Os pedidos ao vivo são criados pela API
 * (SIMULATE_LIVE_ORDERS) ou por clientes reais e chegam pelo SSE, que refaz esta consulta.
 */
export function AdminOrderAlerts() {
  const router = useRouter();
  const { data } = useQuery(() => listOrders({ status: ["novo", "aguardando_pagamento"], limit: 30 }), []);
  const seen = useRef<Set<string> | null>(null);
  const routerRef = useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });

  useEffect(() => {
    if (!data) return;
    if (!seen.current) {
      seen.current = new Set(data.map((o) => o.id));
      return;
    }
    const fresh = data.filter((o) => !seen.current!.has(o.id) && o.status === "novo" && Date.now() - new Date(o.criadoEm).getTime() < 10 * 60_000);
    for (const o of data) seen.current.add(o.id);
    if (!fresh.length) return;
    playBeep();
    for (const o of fresh.slice(0, 3))
      toast.success(`Novo pedido #${o.numero}`, {
        description: `${o.cliente.nome} · ${moeda(o.total)} · ${o.itens.length} ${o.itens.length > 1 ? "itens" : "item"}`,
        action: { label: "Ver", onClick: () => routerRef.current.push(`/admin/pedidos?busca=${o.numero}`) },
      });
  }, [data]);

  return null;
}
