import { forbidden } from "../common/errors";
import type { AuthUser } from "./auth.decorators";

export const isAdmin = (u?: AuthUser) => u?.role === "admin";

/** dono só acessa o próprio restaurante → 403 */
export function assertOwns(user: AuthUser | undefined, restaurantId: string | null | undefined) {
  if (!user || user.role === "admin") return;
  if (!restaurantId || restaurantId !== user.restaurantId) throw forbidden();
}

/** restaurantId efetivo de uma consulta: dono sempre o dele; admin o pedido (ou todos) */
export function scopedRid(user: AuthUser | undefined, requested?: string): string | undefined {
  if (user?.role === "dono") {
    if (requested && requested !== user.restaurantId) throw forbidden();
    return user.restaurantId;
  }
  return requested;
}

/** admin ou dono do próprio restaurante (preview de cardápio não publicado, dados internos em rotas públicas) */
export const canSeeInternal = (u: AuthUser | undefined, restaurantId: string) => !!u && (u.role === "admin" || (u.role === "dono" && u.restaurantId === restaurantId));
