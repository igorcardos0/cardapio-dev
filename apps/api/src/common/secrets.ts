/** Segredos por restaurante — coluna `restaurants.segredos`, SÓ servidor (nunca vai para resposta). */
import { createHash, randomBytes } from "node:crypto";

export interface Segredos {
  mercadopagoAccessToken?: string;
  metaToken?: string;
  evolutionApiKey?: string;
  /** sha256 (hex) do token do agente de impressão */
  agenteTokenHash?: string;
}

export const segredosDe = (row: { segredos?: unknown } | null | undefined): Segredos =>
  row?.segredos && typeof row.segredos === "object" ? (row.segredos as Segredos) : {};

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** token aleatório (base64url) com prefixo legível */
export const randomToken = (prefix = "", bytes = 32) => prefix + randomBytes(bytes).toString("base64url");

/** senha temporária forte: 14 caracteres com maiúscula, minúscula, número e símbolo (sem caracteres ambíguos) */
export function senhaTemporaria(len = 14) {
  const grupos = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%&*?"];
  const todos = grupos.join("");
  const pick = (s: string) => s[randomBytes(1)[0]! % s.length]!;
  const chars = grupos.map(pick);
  while (chars.length < len) chars.push(pick(todos));
  // embaralha (Fisher–Yates com bytes aleatórios)
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomBytes(1)[0]! % (i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}
