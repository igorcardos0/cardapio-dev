/**
 * Linhas da comanda → bytes ESC/POS.
 * Acentos: code page PC860 (português) ou PC850 (multilíngue); o que não existir na tabela é transliterado
 * (á → a, emoji → removido), então nunca sai lixo na impressão.
 */

export interface Linha {
  texto: string;
  destaque?: boolean;
  grande?: boolean;
}

export type CodePage = "cp860" | "cp850" | "ascii";

const ESC = 0x1b;
const GS = 0x1d;

// PC860 (Português) — ESC t 3
const CP860: Record<string, number> = {
  Ç: 0x80, ü: 0x81, é: 0x82, â: 0x83, ã: 0x84, à: 0x85, Á: 0x86, ç: 0x87, ê: 0x88, Ê: 0x89, è: 0x8a, Í: 0x8b, Ô: 0x8c, ì: 0x8d, Ã: 0x8e, Â: 0x8f,
  É: 0x90, À: 0x91, È: 0x92, ô: 0x93, õ: 0x94, ò: 0x95, Ú: 0x96, ù: 0x97, Ì: 0x98, Õ: 0x99, Ü: 0x9a, "¢": 0x9b, "£": 0x9c, Ù: 0x9d, Ó: 0x9f,
  á: 0xa0, í: 0xa1, ó: 0xa2, ú: 0xa3, ñ: 0xa4, Ñ: 0xa5, ª: 0xa6, º: 0xa7, "¿": 0xa8, Ò: 0xa9, "½": 0xab, "¼": 0xac, "¡": 0xad, "«": 0xae, "»": 0xaf,
  "°": 0xf8, "·": 0xfa,
};

// PC850 (Multilíngue Latin-1) — ESC t 2
const CP850: Record<string, number> = {
  Ç: 0x80, ü: 0x81, é: 0x82, â: 0x83, ä: 0x84, à: 0x85, å: 0x86, ç: 0x87, ê: 0x88, ë: 0x89, è: 0x8a, ï: 0x8b, î: 0x8c, ì: 0x8d, Ä: 0x8e, Å: 0x8f,
  É: 0x90, ô: 0x93, ö: 0x94, ò: 0x95, û: 0x96, ù: 0x97, Ö: 0x99, Ü: 0x9a, "£": 0x9c, á: 0xa0, í: 0xa1, ó: 0xa2, ú: 0xa3, ñ: 0xa4, Ñ: 0xa5,
  ª: 0xa6, º: 0xa7, "¿": 0xa8, "½": 0xab, "¼": 0xac, "¡": 0xad, "«": 0xae, "»": 0xaf, Á: 0xb5, Â: 0xb6, À: 0xb7, ã: 0xc6, Ã: 0xc7, Ê: 0xd2,
  Ë: 0xd3, È: 0xd4, Í: 0xd6, Î: 0xd7, Ï: 0xd8, Ì: 0xde, Ó: 0xe0, Ô: 0xe2, Ò: 0xe3, õ: 0xe4, Õ: 0xe5, Ú: 0xe9, Û: 0xea, Ù: 0xeb, "°": 0xf8, "·": 0xfa,
};

const TABELAS: Record<Exclude<CodePage, "ascii">, { mapa: Record<string, number>; n: number }> = {
  cp860: { mapa: CP860, n: 3 },
  cp850: { mapa: CP850, n: 2 },
};

/** substitutos ASCII para símbolos comuns */
const SUBST: Record<string, string> = { "–": "-", "—": "-", "‘": "'", "’": "'", "“": '"', "”": '"', "…": "...", "•": "*", "×": "x", "€": "EUR", " ": " " };

/** transliteração segura: tira acentos e qualquer coisa fora do ASCII imprimível */
export function transliterar(c: string) {
  if (SUBST[c] !== undefined) return SUBST[c]!;
  const base = c.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return /^[\x20-\x7e]*$/.test(base) ? base : "";
}

export function encodeTexto(texto: string, cp: CodePage): number[] {
  const tabela = cp === "ascii" ? undefined : TABELAS[cp].mapa;
  const out: number[] = [];
  for (const ch of texto.normalize("NFC")) {
    const code = ch.codePointAt(0)!;
    if (code >= 0x20 && code <= 0x7e) out.push(code);
    else if (tabela && tabela[ch] !== undefined) out.push(tabela[ch]!);
    else for (const t of transliterar(ch)) out.push(t.charCodeAt(0));
  }
  return out;
}

export interface EscPosOpcoes {
  codepage: CodePage;
  /** linhas em branco antes do corte */
  avanco?: number;
  cortar?: boolean;
}

/** monta o documento ESC/POS completo (init → code page → linhas → avanço → corte) */
export function escpos(linhas: Linha[], o: EscPosOpcoes): Buffer {
  const b: number[] = [ESC, 0x40]; // ESC @ — inicializa
  if (o.codepage !== "ascii") b.push(ESC, 0x74, TABELAS[o.codepage].n); // ESC t n — code page
  for (const l of linhas) {
    if (l.destaque || l.grande) b.push(ESC, 0x45, 1); // ESC E 1 — negrito
    // GS ! 0x01 = altura dupla (mantém a largura: as colunas da comanda continuam alinhadas)
    if (l.grande) b.push(GS, 0x21, 0x01);
    b.push(...encodeTexto(l.texto.replace(/\s+$/, ""), o.codepage), 0x0a);
    if (l.grande) b.push(GS, 0x21, 0x00);
    if (l.destaque || l.grande) b.push(ESC, 0x45, 0);
  }
  for (let i = 0; i < (o.avanco ?? 4); i++) b.push(0x0a);
  if (o.cortar !== false) b.push(GS, 0x56, 0x42, 0x00); // GS V 66 0 — corte parcial
  return Buffer.from(b);
}

/** texto puro (para Out-Printer do Windows e para conferência no modo teste) */
export function textoPuro(linhas: Linha[]) {
  return linhas.map((l) => l.texto.replace(/\s+$/, "")).join("\r\n") + "\r\n";
}

/** decodifica um fluxo ESC/POS (conferência do modo --teste): remove comandos e converte a code page */
export function decodificar(buf: Buffer, cp: CodePage = "cp860") {
  const inversa = new Map<number, string>();
  if (cp !== "ascii") for (const [k, v] of Object.entries(TABELAS[cp].mapa)) inversa.set(v, k);
  let s = "";
  for (let i = 0; i < buf.length; i++) {
    const c = buf[i]!;
    if (c === ESC) {
      const cmd = buf[i + 1];
      if (cmd === 0x74 && buf[i + 2] !== undefined) {
        const n = buf[i + 2];
        if (n === 2) cp = "cp850";
        else if (n === 3) cp = "cp860";
        inversa.clear();
        if (cp !== "ascii") for (const [k, v] of Object.entries(TABELAS[cp].mapa)) inversa.set(v, k);
      }
      i += cmd === 0x40 ? 1 : 2;
      continue;
    }
    if (c === GS) {
      i += buf[i + 1] === 0x56 ? 3 : 2;
      s += buf[i - 2] === 0x56 ? "\n--------8<-------- (corte)\n" : "";
      continue;
    }
    if (c === 0x0a) s += "\n";
    else if (c >= 0x20 && c <= 0x7e) s += String.fromCharCode(c);
    else s += inversa.get(c) ?? "?";
  }
  return s;
}
