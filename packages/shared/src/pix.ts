import { slugify } from "./format";

function crc16(payload: string) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

const f = (id: string, v: string) => `${id}${v.length.toString().padStart(2, "0")}${v}`;

/** Payload "Pix copia e cola" no formato EMV (fake, mas com CRC válido) */
export function pixCopiaECola(chave: string, valor: number, nome: string, txid: string) {
  const merchant = f("00", "br.gov.bcb.pix") + f("01", chave);
  const nomeLimpo = slugify(nome).replace(/-/g, " ").toUpperCase().slice(0, 25) || "RESTAURANTE";
  const base =
    f("00", "01") +
    f("26", merchant) +
    f("52", "0000") +
    f("53", "986") +
    f("54", valor.toFixed(2)) +
    f("58", "BR") +
    f("59", nomeLimpo) +
    f("60", "INDAIATUBA") +
    f("62", f("05", txid.slice(0, 25))) +
    "6304";
  return base + crc16(base);
}

export const e2eIdFrom = (txid: string, when: number) => {
  const d = new Date(when);
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
  return `E18236120${stamp}${txid.slice(0, 11)}`.toUpperCase();
};
