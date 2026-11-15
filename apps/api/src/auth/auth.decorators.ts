import { createParamDecorator, ExecutionContext, SetMetadata } from "@nestjs/common";
import type { Recurso } from "@cardapio/shared/plans";

export interface AuthUser {
  sub: string;
  role: "admin" | "dono";
  restaurantId?: string;
  email: string;
  nome: string;
}

export const IS_PUBLIC = "isPublic";
export const ROLES = "roles";
export const FEATURE = "feature";

/** rota sem autenticação (o token, se vier, ainda é lido) */
export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: AuthUser["role"][]) => SetMetadata(ROLES, roles);
/** exige `temRecurso(plano, recurso)` para o dono — admin ignora */
export const RequiresFeature = (recurso: Recurso) => SetMetadata(FEATURE, recurso);

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user as AuthUser | undefined);
