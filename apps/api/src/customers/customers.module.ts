import { Controller, Get, Injectable, Module, Param, Query } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { toCustomer, toOrder } from "../common/mapper";
import { notFound } from "../common/errors";
import { qInt } from "../common/validation";
import { AuthUser, CurrentUser } from "../auth/auth.decorators";
import { assertOwns } from "../auth/scope";

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  async list(restaurantId: string, limit?: number) {
    const rows = await this.prisma.customer.findMany({ where: { restaurantId }, orderBy: { totalGasto: "desc" }, take: limit });
    return rows.map(toCustomer);
  }

  async get(user: AuthUser, id: string) {
    const c = await this.prisma.customer.findUnique({ where: { id } });
    if (!c) throw notFound("Cliente");
    assertOwns(user, c.restaurantId);
    const orders = await this.prisma.order.findMany({ where: { customerId: id }, orderBy: { criadoEm: "desc" } });
    return { customer: toCustomer(c), orders: orders.map(toOrder) };
  }
}

@Controller()
export class CustomersController {
  constructor(private customers: CustomersService) {}

  @Get("restaurants/:rid/customers")
  list(@Param("rid") rid: string, @Query("limit") limit?: string) {
    return this.customers.list(rid, qInt(limit));
  }

  @Get("customers/:id")
  get(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.customers.get(u, id);
  }
}

@Module({ providers: [CustomersService], controllers: [CustomersController] })
export class CustomersModule {}
