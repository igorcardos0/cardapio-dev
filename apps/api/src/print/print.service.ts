/**
 * Impressão pelo agente local (apps/print-agent): trabalhos (PrintJob) por impressora × setor × via,
 * com as linhas de `comandaLinhas` do shared. O agente autentica com X-Agent-Token (hash sha256 em `segredos`).
 */
import { Injectable, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { comandaLinhas, impressaoDe } from "@cardapio/shared/defaults";
import { dataHora } from "@cardapio/shared/format";
import { uid } from "@cardapio/shared/random";
import type { ConfigImpressao, Impressora, Order, Restaurant, SetorImpressao } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { clean, json, toOrder, toRestaurant } from "../common/mapper";
import { randomToken, segredosDe, sha256 } from "../common/secrets";
import { badRequest, notFound } from "../common/errors";
import { assertOwns } from "../auth/scope";
import type { AuthUser } from "../auth/auth.decorators";

export const SETORES: SetorImpressao[] = ["cozinha", "balcao", "bar"];
/** pendente há mais que isso → erro */
const JOB_TTL_MS = 10 * 60_000;
/** job entregue ao agente e não confirmado volta para a fila depois disso */
const LEASE_MS = 60_000;
const MAX_TENTATIVAS = 5;

export interface LinhaComanda {
  texto: string;
  destaque?: boolean;
  grande?: boolean;
}

export interface PrintJobOut {
  id: string;
  orderId?: string;
  numero?: number;
  impressora: Impressora;
  linhas: LinhaComanda[];
  largura: 58 | 80;
  criadoEm: string;
  status: "pending" | "done" | "error";
  erro?: string;
  tentativas: number;
  impressoEm?: string;
}

type JobRow = Prisma.PrintJobGetPayload<object>;

@Injectable()
export class PrintService {
  private readonly log = new Logger("Impressão");
  private vistoEm = new Map<string, number>();

  constructor(
    private prisma: PrismaService,
    private events: EventsService,
  ) {}

  private async restaurant(id: string) {
    const row = await this.prisma.restaurant.findUnique({ where: { id } });
    if (!row) throw notFound("Restaurante");
    return { row, r: toRestaurant(row) };
  }

  private out(job: JobRow, cfg: ConfigImpressao): PrintJobOut {
    const impressora = cfg.impressoras.find((p) => p.id === job.impressoraId) ?? { id: job.impressoraId, nome: "(removida)", destino: "rede", endereco: "", setores: [], ativa: false };
    return clean<PrintJobOut>({
      id: job.id,
      orderId: job.orderId,
      numero: job.numero,
      impressora,
      linhas: job.linhas,
      largura: job.largura === 58 ? 58 : 80,
      criadoEm: job.criadoEm,
      status: job.status,
      erro: job.erro,
      tentativas: job.tentativas,
      impressoEm: job.impressoEm,
    });
  }

  /** um trabalho por impressora ativa × setor (só setores com itens; sem setor quando a impressora cobre os 3) × via */
  private planejar(order: Order, r: Restaurant, cfg: ConfigImpressao, impressoraId?: string) {
    const impressoras = cfg.impressoras.filter((p) => p.ativa && (!impressoraId || p.id === impressoraId));
    const vias = Math.max(1, Math.min(5, Math.floor(cfg.vias || 1)));
    const jobs: Prisma.PrintJobCreateManyInput[] = [];
    for (const imp of impressoras) {
      const setores = imp.setores?.length ? imp.setores : SETORES;
      const todos = SETORES.every((s) => setores.includes(s));
      const grupos: (SetorImpressao | undefined)[] = todos ? [undefined] : setores.filter((s) => order.itens.some((i) => (i.setor ?? "cozinha") === s));
      for (const setor of grupos)
        for (let via = 1; via <= vias; via++) {
          const linhas = comandaLinhas(order, r, { largura: cfg.largura, mostrarPrecos: cfg.mostrarPrecos, mensagemRodape: cfg.mensagemRodape, setor, via });
          jobs.push({ id: uid("prj_"), restaurantId: r.id, orderId: order.id, numero: order.numero, impressoraId: imp.id, linhas: json(linhas), largura: cfg.largura, status: "pending" });
        }
    }
    return { impressoras, jobs };
  }

  private async gravar(restaurantId: string, jobs: Prisma.PrintJobCreateManyInput[]) {
    if (!jobs.length) return [];
    await this.prisma.printJob.createMany({ data: jobs });
    this.events.emit("print-jobs", restaurantId);
    return this.prisma.printJob.findMany({ where: { id: { in: jobs.map((j) => j.id) } }, orderBy: { criadoEm: "asc" } });
  }

  /** POST /orders/:id/print */
  async printOrder(user: AuthUser | undefined, orderId: string, impressoraId?: string) {
    const o = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!o) throw notFound("Pedido");
    assertOwns(user, o.restaurantId);
    const { r } = await this.restaurant(o.restaurantId);
    const cfg = impressaoDe(r);
    const { impressoras, jobs } = this.planejar(toOrder(o), r, cfg, impressoraId);
    if (!impressoras.length) throw badRequest(impressoraId ? "Impressora não encontrada ou desativada" : "Nenhuma impressora ativa configurada para o agente", "sem_impressora");
    const rows = await this.gravar(r.id, jobs);
    return { jobs: rows.map((j) => this.out(j, cfg)) };
  }

  /** regra automática: modo agente + momento configurado */
  async autoPrint(order: Order, momento: "ao_receber" | "ao_aceitar") {
    const { r } = await this.restaurant(order.restaurantId);
    const cfg = impressaoDe(r);
    if (cfg.modo !== "agente" || cfg.automatico !== momento) return [];
    const { jobs } = this.planejar(order, r, cfg);
    const rows = await this.gravar(r.id, jobs);
    if (rows.length) this.log.log(`pedido #${order.numero}: ${rows.length} trabalho(s) de impressão (${momento})`);
    return rows;
  }

  async list(restaurantId: string, limit = 50) {
    const { r } = await this.restaurant(restaurantId);
    const cfg = impressaoDe(r);
    const rows = await this.prisma.printJob.findMany({ where: { restaurantId }, orderBy: { criadoEm: "desc" }, take: Math.min(limit, 500) });
    return rows.map((j) => this.out(j, cfg));
  }

  // -------------------------------------------------------------------------
  // Token do agente
  // -------------------------------------------------------------------------
  async generateToken(restaurantId: string) {
    const { row } = await this.restaurant(restaurantId);
    const token = randomToken("cpa_");
    const segredos = { ...segredosDe(row), agenteTokenHash: sha256(token) };
    await this.prisma.restaurant.update({ where: { id: restaurantId }, data: { segredos: json(segredos) } });
    this.events.emit("restaurants", restaurantId, restaurantId);
    return { token };
  }

  /** restaurante dono do token (ou undefined) */
  async restaurantIdByToken(token: string | undefined) {
    if (!token || token.length < 20) return undefined;
    const r = await this.prisma.restaurant.findFirst({ where: { segredos: { path: ["agenteTokenHash"], equals: sha256(token.trim()) } }, select: { id: true } });
    return r?.id;
  }

  /** marca agenteVistoEm (jsonb_set atômico, sem sobrescrever a config salva pelo painel) */
  private async marcarVisto(restaurantId: string, force = false) {
    const now = Date.now();
    if (!force && now - (this.vistoEm.get(restaurantId) ?? 0) < 60_000) return;
    this.vistoEm.set(restaurantId, now);
    await this.prisma.$executeRaw`UPDATE "restaurants" SET "impressao" = jsonb_set(COALESCE("impressao", '{}'::jsonb), '{agenteVistoEm}', to_jsonb(${new Date(now).toISOString()}::text)) WHERE "id" = ${restaurantId}`;
    if (force) this.events.emit("restaurants", restaurantId, restaurantId);
  }

  // -------------------------------------------------------------------------
  // Rotas do agente
  // -------------------------------------------------------------------------
  async agentMe(restaurantId: string) {
    await this.marcarVisto(restaurantId, true);
    const { r } = await this.restaurant(restaurantId);
    return { restaurantId, nome: r.nome, impressao: impressaoDe(r) };
  }

  async agentJobs(restaurantId: string) {
    void this.marcarVisto(restaurantId).catch(() => undefined);
    await this.expireStale(restaurantId);
    const { r } = await this.restaurant(restaurantId);
    const cfg = impressaoDe(r);
    const leaseAte = new Date(Date.now() - LEASE_MS);
    const rows = await this.prisma.printJob.findMany({
      where: { restaurantId, status: "pending", OR: [{ entregueEm: null }, { entregueEm: { lt: leaseAte } }] },
      orderBy: { criadoEm: "asc" },
      take: 20,
    });
    const out: PrintJobOut[] = [];
    for (const j of rows) {
      const imp = cfg.impressoras.find((p) => p.id === j.impressoraId);
      const erro = !imp ? "Impressora removida da configuração" : !imp.ativa ? "Impressora desativada" : j.tentativas >= MAX_TENTATIVAS ? `Sem confirmação após ${MAX_TENTATIVAS} tentativas` : undefined;
      if (erro) {
        await this.prisma.printJob.update({ where: { id: j.id }, data: { status: "error", erro } });
        this.events.emit("print-jobs", restaurantId, j.id);
        continue;
      }
      const saved = await this.prisma.printJob.update({ where: { id: j.id }, data: { entregueEm: new Date(), tentativas: { increment: 1 } } });
      out.push(this.out(saved, cfg));
    }
    return out;
  }

  async agentDone(restaurantId: string, jobId: string, ok: boolean, erro?: string) {
    const j = await this.prisma.printJob.findUnique({ where: { id: jobId } });
    if (!j || j.restaurantId !== restaurantId) throw notFound("Trabalho de impressão");
    const saved = await this.prisma.printJob.update({
      where: { id: jobId },
      data: ok ? { status: "done", impressoEm: new Date(), erro: null } : { status: "error", erro: (erro || "Falha ao imprimir").slice(0, 500) },
    });
    this.events.emit("print-jobs", restaurantId, jobId);
    const { r } = await this.restaurant(restaurantId);
    return this.out(saved, impressaoDe(r));
  }

  /** página de teste para uma impressora (painel com JWT ou agente) */
  async testJob(restaurantId: string, impressoraId: string) {
    const { r } = await this.restaurant(restaurantId);
    const cfg = impressaoDe(r);
    const imp = cfg.impressoras.find((p) => p.id === impressoraId);
    if (!imp) throw badRequest("Impressora não encontrada na configuração", "sem_impressora");
    const cols = cfg.largura === 58 ? 32 : 48;
    const centro = (t: string) => " ".repeat(Math.max(0, Math.floor((cols - t.length) / 2))) + t;
    const sep = "-".repeat(cols);
    const linhas: LinhaComanda[] = [
      { texto: centro(r.nome.slice(0, cols)), destaque: true },
      { texto: sep },
      { texto: centro("PÁGINA DE TESTE"), destaque: true, grande: true },
      { texto: sep },
      { texto: `Impressora: ${imp.nome}`.slice(0, cols) },
      { texto: `Destino: ${imp.destino === "rede" ? "rede" : "Windows"} ${imp.endereco}`.slice(0, cols) },
      { texto: `Setores: ${(imp.setores.length ? imp.setores : SETORES).join(", ")}`.slice(0, cols) },
      { texto: `Largura: ${cfg.largura} mm (${cols} colunas)` },
      { texto: `Data: ${dataHora(new Date())}` },
      { texto: sep },
      { texto: "Acentos: ação pão café maçã você" },
      { texto: "ÁÉÍÓÚ ÂÊÔ ÃÕ Ç à" },
      { texto: "1234567890".repeat(Math.ceil(cols / 10)).slice(0, cols) },
      { texto: sep },
      { texto: centro("Se você leu isto, está tudo certo!") },
      { texto: centro("Cardápio Pro") },
    ];
    const rows = await this.gravar(r.id, [{ id: uid("prj_"), restaurantId: r.id, orderId: null, numero: null, impressoraId: imp.id, linhas: json(linhas), largura: cfg.largura, status: "pending" }]);
    return this.out(rows[0]!, cfg);
  }

  /** restaurante de uma impressora (admin testando pelo painel sem restaurantId) */
  async restaurantIdByPrinter(impressoraId: string) {
    const r = await this.prisma.$queryRaw<{ id: string }[]>`SELECT "id" FROM "restaurants" WHERE "impressao" -> 'impressoras' @> ${JSON.stringify([{ id: impressoraId }])}::jsonb LIMIT 1`;
    return r[0]?.id;
  }

  /** pendentes há mais de 10 min → erro */
  async expireStale(restaurantId?: string) {
    const r = await this.prisma.printJob.updateMany({
      where: { status: "pending", criadoEm: { lt: new Date(Date.now() - JOB_TTL_MS) }, ...(restaurantId ? { restaurantId } : {}) },
      data: { status: "error", erro: "Não impresso em 10 minutos (agente desligado ou sem conexão)" },
    });
    if (r.count) this.events.emit("print-jobs", restaurantId);
    return r.count;
  }
}
