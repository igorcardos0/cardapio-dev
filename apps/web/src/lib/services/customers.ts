import { api, apiMaybe, seg } from "@/lib/api";
import type { Customer, Order } from "@/lib/types";

/** ordenados por total gasto */
export async function listCustomers(restaurantId: string): Promise<Customer[]> {
  return api<Customer[]>(`/restaurants/${seg(restaurantId)}/customers`);
}

export async function getCustomer(id: string): Promise<{ customer: Customer; orders: Order[] } | undefined> {
  return apiMaybe<{ customer: Customer; orders: Order[] }>(`/customers/${seg(id)}`);
}
