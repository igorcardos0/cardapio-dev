import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Put } from "@nestjs/common";
import { z } from "zod";
import type { Coupon, DeliveryZone, Product } from "@cardapio/shared/types";
import { AuthUser, CurrentUser, Public } from "../auth/auth.decorators";
import { parse } from "../common/validation";
import { CatalogService } from "./catalog.service";

const CategorySchema = z.object({
  id: z.string().optional(),
  restaurantId: z.string().min(1),
  nome: z.string().min(1),
  icone: z.string().default("Utensils"),
  ordem: z.number().optional(),
  ativa: z.boolean().default(true),
});

const AddonGroupSchema = z.looseObject({
  id: z.string(),
  nome: z.string(),
  min: z.number(),
  max: z.number(),
  obrigatorio: z.boolean(),
  opcoes: z.array(z.looseObject({ id: z.string(), nome: z.string(), preco: z.number() })),
});

const ProductSchema = z.object({
  id: z.string().optional(),
  restaurantId: z.string().min(1),
  categoryId: z.string().min(1),
  nome: z.string().min(1),
  descricao: z.string().default(""),
  preco: z.number().min(0),
  precoPromocional: z.number().nullable().optional(),
  imagemUrl: z.string().default(""),
  selos: z.array(z.string()).default([]),
  disponivel: z.boolean().default(true),
  destaque: z.boolean().default(false),
  ordem: z.number().optional(),
  grupos: z.array(AddonGroupSchema).default([]),
  /** setor de produção (impressão separada); null/ausente = cozinha */
  setor: z.enum(["cozinha", "balcao", "bar"]).nullable().optional(),
});

const ZoneSchema = z.object({
  id: z.string().optional(),
  restaurantId: z.string().min(1),
  bairro: z.string().min(1),
  taxa: z.number().min(0),
  tempoMin: z.number().int().min(0),
  tempoMax: z.number().int().min(0),
  ativa: z.boolean().default(true),
});

const CouponSchema = z.object({
  id: z.string().optional(),
  restaurantId: z.string().min(1),
  codigo: z.string().min(1),
  tipo: z.enum(["percentual", "valor"]),
  valor: z.number().min(0),
  minimo: z.number().min(0).default(0),
  validade: z.string().min(1),
  limite: z.number().int().min(0).default(0),
  ativo: z.boolean().default(true),
  usos: z.number().optional(),
  receitaGerada: z.number().optional(),
});

const Ids = z.object({ ids: z.array(z.string()) });

@Controller()
export class CatalogController {
  constructor(private catalog: CatalogService) {}

  // categorias
  @Get("restaurants/:rid/categories")
  categories(@Param("rid") rid: string) {
    return this.catalog.listCategories(rid);
  }

  @Post("categories")
  saveCategory(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    return this.catalog.saveCategory(u, parse(CategorySchema, body));
  }

  @Delete("categories/:id")
  deleteCategory(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.catalog.deleteCategory(u, id);
  }

  @Put("restaurants/:rid/categories/order")
  reorderCategories(@Param("rid") rid: string, @Body() body: unknown) {
    return this.catalog.reorderCategories(rid, parse(Ids, body).ids);
  }

  // produtos
  @Get("restaurants/:rid/products")
  products(@Param("rid") rid: string) {
    return this.catalog.listProducts(rid);
  }

  @Get("products/:id")
  product(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.catalog.getProduct(u, id);
  }

  @Post("products")
  saveProduct(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    const p = parse(ProductSchema, body);
    return this.catalog.saveProduct(u, { ...p, precoPromocional: p.precoPromocional ?? undefined } as Omit<Product, "id" | "ordem"> & { id?: string; ordem?: number });
  }

  @Delete("products/:id")
  deleteProduct(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.catalog.deleteProduct(u, id);
  }

  @Post("products/:id/duplicate")
  duplicate(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.catalog.duplicateProduct(u, id);
  }

  @Patch("products/:id/availability")
  availability(@CurrentUser() u: AuthUser, @Param("id") id: string, @Body() body: unknown) {
    return this.catalog.setAvailability(u, id, parse(z.object({ disponivel: z.boolean() }), body).disponivel);
  }

  @Put("categories/:categoryId/products/order")
  reorderProducts(@CurrentUser() u: AuthUser, @Param("categoryId") categoryId: string, @Body() body: unknown) {
    return this.catalog.reorderProducts(u, categoryId, parse(Ids, body).ids);
  }

  // zonas
  @Get("restaurants/:rid/zones")
  zones(@Param("rid") rid: string) {
    return this.catalog.listZones(rid);
  }

  @Post("zones")
  saveZone(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    return this.catalog.saveZone(u, parse(ZoneSchema, body) as Omit<DeliveryZone, "id"> & { id?: string });
  }

  @Delete("zones/:id")
  deleteZone(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.catalog.deleteZone(u, id);
  }

  // cupons
  @Get("restaurants/:rid/coupons")
  coupons(@Param("rid") rid: string) {
    return this.catalog.listCoupons(rid);
  }

  @Post("coupons")
  saveCoupon(@CurrentUser() u: AuthUser, @Body() body: unknown) {
    return this.catalog.saveCoupon(u, parse(CouponSchema, body) as Omit<Coupon, "id" | "usos" | "receitaGerada"> & { id?: string });
  }

  @Delete("coupons/:id")
  deleteCoupon(@CurrentUser() u: AuthUser, @Param("id") id: string) {
    return this.catalog.deleteCoupon(u, id);
  }

  @Public()
  @Post("public/coupons/validate")
  @HttpCode(200)
  validate(@Body() body: unknown) {
    const b = parse(z.object({ restaurantId: z.string().min(1), codigo: z.string(), subtotal: z.number() }), body);
    return this.catalog.validateCoupon(b.restaurantId, b.codigo, b.subtotal);
  }
}

@Module({ providers: [CatalogService], controllers: [CatalogController], exports: [CatalogService] })
export class CatalogModule {}
