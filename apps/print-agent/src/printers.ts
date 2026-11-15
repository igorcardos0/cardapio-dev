/** Saídas de impressão: rede (TCP 9100, ESC/POS) e Windows (RAW via compartilhamento ou texto via PowerShell). */
import { execFile } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

export interface Impressora {
  id: string;
  nome: string;
  destino: "rede" | "windows";
  endereco: string;
  setores: string[];
  ativa: boolean;
}

/** "192.168.0.50", "192.168.0.50:9100" ou "tcp://192.168.0.50:9100" */
export function parseHostPorta(endereco: string, portaPadrao = 9100) {
  const e = endereco.trim().replace(/^tcp:\/\//i, "");
  const m = e.match(/^\[?([^\]]+?)\]?(?::(\d+))?$/);
  if (!m || !m[1]) throw new Error(`Endereço de impressora inválido: "${endereco}" (use IP:porta, ex.: 192.168.0.50:9100)`);
  return { host: m[1], porta: m[2] ? Number(m[2]) : portaPadrao };
}

/** envia os bytes por um socket TCP direto (impressoras térmicas em rede escutam na 9100) */
export function enviarRede(endereco: string, dados: Buffer, timeoutMs = 10_000): Promise<void> {
  const { host, porta } = parseHostPorta(endereco);
  return new Promise((resolve, reject) => {
    const sock = net.createConnection({ host, port: porta });
    let fim = false;
    const terminar = (err?: Error) => {
      if (fim) return;
      fim = true;
      sock.destroy();
      if (err) reject(err);
      else resolve();
    };
    sock.setTimeout(timeoutMs, () => terminar(new Error(`Tempo esgotado falando com ${host}:${porta} (impressora ligada e na mesma rede?)`)));
    sock.on("error", (e) => terminar(new Error(`Falha na conexão com ${host}:${porta}: ${e.message}`)));
    sock.on("connect", () => {
      sock.write(dados, (err) => {
        if (err) return terminar(err);
        sock.end();
      });
    });
    sock.on("close", () => terminar());
  });
}

function run(cmd: string, args: string[]) {
  return new Promise<void>((resolve, reject) => {
    execFile(cmd, args, { windowsHide: true, timeout: 30_000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(`${(stderr || stdout || err.message).toString().trim()}`));
      else resolve();
    });
  });
}

/**
 * Windows RAW: grava o ESC/POS num arquivo e copia para a impressora compartilhada
 * (`copy /b arquivo "\\localhost\NomeCompartilhado"`). `endereco` = nome do compartilhamento ou caminho \\host\fila.
 */
export async function enviarWindowsRaw(endereco: string, dados: Buffer) {
  if (process.platform !== "win32") throw new Error("Destino 'windows' só funciona com o agente rodando no Windows");
  const destino = endereco.startsWith("\\\\") ? endereco : `\\\\localhost\\${endereco}`;
  const dir = mkdtempSync(join(tmpdir(), "cardapio-print-"));
  const arquivo = join(dir, "comanda.bin");
  try {
    writeFileSync(arquivo, dados);
    await run("cmd.exe", ["/d", "/c", "copy", "/b", arquivo, destino]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Windows texto: PowerShell Out-Printer (qualquer impressora instalada, sem ESC/POS: sem negrito/corte) */
export async function enviarWindowsTexto(nomeImpressora: string, texto: string) {
  if (process.platform !== "win32") throw new Error("Destino 'windows' só funciona com o agente rodando no Windows");
  const dir = mkdtempSync(join(tmpdir(), "cardapio-print-"));
  const arquivo = join(dir, "comanda.txt");
  try {
    writeFileSync(arquivo, "\ufeff" + texto, "utf8");
    const nome = nomeImpressora.replace(/'/g, "''");
    const arq = arquivo.replace(/'/g, "''");
    await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `Get-Content -LiteralPath '${arq}' -Encoding UTF8 | Out-Printer -Name '${nome}'`]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
