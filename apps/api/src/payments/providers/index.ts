import type { Restaurant } from "@cardapio/shared/types";
import type { Segredos } from "../../common/secrets";
import { MockProvider } from "./mock.provider";
import { MercadoPagoProvider } from "./mercadopago.provider";
import type { PaymentProvider } from "./payment-provider";

export * from "./payment-provider";
export { MockProvider } from "./mock.provider";
export { MercadoPagoProvider, paymentInfo, statusMercadoPago } from "./mercadopago.provider";

/** provedor configurado no restaurante; `undefined` = Mercado Pago escolhido mas sem access token */
export function providerFor(r: Pick<Restaurant, "pagamento">, s: Segredos): PaymentProvider | undefined {
  if ((r.pagamento?.provedor ?? "mock") !== "mercadopago") return new MockProvider();
  if (!s.mercadopagoAccessToken) return undefined;
  return new MercadoPagoProvider(s.mercadopagoAccessToken, !!r.pagamento.mercadopago?.teste);
}

export function mercadoPagoFor(r: Pick<Restaurant, "pagamento">, s: Segredos) {
  return s.mercadopagoAccessToken ? new MercadoPagoProvider(s.mercadopagoAccessToken, !!r.pagamento?.mercadopago?.teste) : undefined;
}
