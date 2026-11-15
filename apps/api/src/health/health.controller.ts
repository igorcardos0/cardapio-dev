import { Controller, Get } from "@nestjs/common";
import { Public } from "../auth/auth.decorators";

@Controller()
export class HealthController {
  @Public()
  @Get("health")
  health() {
    return { ok: true };
  }
}
