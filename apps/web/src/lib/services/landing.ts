import { api, seg } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import type { LandingPage, Restaurant } from "@/lib/types";

/** recurso "landing" do plano (402 → PlanoBloqueadoError) */
export async function getLanding(restaurantId: string): Promise<LandingPage | undefined> {
  try {
    return await api<LandingPage>(`/restaurants/${seg(restaurantId)}/landing`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return undefined;
    throw e;
  }
}

export async function getLandingBySlug(slug: string): Promise<{ restaurant: Restaurant; landing: LandingPage } | undefined> {
  try {
    return await api<{ restaurant: Restaurant; landing: LandingPage }>(`/public/landing/${seg(slug)}`, { auth: false });
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 402)) return undefined;
    throw e;
  }
}

export async function updateLanding(restaurantId: string, patch: Partial<Omit<LandingPage, "restaurantId">>): Promise<LandingPage> {
  return api<LandingPage>(`/restaurants/${seg(restaurantId)}/landing`, { method: "PATCH", body: patch });
}
