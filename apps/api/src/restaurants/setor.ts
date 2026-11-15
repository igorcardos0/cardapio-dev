import type { SetorImpressao } from "@cardapio/shared/types";

const BAR = ["bebida", "milkshake", "smoothie", "cafés", "cafes", "drinks", "sucos", "vinhos", "cervejas"];
const BALCAO = ["sobremesa", "confeitaria", "pães", "paes", "sorvete", "doces"];

/** setor de produção sugerido pelo nome da categoria (Bebidas → bar; doces/padaria → balcão; resto = cozinha/undefined) */
export function setorPorCategoria(nome: string | undefined): SetorImpressao | undefined {
  const n = (nome ?? "").toLowerCase();
  if (!n || n.includes("pizza")) return undefined;
  if (BAR.some((k) => n.includes(k))) return "bar";
  if (BALCAO.some((k) => n.includes(k))) return "balcao";
  return undefined;
}
