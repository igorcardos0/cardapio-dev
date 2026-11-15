import { Injectable, Logger, Module, OnApplicationBootstrap, OnModuleDestroy } from "@nestjs/common";
import { OrdersModule } from "../orders/orders.module";
import { OrdersService } from "../orders/orders.service";
import { DemoModule, DemoService } from "../demo/demo.module";
import { PrintModule } from "../print/print.module";
import { PrintService } from "../print/print.service";
import { env } from "../env";

const LIVE_RESTAURANT = "rst_1";

/** jobs no processo da API: expira Pix vencidos (30 s) e simula pedidos ao vivo no rst_1 (30–60 s) */
@Injectable()
export class JobsService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly log = new Logger("Jobs");
  private pixTimer?: NodeJS.Timeout;
  private liveTimer?: NodeJS.Timeout;
  private printTimer?: NodeJS.Timeout;
  private stopped = false;

  constructor(private orders: OrdersService, private demo: DemoService, private print: PrintService) {}

  onApplicationBootstrap() {
    if (process.env.DISABLE_JOBS === "true") return;
    const expire = async () => {
      if (this.demo.resetting) return;
      try {
        const n = await this.orders.expireDuePix();
        if (n) this.log.log(`${n} Pix expirado(s)`);
      } catch (e) {
        this.log.warn(`expirar Pix: ${(e as Error).message}`);
      }
    };
    void expire();
    this.pixTimer = setInterval(expire, 30_000);
    // trabalhos de impressão pendentes há mais de 10 min → erro
    this.printTimer = setInterval(() => {
      if (this.demo.resetting) return;
      this.print.expireStale().then((n) => n && this.log.log(`${n} trabalho(s) de impressão expirado(s)`), (e) => this.log.warn(`expirar impressão: ${(e as Error).message}`));
    }, 60_000);

    if (env.simulateLiveOrders) {
      this.log.log(`simulador de pedidos ao vivo ligado (${LIVE_RESTAURANT})`);
      this.scheduleLive();
    }
  }

  private scheduleLive() {
    if (this.stopped) return;
    const wait = 30_000 + Math.floor(Math.random() * 30_000);
    this.liveTimer = setTimeout(async () => {
      if (!this.demo.resetting) {
        try {
          const o = await this.orders.simulateLiveOrder(LIVE_RESTAURANT);
          if (o) this.log.log(`pedido ao vivo #${o.numero} (${o.metodoPagamento}, R$ ${o.total.toFixed(2)})`);
        } catch (e) {
          this.log.warn(`pedido ao vivo: ${(e as Error).message}`);
        }
      }
      this.scheduleLive();
    }, wait);
  }

  onModuleDestroy() {
    this.stopped = true;
    if (this.pixTimer) clearInterval(this.pixTimer);
    if (this.printTimer) clearInterval(this.printTimer);
    if (this.liveTimer) clearTimeout(this.liveTimer);
  }
}

@Module({ imports: [OrdersModule, DemoModule, PrintModule], providers: [JobsService] })
export class JobsModule {}
