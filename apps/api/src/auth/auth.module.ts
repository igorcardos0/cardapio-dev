import { Body, Controller, Get, HttpCode, HttpException, Injectable, Module, Post } from "@nestjs/common";
import { JwtModule, JwtService } from "@nestjs/jwt";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { env } from "../env";
import { PrismaService } from "../prisma/prisma.service";
import { toUser } from "../common/mapper";
import { parse } from "../common/validation";
import { AuthUser, CurrentUser, Public } from "./auth.decorators";

const LoginSchema = z.object({ email: z.string().min(3), senha: z.string().min(1) });

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async login(email: string, senha: string) {
    const u = await this.prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
    if (!u || !(await bcrypt.compare(senha, u.senhaHash))) throw new HttpException({ statusCode: 401, message: "E-mail ou senha inválidos", code: "credenciais" }, 401);
    const payload: AuthUser = { sub: u.id, role: u.role as AuthUser["role"], email: u.email, nome: u.nome, ...(u.restaurantId ? { restaurantId: u.restaurantId } : {}) };
    return { token: await this.jwt.signAsync(payload), user: toUser(u) };
  }

  async changePassword(sub: string, senhaAtual: string, novaSenha: string) {
    const u = await this.prisma.user.findUnique({ where: { id: sub } });
    if (!u) throw new HttpException({ statusCode: 401, message: "Sessão expirada", code: "nao_autenticado" }, 401);
    // 400 (não 401): o web desloga a sessão em qualquer 401
    if (!(await bcrypt.compare(senhaAtual, u.senhaHash))) throw new HttpException({ statusCode: 400, message: "Senha atual incorreta", code: "senha_incorreta" }, 400);
    if (senhaAtual === novaSenha) throw new HttpException({ statusCode: 400, message: "A nova senha precisa ser diferente da atual", code: "invalido" }, 400);
    await this.prisma.user.update({ where: { id: sub }, data: { senhaHash: await bcrypt.hash(novaSenha, 10) } });
    return { ok: true };
  }

  async me(sub: string) {
    const u = await this.prisma.user.findUnique({ where: { id: sub } });
    if (!u) throw new HttpException({ statusCode: 401, message: "Sessão expirada", code: "nao_autenticado" }, 401);
    return toUser(u);
  }
}

@Controller("auth")
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Post("login")
  @HttpCode(200)
  login(@Body() body: unknown) {
    const { email, senha } = parse(LoginSchema, body);
    return this.auth.login(email, senha);
  }

  @Post("change-password")
  @HttpCode(200)
  changePassword(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const b = parse(z.object({ senhaAtual: z.string().min(1), novaSenha: z.string().min(8, "a nova senha precisa de pelo menos 8 caracteres").max(100) }), body);
    return this.auth.changePassword(user.sub, b.senhaAtual, b.novaSenha);
  }

  @Get("me")
  me(@CurrentUser() user: AuthUser) {
    return this.auth.me(user.sub);
  }
}

@Module({
  imports: [JwtModule.register({ global: true, secret: env.jwtSecret, signOptions: { expiresIn: "7d" } })],
  providers: [AuthService],
  controllers: [AuthController],
})
export class AuthModule {}
