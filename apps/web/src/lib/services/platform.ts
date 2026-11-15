import { api, apiMaybe, seg } from "@/lib/api";
import { useCart } from "@/lib/store/cart";
import type { PlatformSettings, StatusAssinatura, Subscription } from "@/lib/types";

export { setRestaurantPlan } from "./restaurants";

/** público — preços efetivos por plano, taxa e dias de trial */
export async function getPlatformSettings(): Promise<PlatformSettings> {
  return api<PlatformSettings>("/platform/settings", { auth: false });
}

/** a API recalcula o `valor` das assinaturas pelos novos preços */
export async function updatePlatformSettings(patch: Partial<PlatformSettings>) {
  await api<unknown>("/admin/platform/settings", { method: "PATCH", body: patch });
}

export async function listSubscriptions(): Promise<Subscription[]> {
  return api<Subscription[]>("/admin/subscriptions");
}

export async function getSubscription(restaurantId: string): Promise<Subscription | undefined> {
  return apiMaybe<Subscription>(`/subscriptions/${seg(restaurantId)}`);
}

export async function setSubscriptionStatus(restaurantId: string, status: StatusAssinatura) {
  await api<unknown>(`/admin/subscriptions/${seg(restaurantId)}/status`, { method: "PATCH", body: { status } });
}

/** marca faturas atrasadas/abertas como pagas (baixa manual) */
export async function markInvoicesPaid(restaurantId: string) {
  await api<unknown>(`/admin/subscriptions/${seg(restaurantId)}/pay-invoices`, { method: "POST" });
}

/** "Restaurar dados de exemplo": a API refaz o seed; limpamos sacola/sessões locais e recarregamos */
export async function resetDemoData() {
  await api<unknown>("/admin/reset-demo", { method: "POST" });
  try {
    localStorage.removeItem("cardapio-cart");
    for (const k of Object.keys(localStorage)) if (k.startsWith("cardapio-sid")) localStorage.removeItem(k);
    document.cookie.split(";").forEach((c) => {
      const name = c.split("=")[0]?.trim();
      if (name?.startsWith("cp_sid")) document.cookie = `${name}=; max-age=0; path=/`;
    });
  } catch {
    /* noop */
  }
  useCart.setState({ carts: {} });
  if (typeof window !== "undefined") window.setTimeout(() => window.location.reload(), 600);
}
