import { CanActivate, ExecutionContext, HttpException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import type { Request } from "express";
import { temRecurso, type PlanoId, type Recurso } from "@cardapio/shared/plans";
import { PrismaService } from "../prisma/prisma.service";
import { PlanException, forbidden } from "../common/errors";
import { AuthUser, FEATURE, IS_PUBLIC, ROLES } from "./auth.decorators";

const unauthorized = () => new HttpException({ statusCode: 401, message: "Faça login para continuar", code: "nao_autenticado" }, 401);

function meta<T>(reflector: Reflector, key: string, ctx: ExecutionContext) {
  return reflector.getAllAndOverride<T>(key, [ctx.getHandler(), ctx.getClass()]);
}

/** JWT: obrigatório fora das rotas @Public; em rotas públicas é lido se vier */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const isPublic = meta<boolean>(this.reflector, IS_PUBLIC, ctx);
    const header = req.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : undefined;
    if (token) {
      try {
        req.user = await this.jwt.verifyAsync<AuthUser>(token);
      } catch {
        if (!isPublic) throw unauthorized();
      }
    }
    if (!isPublic && !req.user) throw unauthorized();
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    const roles = meta<AuthUser["role"][]>(this.reflector, ROLES, ctx);
    if (!roles?.length) return true;
    const user = ctx.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw unauthorized();
    if (user.role === "admin" || roles.includes(user.role)) return true;
    throw forbidden("Apenas o administrador da plataforma pode fazer isso");
  }
}

/** escopo do dono: restaurantId em path (:rid/:restaurantId), query ou body precisa ser o do token */
@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private reflector: Reflector) {}
  canActivate(ctx: ExecutionContext) {
    if (meta<boolean>(this.reflector, IS_PUBLIC, ctx)) return true;
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user || user.role === "admin") return true;
    const ids = [req.params?.rid, req.params?.restaurantId, (req.query as Record<string, unknown>)?.restaurantId, (req.body as Record<string, unknown> | undefined)?.restaurantId].filter(
      (v) => v !== undefined && v !== null && v !== "",
    );
    for (const id of ids) if (id !== user.restaurantId) throw forbidden();
    return true;
  }
}

/** @RequiresFeature(recurso) → 402 {code:"plano", recurso, planoMinimo} */
@Injectable()
export class PlanGuard implements CanActivate {
  constructor(private reflector: Reflector, private prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    const recurso = meta<Recurso>(this.reflector, FEATURE, ctx);
    if (!recurso) return true;
    const user = ctx.switchToHttp().getRequest().user as AuthUser | undefined;
    if (!user) throw unauthorized();
    if (user.role === "admin") return true;
    if (!user.restaurantId) throw forbidden();
    const r = await this.prisma.restaurant.findUnique({ where: { id: user.restaurantId }, select: { plano: true } });
    if (!r) throw forbidden();
    if (!temRecurso(r.plano as PlanoId, recurso)) throw new PlanException(recurso);
    return true;
  }
}
