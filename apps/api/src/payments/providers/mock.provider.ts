/** Provedor simulado (demonstração): Pix com copia-e-cola válido gerado localmente; confirmação via simulate-paid. */
import { hexId } from "@cardapio/shared/random";
import { pixCopiaECola } from "@cardapio/shared/pix";
import { CardCheckoutInput, CardCheckoutResult, PaymentProvider, PixInput, PixResult, ProviderError, ProviderPaymentInfo } from "./payment-provider";

export class MockProvider implements PaymentProvider {
  readonly id = "mock" as const;

  async createPix(i: PixInput): Promise<PixResult> {
    const txid = hexId(Math.random, 32);
    return {
      txid,
      copiaECola: pixCopiaECola(i.restaurant.pagamento.chavePix, i.valor, i.restaurant.nome, txid),
      expiraEm: i.expiraEm.toISOString(),
      status: "pendente",
    };
  }

  /** no mock o cartão é aprovado direto no checkout (sem redirecionamento) */
  async createCardCheckout(_: CardCheckoutInput): Promise<CardCheckoutResult> {
    throw new ProviderError("O provedor simulado não usa checkout externo");
  }

  async getStatus(): Promise<ProviderPaymentInfo | undefined> {
    return undefined;
  }
}
