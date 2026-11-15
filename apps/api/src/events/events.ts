import { Controller, Get, Global, Injectable, Module, Req, Res } from "@nestjs/common";
import type { Request, Response } from "express";
import { Subject } from "rxjs";
import { Public } from "../auth/auth.decorators";

export type Entity =
  | "orders" | "payments" | "restaurants" | "products" | "categories" | "zones" | "coupons" | "customers" | "landing"
  | "links" | "tracking" | "subscriptions" | "platform" | "activity" | "ad-spend" | "demo" | "notifications" | "print-jobs";

export interface DomainEvent {
  entity: Entity;
  restaurantId?: string;
  id?: string;
}

/** barramento global de mudanças (SSE em GET /events) */
@Injectable()
export class EventsService {
  readonly stream = new Subject<DomainEvent>();
  emit(entity: Entity, restaurantId?: string | null, id?: string | null) {
    const e: DomainEvent = { entity };
    if (restaurantId) e.restaurantId = restaurantId;
    if (id) e.id = id;
    this.stream.next(e);
  }
}

@Controller()
export class EventsController {
  constructor(private events: EventsService) {}

  /** SSE público: `data: {"entity":"orders","restaurantId":"rst_1","id":"..."}` + heartbeat (comentário) a cada 25 s */
  @Public()
  @Get("events")
  stream(@Req() req: Request, @Res() res: Response) {
    res.status(200);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write("retry: 3000\n");
    res.write(": conectado\n\n");
    const sub = this.events.stream.subscribe((e) => res.write(`data: ${JSON.stringify(e)}\n\n`));
    const hb = setInterval(() => res.write(`: ping ${Date.now()}\n\n`), 25_000);
    const close = () => {
      clearInterval(hb);
      sub.unsubscribe();
    };
    req.on("close", close);
    res.on("error", close);
  }
}

@Global()
@Module({ providers: [EventsService], controllers: [EventsController], exports: [EventsService] })
export class EventsModule {}
