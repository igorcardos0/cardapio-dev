import { HttpException, Injectable } from "@nestjs/common";
import { uid } from "@cardapio/shared/random";
import type { Category, Coupon, DeliveryZone, Product } from "@cardapio/shared/types";
import { PrismaService } from "../prisma/prisma.service";
import { EventsService } from "../events/events";
import { json, round2, toCategory, toCoupon, toProduct, toZone } from "../common/mapper";
import { notFound } from "../common/errors";
import { assertOwns } from "../auth/scope";
import type { AuthUser } from "../auth/auth.decorators";

export interface CouponValidation {
  ok: boolean;
  coupon?: Coupon;
  desconto: number;
  erro?: string;
}

const brl = (v: number) => v.toFixed(2).replace(".", ",");

@Injectable()
export class CatalogService {
  constructor(private prisma: PrismaService, private events: EventsService) {}

  // ---------- categorias ----------
  async listCategories(restaurantId: string) {
    const rows = await this.prisma.category.findMany({ where: { restaurantId }, orderBy: { ordem: "asc" } });
    return rows.map(toCategory);
  }

  async saveCategory(user: AuthUser, c: Omit<Category, "id" | "ordem"> & { id?: string; ordem?: number }): Promise<Category> {
    assertOwns(user, c.restaurantId);
    if (c.id) {
      const prev = await this.prisma.category.findUnique({ where: { id: c.id }, select: { restaurantId: true } });
      if (prev) assertOwns(user, prev.restaurantId);
    }
    const ordem = c.ordem ?? (await this.prisma.category.count({ where: { restaurantId: c.restaurantId } }));
    const cat: Category = { ...c, id: c.id ?? uid("cat_"), ordem };
    const row = await this.prisma.category.upsert({ where: { id: cat.id }, create: cat, update: { ...cat } });
    this.events.emit("categories", cat.restaurantId, cat.id);
    return toCategory(row);
  }

  async deleteCategory(user: AuthUser, id: string) {
    const c = await this.prisma.category.findUnique({ where: { id } });
    if (!c) throw notFound("Categoria");
    assertOwns(user, c.restaurantId);
    await this.prisma.$transaction([this.prisma.product.deleteMany({ where: { categoryId: id } }), this.prisma.category.delete({ where: { id } })]);
    this.events.emit("categories", c.restaurantId, id);
    this.events.emit("products", c.restaurantId);
    return { ok: true };
  }

  async reorderCategories(restaurantId: string, ids: string[]) {
    const cats = await this.prisma.category.findMany({ where: { restaurantId }, select: { id: true } });
    await this.prisma.$transaction(cats.map((c) => this.prisma.category.update({ where: { id: c.id }, data: { ordem: ids.indexOf(c.id) } })));
    this.events.emit("categories", restaurantId);
    return this.listCategories(restaurantId);
  }

  // ---------- produtos ----------
  async listProducts(restaurantId: string) {
    const rows = await this.prisma.product.findMany({ where: { restaurantId }, orderBy: { ordem: "asc" } });
    return rows.map(toProduct);
  }

  async getProduct(user: AuthUser | undefined, id: string) {
    const p = await this.prisma.product.findUnique({ where: { id } });
    if (!p) throw notFound("Produto");
    assertOwns(user, p.restaurantId);
    return toProduct(p);
  }

  async saveProduct(user: AuthUser, p: Omit<Product, "id" | "ordem"> & { id?: string; ordem?: number }): Promise<Product> {
    assertOwns(user, p.restaurantId);
    if (p.id) {
      const prev = await this.prisma.product.findUnique({ where: { id: p.id }, select: { restaurantId: true } });
      if (prev) assertOwns(user, prev.restaurantId);
    }
    const ordem = p.ordem ?? (await this.prisma.product.count({ where: { categoryId: p.categoryId } }));
    const prod: Product = { ...p, id: p.id ?? uid("prd_"), ordem, preco: round2(p.preco), precoPromocional: p.precoPromocional ? round2(p.precoPromocional) : undefined };
    const data = { ...prod, precoPromocional: prod.precoPromocional ?? null, grupos: json(prod.grupos ?? []), selos: prod.selos ?? [], setor: prod.setor ?? null };
    const row = await this.prisma.product.upsert({ where: { id: prod.id }, create: data, update: data });
    this.events.emit("products", prod.restaurantId, prod.id);
    return toProduct(row);
  }

  async deleteProduct(user: AuthUser, id: string) {
    const p = await this.getProduct(user, id);
    await this.prisma.product.delete({ where: { id } });
    this.events.emit("products", p.restaurantId, id);
    return { ok: true };
  }

  async duplicateProduct(user: AuthUser, id: string) {
    const src = await this.getProduct(user, id);
    const copy: Product = { ...src, id: uid("prd_"), nome: `${src.nome} (cópia)`, ordem: src.ordem + 0.5 };
    await this.prisma.product.create({ data: { ...copy, precoPromocional: copy.precoPromocional ?? null, grupos: json(copy.grupos) } });
    const siblings = await this.prisma.product.findMany({ where: { categoryId: src.categoryId }, orderBy: { ordem: "asc" }, select: { id: true } });
    await this.prisma.$transaction(siblings.map((s, i) => this.prisma.product.update({ where: { id: s.id }, data: { ordem: i } })));
    this.events.emit("products", src.restaurantId, copy.id);
    return this.getProduct(user, copy.id);
  }

  async setAvailability(user: AuthUser, id: string, disponivel: boolean) {
    const p = await this.getProduct(user, id);
    const row = await this.prisma.product.update({ where: { id }, data: { disponivel } });
    this.events.emit("products", p.restaurantId, id);
    return toProduct(row);
  }

  /** reordena produtos dentro de uma categoria (também move produto entre categorias) */
  async reorderProducts(user: AuthUser, categoryId: string, ids: string[]) {
    const cat = await this.prisma.category.findUnique({ where: { id: categoryId } });
    if (!cat) throw notFound("Categoria");
    assertOwns(user, cat.restaurantId);
    const prods = await this.prisma.product.findMany({ where: { id: { in: ids }, restaurantId: cat.restaurantId }, select: { id: true } });
    const valid = new Set(prods.map((p) => p.id));
    await this.prisma.$transaction(ids.filter((pid) => valid.has(pid)).map((pid) => this.prisma.product.update({ where: { id: pid }, data: { categoryId, ordem: ids.indexOf(pid) } })));
    this.events.emit("products", cat.restaurantId);
    return { ok: true };
  }

  // ---------- zonas ----------
  async listZones(restaurantId: string) {
    const rows = await this.prisma.deliveryZone.findMany({ where: { restaurantId } });
    return rows.map(toZone).sort((a, b) => a.bairro.localeCompare(b.bairro, "pt-BR"));
  }

  async saveZone(user: AuthUser, z: Omit<DeliveryZone, "id"> & { id?: string }) {
    assertOwns(user, z.restaurantId);
    if (z.id) {
      const prev = await this.prisma.deliveryZone.findUnique({ where: { id: z.id }, select: { restaurantId: true } });
      if (prev) assertOwns(user, prev.restaurantId);
    }
    const zone: DeliveryZone = { ...z, id: z.id ?? uid("zn_") };
    const row = await this.prisma.deliveryZone.upsert({ where: { id: zone.id }, create: zone, update: zone });
    this.events.emit("zones", zone.restaurantId, zone.id);
    return toZone(row);
  }

  async deleteZone(user: AuthUser, id: string) {
    const z = await this.prisma.deliveryZone.findUnique({ where: { id } });
    if (!z) throw notFound("Zona");
    assertOwns(user, z.restaurantId);
    await this.prisma.deliveryZone.delete({ where: { id } });
    this.events.emit("zones", z.restaurantId, id);
    return { ok: true };
  }

  // ---------- cupons ----------
  async listCoupons(restaurantId: string) {
    const rows = await this.prisma.coupon.findMany({ where: { restaurantId }, orderBy: { validade: "desc" } });
    return rows.map(toCoupon);
  }

  /** upsert que preserva usos/receita */
  async saveCoupon(user: AuthUser, c: Omit<Coupon, "id" | "usos" | "receitaGerada"> & { id?: string; usos?: number; receitaGerada?: number }) {
    assertOwns(user, c.restaurantId);
    const codigo = c.codigo.trim().toUpperCase();
    const dup = await this.prisma.coupon.findFirst({ where: { restaurantId: c.restaurantId, codigo, ...(c.id ? { NOT: { id: c.id } } : {}) } });
    if (dup) throw new HttpException({ statusCode: 409, message: "Já existe um cupom com esse código", code: "duplicado" }, 409);
    const prev = c.id ? await this.prisma.coupon.findUnique({ where: { id: c.id } }) : null;
    if (prev) assertOwns(user, prev.restaurantId);
    const coupon = {
      id: c.id ?? uid("cp_"),
      restaurantId: c.restaurantId,
      codigo,
      tipo: c.tipo,
      valor: c.valor,
      minimo: c.minimo,
      validade: new Date(c.validade),
      limite: c.limite,
      ativo: c.ativo,
      usos: prev?.usos ?? c.usos ?? 0,
      receitaGerada: prev?.receitaGerada ?? c.receitaGerada ?? 0,
    };
    const row = await this.prisma.coupon.upsert({ where: { id: coupon.id }, create: coupon, update: coupon });
    this.events.emit("coupons", coupon.restaurantId, coupon.id);
    return toCoupon(row);
  }

  async deleteCoupon(user: AuthUser, id: string) {
    const c = await this.prisma.coupon.findUnique({ where: { id } });
    if (!c) throw notFound("Cupom");
    assertOwns(user, c.restaurantId);
    await this.prisma.coupon.delete({ where: { id } });
    this.events.emit("coupons", c.restaurantId, id);
    return { ok: true };
  }

  async validateCoupon(restaurantId: string, codigo: string, subtotal: number): Promise<CouponValidation> {
    const row = await this.prisma.coupon.findUnique({ where: { restaurantId_codigo: { restaurantId, codigo: codigo.trim().toUpperCase() } } });
    if (!row) return { ok: false, desconto: 0, erro: "Cupom não encontrado" };
    const c = toCoupon(row);
    if (!c.ativo) return { ok: false, desconto: 0, erro: "Este cupom não está mais ativo" };
    if (new Date(c.validade).getTime() < Date.now()) return { ok: false, desconto: 0, erro: "Cupom expirado" };
    if (c.limite > 0 && c.usos >= c.limite) return { ok: false, desconto: 0, erro: "Cupom esgotado" };
    if (subtotal < c.minimo) return { ok: false, desconto: 0, erro: `Pedido mínimo para este cupom: R$ ${brl(c.minimo)}` };
    const desconto = round2(c.tipo === "percentual" ? (subtotal * c.valor) / 100 : Math.min(c.valor, subtotal));
    return { ok: true, coupon: c, desconto };
  }
}
