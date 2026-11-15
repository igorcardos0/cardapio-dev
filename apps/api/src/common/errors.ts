import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { Response } from "express";
import { ZodError } from "zod";
import { planoMinimo, type Recurso } from "@cardapio/shared/plans";

export type CheckoutCode = "recusado" | "fechado" | "fora_area" | "minimo" | "invalido" | "pausado";

/** 422 do checkout — o web transforma em CheckoutError */
export class CheckoutException extends HttpException {
  constructor(message: string, code: CheckoutCode) {
    super({ statusCode: 422, message, code }, 422);
  }
}

/** 402 quando o plano do restaurante não libera o recurso */
export class PlanException extends HttpException {
  constructor(recurso: Recurso) {
    super({ statusCode: 402, message: "Recurso não disponível no plano atual", code: "plano", recurso, planoMinimo: planoMinimo(recurso) }, 402);
  }
}

export const notFound = (what = "Registro") => new HttpException({ statusCode: 404, message: `${what} não encontrado`, code: "nao_encontrado" }, 404);
export const badRequest = (message: string, code = "invalido") => new HttpException({ statusCode: 400, message, code }, 400);
export const forbidden = (message = "Acesso negado a este restaurante") => new HttpException({ statusCode: 403, message, code: "proibido" }, 403);

/** Formato único de erro: { statusCode, message, code?, ...extras } */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly log = new Logger("Erro");

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) return;
    let body: Record<string, unknown>;
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const r = exception.getResponse();
      if (typeof r === "string") body = { statusCode: status, message: r };
      else {
        const o = r as Record<string, unknown>;
        const message = Array.isArray(o.message) ? o.message.join("; ") : (o.message ?? exception.message);
        body = { ...o, statusCode: status, message };
        delete body.error;
      }
    } else if (exception instanceof ZodError) {
      const first = exception.issues[0];
      body = { statusCode: 400, message: first ? `${first.path.join(".") || "corpo"}: ${first.message}` : "Dados inválidos", code: "invalido" };
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === "P2025") body = { statusCode: 404, message: "Registro não encontrado", code: "nao_encontrado" };
      else if (exception.code === "P2002") body = { statusCode: 409, message: "Registro duplicado", code: "duplicado" };
      else if (exception.code === "P2003") body = { statusCode: 400, message: "Referência inválida", code: "invalido" };
      else {
        this.log.error(exception.message);
        body = { statusCode: 500, message: "Erro interno" };
      }
    } else if (exception instanceof SyntaxError) {
      body = { statusCode: 400, message: "JSON inválido", code: "invalido" };
    } else {
      this.log.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
      body = { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: "Erro interno" };
    }
    res.status(body.statusCode as number).json(body);
  }
}
