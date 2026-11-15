#!/usr/bin/env node
/**
 * Agente de impressão do Cardápio Pro.
 *  1. GET /agent/me (mostra restaurante e impressoras)
 *  2. a cada POLL_MS: GET /agent/jobs → imprime cada trabalho → POST /agent/jobs/:id/done {ok, erro?}
 *
 * Config: agent.config.json (pasta atual ou ao lado do agente) ou variáveis API_URL, AGENT_TOKEN, POLL_MS, CODEPAGE, WINDOWS_MODO.
 * Flags: --teste (sobe uma impressora fake TCP na 9100 e manda TUDO para ela, salvando em ./saida-teste)
 *        --uma-vez (processa a fila uma vez e sai) · --config <arquivo>
 */
import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { escpos, textoPuro, type CodePage, type Linha } from "./escpos";
import { enviarRede, enviarWindowsRaw, enviarWindowsTexto, type Impressora } from "./printers";
import { iniciarImpressoraFake } from "./fake-printer";

interface Config {
  apiUrl: string;
  token: string;
  pollMs: number;
  codepage: CodePage;
  /** raw = ESC/POS via compartilhamento (\\localhost\Nome); texto = PowerShell Out-Printer */
  windowsModo: "raw" | "texto";
  logArquivo?: string;
}

interface Job {
  id: string;
  orderId?: string;
  numero?: number;
  impressora: Impressora;
  linhas: Linha[];
  largura: 58 | 80;
  criadoEm: string;
}

const args = process.argv.slice(2);
const flag = (f: string) => args.includes(f);
const argValor = (f: string) => {
  const i = args.indexOf(f);
  return i >= 0 ? args[i + 1] : undefined;
};

let logArquivo: string | undefined;
function log(msg: string) {
  const linha = `[${new Date().toLocaleString("pt-BR")}] ${msg}`;
  console.log(linha);
  if (logArquivo) {
    try {
      appendFileSync(logArquivo, linha + "\n");
    } catch {
      /* ignora */
    }
  }
}

function carregarConfig(): Config {
  const candidatos = [argValor("--config"), join(process.cwd(), "agent.config.json"), join(dirname(process.argv[1] ?? "."), "..", "agent.config.json")].filter(Boolean) as string[];
  let arquivo: Partial<Config> & { apiURL?: string; agentToken?: string } = {};
  for (const c of candidatos) {
    if (existsSync(c)) {
      try {
        arquivo = JSON.parse(readFileSync(c, "utf8").replace(/^﻿/, ""));
        console.log(`Config: ${resolve(c)}`);
      } catch (e) {
        throw new Error(`agent.config.json inválido (${c}): ${(e as Error).message}`);
      }
      break;
    }
  }
  const env = process.env;
  const cfg: Config = {
    apiUrl: (env.API_URL ?? arquivo.apiUrl ?? arquivo.apiURL ?? "http://localhost:4000").replace(/\/$/, ""),
    token: (env.AGENT_TOKEN ?? arquivo.token ?? arquivo.agentToken ?? "").trim(),
    pollMs: Math.max(500, Number(env.POLL_MS ?? arquivo.pollMs ?? 2000) || 2000),
    codepage: (env.CODEPAGE ?? arquivo.codepage ?? "cp860") as CodePage,
    windowsModo: (env.WINDOWS_MODO ?? arquivo.windowsModo ?? "raw") as Config["windowsModo"],
    logArquivo: env.LOG_ARQUIVO ?? arquivo.logArquivo,
  };
  if (!["cp860", "cp850", "ascii"].includes(cfg.codepage)) cfg.codepage = "cp860";
  if (!cfg.token) throw new Error("Token do agente não configurado. Gere no painel (Integrações → Impressora → Gerar token) e coloque em agent.config.json (\"token\") ou na variável AGENT_TOKEN.");
  return cfg;
}

class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function api<T>(cfg: Config, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${cfg.apiUrl}${path}`, {
      method,
      headers: { "X-Agent-Token": cfg.token, Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (e) {
    throw new ApiError(`Sem conexão com ${cfg.apiUrl} (${(e as Error).message})`, 0);
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : undefined;
  if (!res.ok) throw new ApiError(data?.message ?? `HTTP ${res.status}`, res.status);
  return data as T;
}

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function imprimir(cfg: Config, job: Job, teste?: { porta: number }) {
  const imp = job.impressora;
  const dados = escpos(job.linhas, { codepage: cfg.codepage });
  if (teste) return enviarRede(`127.0.0.1:${teste.porta}`, dados);
  if (imp.destino === "rede") return enviarRede(imp.endereco, dados);
  if (cfg.windowsModo === "texto") return enviarWindowsTexto(imp.endereco, textoPuro(job.linhas));
  return enviarWindowsRaw(imp.endereco, dados);
}

async function main() {
  const cfg = carregarConfig();
  logArquivo = cfg.logArquivo;
  const modoTeste = flag("--teste");
  let teste: { porta: number } | undefined;
  if (modoTeste) {
    const porta = Number(process.env.TESTE_PORTA ?? 9100);
    const pasta = resolve(process.env.TESTE_PASTA ?? "saida-teste");
    await iniciarImpressoraFake(porta, pasta, cfg.codepage, log);
    teste = { porta };
    log(`MODO TESTE: todas as impressões vão para a impressora fake em 127.0.0.1:${porta} (arquivos em ${pasta})`);
  }

  // 1) quem sou eu
  for (;;) {
    try {
      const me = await api<{ restaurantId: string; nome: string; impressao: { modo: string; impressoras: Impressora[] } }>(cfg, "GET", "/agent/me");
      log(`Conectado: ${me.nome} (${me.restaurantId}) — modo de impressão "${me.impressao.modo}"`);
      if (me.impressao.modo !== "agente") log('Atenção: no painel o modo de impressão não está como "Agente local"; só imprimiremos o que for enviado manualmente.');
      if (!me.impressao.impressoras.length) log("Nenhuma impressora cadastrada no painel ainda.");
      for (const p of me.impressao.impressoras)
        log(`  • ${p.nome} [${p.ativa ? "ativa" : "inativa"}] ${p.destino === "rede" ? `rede ${p.endereco}` : `Windows "${p.endereco}"`} — setores: ${p.setores.join(", ") || "todos"}`);
      break;
    } catch (e) {
      const err = e as ApiError;
      log(`Não foi possível conectar: ${err.message}${err.status === 401 ? " — confira o token" : ""}. Tentando de novo em 10 s...`);
      if (flag("--uma-vez")) process.exit(1);
      await pausa(10_000);
    }
  }

  // 2) fila
  let falhasSeguidas = 0;
  for (;;) {
    try {
      const jobs = await api<Job[]>(cfg, "GET", "/agent/jobs");
      falhasSeguidas = 0;
      for (const job of jobs) {
        const rotulo = job.numero ? `pedido #${job.numero}` : "página de teste";
        try {
          await imprimir(cfg, job, teste);
          await api(cfg, "POST", `/agent/jobs/${encodeURIComponent(job.id)}/done`, { ok: true });
          log(`Impresso: ${rotulo} → ${job.impressora.nome}`);
        } catch (e) {
          const erro = (e as Error).message;
          log(`ERRO ao imprimir ${rotulo} em ${job.impressora.nome}: ${erro}`);
          await api(cfg, "POST", `/agent/jobs/${encodeURIComponent(job.id)}/done`, { ok: false, erro }).catch(() => undefined);
        }
      }
      if (flag("--uma-vez")) break;
      await pausa(cfg.pollMs);
    } catch (e) {
      const err = e as ApiError;
      falhasSeguidas++;
      const espera = err.status === 401 ? 30_000 : Math.min(30_000, cfg.pollMs * 2 ** Math.min(falhasSeguidas, 4));
      log(`Falha ao buscar trabalhos: ${err.message}${err.status === 401 ? " — token inválido ou trocado no painel" : ""} (nova tentativa em ${Math.round(espera / 1000)} s)`);
      if (flag("--uma-vez")) process.exit(1);
      await pausa(espera);
    }
  }
  // dá tempo para a impressora fake gravar o último arquivo
  await pausa(500);
  process.exit(0);
}

main().catch((e) => {
  log(`Erro fatal: ${(e as Error).message}`);
  process.exit(1);
});
