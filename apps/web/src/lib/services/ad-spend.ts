import { api, seg } from "@/lib/api";
import type { AdSpend } from "@/lib/types";

/** Premium (roi_campanhas): investimento em mídia por campanha */
export async function listAdSpend(restaurantId: string): Promise<AdSpend[]> {
  return api<AdSpend[]>(`/restaurants/${seg(restaurantId)}/ad-spend`);
}

/** upsert (sem `id` cria) */
export async function saveAdSpend(a: Omit<AdSpend, "id"> & { id?: string }): Promise<AdSpend> {
  return api<AdSpend>("/ad-spend", { method: "POST", body: a });
}

export async function deleteAdSpend(id: string) {
  await api<unknown>(`/ad-spend/${seg(id)}`, { method: "DELETE" });
}

export const PLATAFORMA_LABEL: Record<AdSpend["plataforma"], string> = {
  meta: "Meta (Instagram/Facebook)",
  google: "Google Ads",
  tiktok: "TikTok Ads",
  outro: "Outro",
};
