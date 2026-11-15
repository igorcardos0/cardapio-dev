/** Utilidades brasileiras: CPF/CNPJ (máscara + dígitos verificadores), CEP (máscara + ViaCEP) */

const dig = (s: string) => s.replace(/\D/g, "");

export function maskCpf(v: string) {
  const d = dig(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function maskCnpj(v: string) {
  const d = dig(v).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d{1,2})$/, "$1-$2");
}

/** máscara automática: até 11 dígitos = CPF; acima = CNPJ */
export const maskDocumento = (v: string) => (dig(v).length > 11 ? maskCnpj(v) : maskCpf(v));
export const tipoDocumento = (v: string): "cpf" | "cnpj" => (dig(v).length > 11 ? "cnpj" : "cpf");

export function cpfValido(v: string) {
  const d = dig(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let soma = 0;
    for (let i = 0; i < len; i++) soma += Number(d[i]) * (len + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function cnpjValido(v: string) {
  const d = dig(v);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (len: number) => {
    const pesos = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = pesos.reduce((s, p, i) => s + p * Number(d[i]), 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

export const documentoValido = (v: string) => (dig(v).length > 11 ? cnpjValido(v) : cpfValido(v));

export const maskCep = (v: string) => dig(v).slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");

export interface CepInfo {
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  uf: string;
  complemento?: string;
}

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  complemento?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

/** busca no ViaCEP — `undefined` quando o CEP não existe ou o serviço está fora */
export async function buscarCep(cep: string, signal?: AbortSignal): Promise<CepInfo | undefined> {
  const d = dig(cep);
  if (d.length !== 8) return undefined;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`, { signal });
    if (!r.ok) return undefined;
    const j = (await r.json()) as ViaCepResponse;
    if (j.erro) return undefined;
    return { cep: maskCep(d), rua: j.logradouro ?? "", bairro: j.bairro ?? "", cidade: j.localidade ?? "", uf: (j.uf ?? "").toUpperCase(), complemento: j.complemento || undefined };
  } catch {
    return undefined;
  }
}

export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;
