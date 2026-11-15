"use client";

import { useAuth } from "@/lib/store/auth";
import { getRestaurant } from "@/lib/services/restaurants";
import { useQuery } from "@/lib/services/use-query";

/** Restaurante do painel (sessão do dono ou admin impersonando) */
export function useCurrentRestaurant() {
  const restaurantId = useAuth((s) => s.session?.restaurantId);
  const q = useQuery(() => getRestaurant(restaurantId!), [restaurantId], { enabled: !!restaurantId });
  return { restaurantId, restaurant: q.data, loading: q.loading || !restaurantId, refetch: q.refetch };
}
