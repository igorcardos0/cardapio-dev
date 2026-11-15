"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { moeda } from "@/lib/format";
import { validateCoupon, type CouponValidation } from "@/lib/services/products";
import { useQuery } from "@/lib/services/use-query";
import { useCart, useRestaurantCart } from "@/lib/store/cart";
import type { LandingPage, Tema } from "@/lib/types";

// ---------------------------------------------------------------------------
// media query (SSR = false)
// ---------------------------------------------------------------------------
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useIsDesktop = () => useMediaQuery("(min-width: 1024px)");

// ---------------------------------------------------------------------------
// hidratação da sacola (zustand persist com skipHydration)
// ---------------------------------------------------------------------------
export function useCartHydrated() {
  return useSyncExternalStore(
    (cb) => useCart.persist.onFinishHydration(cb),
    () => useCart.persist.hasHydrated(),
    () => false,
  );
}

// ---------------------------------------------------------------------------
// modo preview (iframe do editor do painel)
// ---------------------------------------------------------------------------
export interface PreviewOverrides {
  /** nome exibido (editor de aparência) */
  nome?: string;
  tema?: Tema;
  logoUrl?: string;
  capaUrl?: string;
  landing?: Partial<LandingPage>;
}

function isPreviewMessage(d: unknown): d is PreviewOverrides & { type: "cardapio-preview" } {
  return typeof d === "object" && d !== null && (d as { type?: unknown }).type === "cardapio-preview";
}

const noopSubscribe = () => () => {};

/** `?preview=1`: sem tracking e com overrides recebidos via postMessage (mesma origem) */
export function usePreviewMode() {
  const preview = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get("preview") === "1",
    () => false,
  );
  const [overrides, setOverrides] = useState<PreviewOverrides>({});

  useEffect(() => {
    if (!preview) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (!isPreviewMessage(e.data)) return;
      const { tema, logoUrl, capaUrl, landing, nome } = e.data;
      setOverrides((prev) => ({
        nome: nome ?? prev.nome,
        tema: tema ?? prev.tema,
        logoUrl: logoUrl ?? prev.logoUrl,
        capaUrl: capaUrl ?? prev.capaUrl,
        landing: landing ? { ...prev.landing, ...landing } : prev.landing,
      }));
    };
    window.addEventListener("message", onMsg);
    // avisa o editor que o frame está pronto para receber o estado atual
    if (window.parent !== window) window.parent.postMessage({ type: "cardapio-preview-ready" }, window.location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, [preview]);

  return { preview, overrides };
}

// ---------------------------------------------------------------------------
// resumo da sacola com cupom validado de forma reativa
// ---------------------------------------------------------------------------
export function useCartSummary(restaurantId: string | undefined) {
  const cart = useRestaurantCart(restaurantId);
  const { cupom, subtotal } = cart;
  // valida o cupom (existência, validade, limite) só quando o código muda; mínimo e valor são calculados aqui (sem piscar)
  const { data: base } = useQuery(
    () => (restaurantId && cupom ? validateCoupon(restaurantId, cupom, Number.MAX_SAFE_INTEGER) : Promise.resolve(undefined)),
    [restaurantId, cupom],
  );
  let cupomInfo: CouponValidation | undefined = base;
  if (base?.ok && base.coupon) {
    const c = base.coupon;
    cupomInfo =
      subtotal < c.minimo
        ? { ok: false, desconto: 0, erro: `Pedido mínimo para este cupom: ${moeda(c.minimo)}` }
        : { ok: true, coupon: c, desconto: Math.round((c.tipo === "percentual" ? (subtotal * c.valor) / 100 : Math.min(c.valor, subtotal)) * 100) / 100 };
  }
  const desconto = cupomInfo?.ok ? cupomInfo.desconto : 0;
  return { ...cart, cupomInfo, desconto, totalSemEntrega: Math.max(0, subtotal - desconto) };
}

/** contador `bump` da sacola (para reanimar o badge) */
export const useCartBump = () => useCart((s) => s.bump);
