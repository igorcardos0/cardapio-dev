import { Body, CanActivate, Controller, createParamDecorator, ExecutionContext, Get, HttpCode, HttpException, Injectable, Module, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { z } from "zod";
import { AuthUser, CurrentUser, Public } from "../auth/auth.decorators";
import { parse, qInt } from "../common/validation";
import { forbidden } from "../common/errors";
import { PrintService } from "./print.service";

type AgentRequest = Request & { user?: AuthUser; agentRestaurantId?: string };

const AgentRid = createParamDecorator((_: unknown, ctx: ExecutionContext) => (ctx.switchToHttp().getRequest() as AgentRequest).agentRestaurantId!);

const agentUnauthorized = () => new HttpException({ statusCode: 401, message: "Token do agente inválido. Gere um novo no painel (Integrações → Impressora).", code: "agente_token" }, 401);

/**
 * Rotas /agent/*: header `X-Agent-Token` (as rotas são @Public para o guard de JWT).
 * `POST /agent/jobs/test` também aceita o JWT do painel (dono/admin) — o restaurante vem do token ou da impressora.
 */
@Injectable()
export class AgentGuard implements CanActivate {
  constructor(private print: PrintService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AgentRequest>();
    const header = req.headers["x-agent-token"];
    const token = Array.isArray(header) ? header[0] : header;
    if (token) {
      const rid = await this.print.restaurantIdByToken(token);
      if (!rid) throw agentUnauthorized();
      req.agentRestaurantId = rid;
      return true;
    }
    throw agentUnauthorized();
  }
}

@Controller()
export class PrintController {
  constructor(private print: PrintService) {}

  @Post("orders/:id/print")
  @HttpCode(200)
  printOrder(@CurrentUser() u: AuthUser, @Param("id") id: string, @Body() body: unknown) {
    const b = parse(z.object({ impressoraId: z.string().min(1).optional() }), body);
    return this.print.printOrder(u, id, b.impressoraId);
  }

  @Post("restaurants/:rid/print-agent/token")
  @HttpCode(200)
  token(@Param("rid") rid: string) {
    return this.print.generateToken(rid);
  }

  /** acréscimo: últimos trabalhos de impressão (status do agente no painel) */
  @Get("restaurants/:rid/print-jobs")
  jobs(@Param("rid") rid: string, @Query("limit") limit?: string) {
    return this.print.list(rid, qInt(limit) ?? 50);
  }

  /** página de teste: agente (X-Agent-Token) ou painel (JWT) */
  @Public()
  @Post("agent/jobs/test")
  @HttpCode(200)
  async test(@CurrentUser() u: AuthUser | undefined, @Body() body: unknown, @Req() req: AgentRequest) {
    const b = parse(z.object({ impressoraId: z.string().min(1), restaurantId: z.string().optional() }), body);
    const header = req.headers["x-agent-token"];
    const token = Array.isArray(header) ? header[0] : header;
    let rid: string | undefined;
    if (token) {
      rid = await this.print.restaurantIdByToken(token);
      if (!rid) throw agentUnauthorized();
    } else if (u?.role === "dono") {
      rid = u.restaurantId;
      if (b.restaurantId && b.restaurantId !== rid) throw forbidden();
    } else if (u?.role === "admin") {
      rid = b.restaurantId ?? (await this.print.restaurantIdByPrinter(b.impressoraId));
    } else {
      throw new HttpException({ statusCode: 401, message: "Faça login para continuar", code: "nao_autenticado" }, 401);
    }
    if (!rid) throw forbidden("Impressora não encontrada");
    return this.print.testJob(rid, b.impressoraId);
  }
}


@Public()
@UseGuards(AgentGuard)
@Controller("agent")
export class AgentController {
  constructor(private print: PrintService) {}

  @Get("me")
  me(@AgentRid() rid: string) {
    return this.print.agentMe(rid);
  }

  @Get("jobs")
  jobs(@AgentRid() rid: string) {
    return this.print.agentJobs(rid);
  }

  @Post("jobs/:id/done")
  @HttpCode(200)
  done(@AgentRid() rid: string, @Param("id") id: string, @Body() body: unknown) {
    const b = parse(z.object({ ok: z.boolean(), erro: z.string().optional() }), body);
    return this.print.agentDone(rid, id, b.ok, b.erro);
  }
}

@Module({ providers: [PrintService, AgentGuard], controllers: [PrintController, AgentController], exports: [PrintService] })
export class PrintModule {}
