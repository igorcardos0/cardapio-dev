import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR");
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

export const moeda = (v: number) => brl.format(Number.isFinite(v) ? v : 0);
export const numero = (v: number) => num.format(Math.round(v));
/** recebe fração (0.153 → 15,3%) */
export const percentual = (v: number) => pct.format(Number.isFinite(v) ? v : 0);

export const moedaCompacta = (v: number) =>
  v >= 1_000_000
    ? `R$ ${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`
    : v >= 10_000
      ? `R$ ${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`
      : moeda(v);

export const data = (d: string | Date | number) => format(new Date(d), "dd/MM/yyyy", { locale: ptBR });
export const dataHora = (d: string | Date | number) => format(new Date(d), "dd/MM/yyyy HH:mm", { locale: ptBR });
export const hora = (d: string | Date | number) => format(new Date(d), "HH:mm", { locale: ptBR });
export const dataCurta = (d: string | Date | number) => format(new Date(d), "dd MMM", { locale: ptBR });
export const relativo = (d: string | Date | number) =>
  formatDistanceToNow(new Date(d), { locale: ptBR, addSuffix: true });
export const fmt = (d: string | Date | number, pattern: string) => format(new Date(d), pattern, { locale: ptBR });

export const somenteDigitos = (s: string) => s.replace(/\D/g, "");

/** (19) 99876-5432 */
export function telefone(v: string) {
  const d = somenteDigitos(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const whatsappLink = (tel: string, texto?: string) => {
  const d = somenteDigitos(tel);
  const full = d.startsWith("55") ? d : `55${d}`;
  return `https://wa.me/${full}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
};

export const enderecoLinha = (e?: { rua: string; numero: string; bairro: string; complemento?: string }) =>
  e ? `${e.rua}, ${e.numero}${e.complemento ? ` – ${e.complemento}` : ""} · ${e.bairro}` : "";

export const mapsLink = (e: { rua: string; numero: string; bairro: string; cidade: string; uf: string }) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.rua}, ${e.numero} - ${e.bairro}, ${e.cidade} - ${e.uf}`)}`;

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter((w) => w.length > 2 || /^[A-Z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
