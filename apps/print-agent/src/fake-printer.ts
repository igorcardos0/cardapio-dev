/** Impressora fake para o modo --teste: servidor TCP que grava cada impressão em .bin (bytes ESC/POS) e .txt (texto decodificado). */
import { mkdirSync, writeFileSync } from "node:fs";
import net from "node:net";
import { join } from "node:path";
import { decodificar, type CodePage } from "./escpos";

export function iniciarImpressoraFake(porta: number, pasta: string, cp: CodePage, log: (m: string) => void) {
  mkdirSync(pasta, { recursive: true });
  let n = 0;
  const server = net.createServer((sock) => {
    const partes: Buffer[] = [];
    sock.on("data", (d) => partes.push(typeof d === "string" ? Buffer.from(d) : d));
    sock.on("end", () => {
      const buf = Buffer.concat(partes);
      const nome = `impressao-${new Date().toISOString().replace(/[:.]/g, "-")}-${++n}`;
      writeFileSync(join(pasta, `${nome}.bin`), buf);
      writeFileSync(join(pasta, `${nome}.txt`), decodificar(buf, cp), "utf8");
      log(`[impressora fake] recebidos ${buf.length} bytes → ${join(pasta, nome)}.txt`);
    });
    sock.on("error", () => undefined);
  });
  return new Promise<net.Server>((resolve, reject) => {
    server.once("error", (e) => reject(new Error(`Não foi possível abrir a impressora fake na porta ${porta}: ${e.message}`)));
    server.listen(porta, "127.0.0.1", () => resolve(server));
  });
}
