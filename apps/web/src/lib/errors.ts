import type { PlanoId, Recurso } from "@cardapio/shared/plans";

/** Erro HTTP da API: `{ statusCode, message, code? }` */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type CheckoutErrorCode = "recusado" | "fechado" | "fora_area" | "minimo" | "invalido" | "pausado";
const CHECKOUT_CODES: readonly string[] = ["recusado", "fechado", "fora_area", "minimo", "invalido", "pausado"];
export const isCheckoutCode = (c: unknown): c is CheckoutErrorCode => typeof c === "string" && CHECKOUT_CODES.includes(c);

/** Checkout recusado pela API (422) */
export class CheckoutError extends Error {
  constructor(
    message: string,
    public code: CheckoutErrorCode,
  ) {
    super(message);
    this.name = "CheckoutError";
  }
}

/** Recurso fora do plano do restaurante (402) */
export class PlanoBloqueadoError extends ApiError {
  constructor(
    message: string,
    public recurso: Recurso,
    public planoMinimo: PlanoId,
  ) {
    super(message, 402, "plano");
    this.name = "PlanoBloqueadoError";
  }
}

export const isPlanoBloqueado = (e: unknown): e is PlanoBloqueadoError => e instanceof PlanoBloqueadoError;
