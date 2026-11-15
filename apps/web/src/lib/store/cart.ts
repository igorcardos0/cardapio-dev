"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { OrderItemAddon } from "@/lib/types";

export interface CartItem {
  key: string; // productId + adicionais + obs
  productId: string;
  nome: string;
  imagemUrl?: string;
  precoBase: number;
  adicionais: OrderItemAddon[];
  observacao?: string;
  quantidade: number;
}

export const precoUnitario = (i: CartItem) => i.precoBase + i.adicionais.reduce((s, a) => s + a.preco, 0);
export const totalItem = (i: CartItem) => precoUnitario(i) * i.quantidade;

interface Cart {
  items: CartItem[];
  cupom?: string;
}

interface CartStore {
  carts: Record<string, Cart>;
  /** contador incrementado a cada add (para animar o badge) */
  bump: number;
  add: (restaurantId: string, item: Omit<CartItem, "key">) => void;
  setQty: (restaurantId: string, key: string, qtd: number) => void;
  remove: (restaurantId: string, key: string) => void;
  clear: (restaurantId: string) => void;
  setCupom: (restaurantId: string, cupom?: string) => void;
}

const itemKey = (i: Omit<CartItem, "key">) =>
  `${i.productId}|${i.adicionais.map((a) => `${a.grupo}:${a.nome}`).sort().join(",")}|${i.observacao ?? ""}`;

export const useCart = create<CartStore>()(
  persist(
    (set) => ({
      carts: {},
      bump: 0,
      add: (rid, item) =>
        set((s) => {
          const cart = s.carts[rid] ?? { items: [] };
          const key = itemKey(item);
          const exists = cart.items.find((i) => i.key === key);
          const items = exists
            ? cart.items.map((i) => (i.key === key ? { ...i, quantidade: i.quantidade + item.quantidade } : i))
            : [...cart.items, { ...item, key }];
          return { carts: { ...s.carts, [rid]: { ...cart, items } }, bump: s.bump + 1 };
        }),
      setQty: (rid, key, qtd) =>
        set((s) => {
          const cart = s.carts[rid];
          if (!cart) return s;
          const items = qtd <= 0 ? cart.items.filter((i) => i.key !== key) : cart.items.map((i) => (i.key === key ? { ...i, quantidade: qtd } : i));
          return { carts: { ...s.carts, [rid]: { ...cart, items } } };
        }),
      remove: (rid, key) =>
        set((s) => {
          const cart = s.carts[rid];
          if (!cart) return s;
          return { carts: { ...s.carts, [rid]: { ...cart, items: cart.items.filter((i) => i.key !== key) } } };
        }),
      clear: (rid) => set((s) => ({ carts: { ...s.carts, [rid]: { items: [] } } })),
      setCupom: (rid, cupom) =>
        set((s) => ({ carts: { ...s.carts, [rid]: { ...(s.carts[rid] ?? { items: [] }), cupom } } })),
    }),
    { name: "cardapio-cart", skipHydration: true, partialize: (s) => ({ carts: s.carts }) },
  ),
);

const EMPTY: CartItem[] = [];
/** hook de conveniência para a sacola de um restaurante */
export function useRestaurantCart(restaurantId: string | undefined) {
  const items = useCart((s) => (restaurantId ? s.carts[restaurantId]?.items ?? EMPTY : EMPTY));
  const cupom = useCart((s) => (restaurantId ? s.carts[restaurantId]?.cupom : undefined));
  const subtotal = items.reduce((s, i) => s + totalItem(i), 0);
  const quantidade = items.reduce((s, i) => s + i.quantidade, 0);
  return { items, cupom, subtotal, quantidade };
}
