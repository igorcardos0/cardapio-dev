/** Utilitários de cartão (mock) — detecção de bandeira, máscara e números de teste */
export type Bandeira = "Visa" | "Mastercard" | "Elo" | "Amex" | "Hipercard" | "Desconhecida";

export function detectBandeira(numero: string): Bandeira {
  const n = numero.replace(/\D/g, "");
  if (/^(4011|4312|4389|4514|4576|5041|5066|5067|509|6277|6362|6363|650|6516|6550)/.test(n)) return "Elo";
  if (/^(606282|3841)/.test(n)) return "Hipercard";
  if (/^3[47]/.test(n)) return "Amex";
  if (/^4/.test(n)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(n)) return "Mastercard";
  return "Desconhecida";
}

export function maskCard(v: string) {
  const n = v.replace(/\D/g, "").slice(0, 16);
  return n.replace(/(\d{4})(?=\d)/g, "$1 ");
}

export function maskValidade(v: string) {
  const n = v.replace(/\D/g, "").slice(0, 4);
  return n.length > 2 ? `${n.slice(0, 2)}/${n.slice(2)}` : n;
}

/** Números de teste: termina em 0002 → recusado; qualquer outro com 13–16 dígitos → aprovado */
export const CARTAO_TESTE_APROVADO = "4111 1111 1111 1111";
export const CARTAO_TESTE_RECUSADO = "4000 0000 0000 0002";

export const isDeclinedTestCard = (numero: string) => numero.replace(/\D/g, "").endsWith("0002");
