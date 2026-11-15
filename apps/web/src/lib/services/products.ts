import { api, apiMaybe, seg } from "@/lib/api";
import type { Category, Coupon, DeliveryZone, Product } from "@/lib/types";

// ---- categorias ------------------------------------------------------------
export async function listCategories(restaurantId: string): Promise<Category[]> {
  return api<Category[]>(`/restaurants/${seg(restaurantId)}/categories`);
}

export async function saveCategory(c: Omit<Category, "id" | "ordem"> & { id?: string; ordem?: number }): Promise<Category> {
  return api<Category>("/categories", { method: "POST", body: c });
}

/** apaga também os produtos da categoria */
export async function deleteCategory(id: string) {
  await api<unknown>(`/categories/${seg(id)}`, { method: "DELETE" });
}

export async function reorderCategories(restaurantId: string, orderedIds: string[]) {
  await api<unknown>(`/restaurants/${seg(restaurantId)}/categories/order`, { method: "PUT", body: { ids: orderedIds } });
}

// ---- produtos --------------------------------------------------------------
export async function listProducts(restaurantId: string): Promise<Product[]> {
  return api<Product[]>(`/restaurants/${seg(restaurantId)}/products`);
}

export async function getProduct(id: string): Promise<Product | undefined> {
  return apiMaybe<Product>(`/products/${seg(id)}`);
}

export async function saveProduct(p: Omit<Product, "id" | "ordem"> & { id?: string; ordem?: number }): Promise<Product> {
  return api<Product>("/products", { method: "POST", body: p });
}

export async function deleteProduct(id: string) {
  await api<unknown>(`/products/${seg(id)}`, { method: "DELETE" });
}

export async function duplicateProduct(id: string): Promise<Product> {
  return api<Product>(`/products/${seg(id)}/duplicate`, { method: "POST" });
}

export async function setProductAvailability(id: string, disponivel: boolean) {
  await api<unknown>(`/products/${seg(id)}/availability`, { method: "PATCH", body: { disponivel } });
}

/** reordena (e move para a categoria) os produtos informados */
export async function reorderProducts(categoryId: string, orderedIds: string[]) {
  await api<unknown>(`/categories/${seg(categoryId)}/products/order`, { method: "PUT", body: { ids: orderedIds } });
}

// ---- zonas de entrega ------------------------------------------------------
export async function listZones(restaurantId: string): Promise<DeliveryZone[]> {
  return api<DeliveryZone[]>(`/restaurants/${seg(restaurantId)}/zones`);
}

export async function saveZone(z: Omit<DeliveryZone, "id"> & { id?: string }): Promise<DeliveryZone> {
  return api<DeliveryZone>("/zones", { method: "POST", body: z });
}

export async function deleteZone(id: string) {
  await api<unknown>(`/zones/${seg(id)}`, { method: "DELETE" });
}

// ---- cupons ----------------------------------------------------------------
export async function listCoupons(restaurantId: string): Promise<Coupon[]> {
  return api<Coupon[]>(`/restaurants/${seg(restaurantId)}/coupons`);
}

/** upsert: a API preserva usos e receita gerada */
export async function saveCoupon(c: Omit<Coupon, "id" | "usos" | "receitaGerada"> & { id?: string; usos?: number; receitaGerada?: number }): Promise<Coupon> {
  return api<Coupon>("/coupons", { method: "POST", body: c });
}

export async function deleteCoupon(id: string) {
  await api<unknown>(`/coupons/${seg(id)}`, { method: "DELETE" });
}

export interface CouponValidation {
  ok: boolean;
  coupon?: Coupon;
  desconto: number;
  erro?: string;
}

export async function validateCoupon(restaurantId: string, codigo: string, subtotal: number): Promise<CouponValidation> {
  return api<CouponValidation>("/public/coupons/validate", { method: "POST", body: { restaurantId, codigo, subtotal }, auth: false, silent: true });
}
