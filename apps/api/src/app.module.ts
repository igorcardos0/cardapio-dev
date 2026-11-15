import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { PrismaModule } from "./prisma/prisma.service";
import { EventsModule } from "./events/events";
import { AuthModule } from "./auth/auth.module";
import { JwtAuthGuard, PlanGuard, RolesGuard, ScopeGuard } from "./auth/auth.guards";
import { AllExceptionsFilter } from "./common/errors";
import { ActivityModule } from "./activity/activity.module";
import { PlatformModule } from "./platform/platform.module";
import { RestaurantsModule } from "./restaurants/restaurants.module";
import { LandingModule } from "./landing/landing.module";
import { CatalogModule } from "./catalog/catalog.module";
import { CustomersModule } from "./customers/customers.module";
import { TrackingModule } from "./tracking/tracking.module";
import { OrdersModule } from "./orders/orders.module";
import { PaymentsModule } from "./payments/payments.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { AdSpendModule } from "./ad-spend/ad-spend.module";
import { DemoModule } from "./demo/demo.module";
import { JobsModule } from "./jobs/jobs.module";
import { HealthController } from "./health/health.controller";
import { PrintModule } from "./print/print.module";
import { WhatsappModule } from "./whatsapp/whatsapp.module";

@Module({
  imports: [
    PrismaModule,
    EventsModule,
    AuthModule,
    ActivityModule,
    PlatformModule,
    RestaurantsModule,
    LandingModule,
    CatalogModule,
    CustomersModule,
    TrackingModule,
    OrdersModule,
    PaymentsModule,
    AnalyticsModule,
    AdSpendModule,
    DemoModule,
    JobsModule,
    PrintModule,
    WhatsappModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    // ordem: autenticação → papel → escopo do dono → plano
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ScopeGuard },
    { provide: APP_GUARD, useClass: PlanGuard },
  ],
})
export class AppModule {}
