"use client";

import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { impressaoDe } from "@cardapio/shared/defaults";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { imprimirPedidoNavegador } from "@/lib/print/comanda";
import { getOrder, listOrders, ORDER_STATUS_EVENT, type OrderStatusEventDetail } from "@/lib/services/orders";
import { useQuery } from "@/lib/services/use-query";
import type { Order, Restaurant } from "@/lib/types";

// ---------------------------------------------------------------------------
// controle "imprime uma vez por pedido" (localStorage, compartilhado entre abas)
// ---------------------------------------------------------------------------
const KEY = (rid: string) => `cardapio-impressos:${rid}`;
const RETER_MS = 3 * 24 * 60 * 60_000;
const memoria = new Set<string>();

function lerImpressos(rid: string): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(KEY(rid));
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** marca o pedido como impresso; devolve false se outra instância/aba já imprimiu */
export function reservarImpressao(rid: string, orderId: string): boolean {
  const k = `${rid}:${orderId}`;
  if (memoria.has(k)) return false;
  const mapa = lerImpressos(rid);
  if (mapa[orderId]) {
    memoria.add(k);
    return false;
  }
  memoria.add(k);
  const agora = Date.now();
  mapa[orderId] = agora;
  for (const [id, t] of Object.entries(mapa)) if (agora - t > RETER_MS) delete mapa[id];
  try {
    window.localStorage.setItem(KEY(rid), JSON.stringify(mapa));
  } catch {
    /* armazenamento indisponível: fica só a memória desta aba */
  }
  return true;
}

async function imprimir(order: Order, restaurant: Restaurant) {
  if (!reservarImpressao(restaurant.id, order.id)) return;
  toast.message(`Imprimindo pedido #${order.numero}`);
  try {
    await imprimirPedidoNavegador(order, restaurant);
  } catch {
    toast.error(`Não foi possível imprimir o pedido #${order.numero}`);
  }
}

/**
 * Impressão automática pelo navegador (modo "navegador" em Integrações → Impressora).
 * - `ao_receber`: imprime cada pedido que entra como "novo" depois que o painel abriu (pedido confirmado ou Pix aprovado)
 * - `ao_aceitar`: imprime quando ESTE painel muda o pedido para "em_preparo"
 * Cada pedido sai uma vez (controle em localStorage). No modo "agente" quem imprime é a API + agente local.
 */
export function useAutoPrint() {
  const { restaurantId, restaurant } = useCurrentRestaurant();
  const cfg = restaurant ? impressaoDe(restaurant) : undefined;
  const ativo = cfg?.modo === "navegador" ? cfg.automatico : "nunca";
  const restRef = useRef(restaurant);
  useEffect(() => {
    restRef.current = restaurant;
  });

  // ---- ao receber ----
  const novos = useQuery(() => listOrders({ restaurantId, status: "novo", limit: 50 }), [restaurantId, ativo], { enabled: !!restaurantId && ativo === "ao_receber" });
  const base = useRef<{ key: string; ids: Set<string> } | undefined>(undefined);
  useEffect(() => {
    const r = restRef.current;
    if (ativo !== "ao_receber" || !novos.data || !r || !restaurantId) return;
    const key = `${restaurantId}:${ativo}`;
    if (base.current?.key !== key) {
      // primeira leitura: o que já estava na fila não é reimpresso
      base.current = { key, ids: new Set(novos.data.map((o) => o.id)) };
      return;
    }
    const vistos = base.current.ids;
    // mais antigo primeiro
    const chegaram = novos.data.filter((o) => !vistos.has(o.id)).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
    for (const o of chegaram) {
      vistos.add(o.id);
      void imprimir(o, r);
    }
  }, [novos.data, ativo, restaurantId]);

  // ---- ao aceitar ----
  useEffect(() => {
    if (ativo !== "ao_aceitar") return;
    const onStatus = (e: Event) => {
      const { orderId, status, order } = (e as CustomEvent<OrderStatusEventDetail>).detail;
      const r = restRef.current;
      if (status !== "em_preparo" || !r) return;
      void (async () => {
        const o = order?.itens ? order : (await getOrder(orderId).catch(() => undefined))?.order;
        if (o && o.restaurantId === r.id) await imprimir(o, r);
      })();
    };
    window.addEventListener(ORDER_STATUS_EVENT, onStatus);
    return () => window.removeEventListener(ORDER_STATUS_EVENT, onStatus);
  }, [ativo]);
}

/** monte uma vez no painel (ex.: no PanelShell). Não renderiza nada. */
export function AutoPrint() {
  useAutoPrint();
  return null;
}
