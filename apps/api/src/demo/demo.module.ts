import { Controller, HttpCode, HttpException, Injectable, Logger, Module, Post } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { AuthUser, CurrentUser, Public } from "../auth/auth.decorators";
import { forbidden } from "../common/errors";
import { runSeed } from "../seed/seed-runner";
import { env } from "../env";

@Injectable()
export class DemoService {
  private readonly log = new Logger("Demo");
  /** jobs ficam parados enquanto o seed roda */
  resetting = false;

  constructor(private prisma: PrismaService, private events: EventsService) {}

  async reset() {
    if (this.resetting) throw new HttpException({ statusCode: 409, message: "Os dados de demonstração já estão sendo restaurados", code: "em_andamento" }, 409);
    this.resetting = true;
    try {
      const r = await runSeed(this.prisma, { log: (m) => this.log.log(m) });
      this.events.emit("demo");
      return { ok: true, ...r };
    } finally {
      this.resetting = false;
    }
  }
}

@Controller()
export class DemoController {
  constructor(private demo: DemoService) {}

  /** admin — ou público quando DEMO_MODE=true */
  @Public()
  @Post("admin/reset-demo")
  @HttpCode(200)
  reset(@CurrentUser() user?: AuthUser) {
    if (!env.demoMode && user?.role !== "admin") {
      if (!user) throw new HttpException({ statusCode: 401, message: "Faça login para continuar", code: "nao_autenticado" }, 401);
      throw forbidden("Apenas o administrador da plataforma pode fazer isso");
    }
    return this.demo.reset();
  }
}

@Module({ providers: [DemoService], controllers: [DemoController], exports: [DemoService] })
export class DemoModule {}
