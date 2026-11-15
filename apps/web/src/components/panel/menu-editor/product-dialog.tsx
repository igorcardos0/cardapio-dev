"use client";

import { Controller, useFieldArray, useForm, type Control, type UseFormRegister, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { saveProduct } from "@/lib/services/products";
import { uidLocal } from "./ids";
import type { Category, Product, Selo, SetorImpressao } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ImageField } from "../common/image-field";
import { SELO_LABEL } from "./selos";

const num = (v: unknown) => (v === "" || v === null || v === undefined ? undefined : Number(String(v).replace(",", ".")));

const addonSchema = z.object({
  id: z.string(),
  nome: z.string().trim().min(1, "Informe o nome"),
  preco: z.number({ error: "Preço inválido" }).min(0, "Não pode ser negativo"),
});

const groupSchema = z
  .object({
    id: z.string(),
    nome: z.string().trim().min(1, "Informe o nome do grupo"),
    min: z.number({ error: "Inválido" }).int().min(0),
    max: z.number({ error: "Inválido" }).int().min(1, "Mínimo 1"),
    obrigatorio: z.boolean(),
    opcoes: z.array(addonSchema).min(1, "Adicione ao menos uma opção"),
  })
  .refine((g) => g.max >= g.min, { message: "Máximo deve ser ≥ mínimo", path: ["max"] })
  .refine((g) => !g.obrigatorio || g.min >= 1, { message: "Obrigatório exige mínimo ≥ 1", path: ["min"] });

const SETOR_LABEL: Record<SetorImpressao, string> = { cozinha: "Cozinha", balcao: "Balcão", bar: "Bar" };

const schema = z
  .object({
    nome: z.string().trim().min(2, "Informe o nome do produto").max(60, "Máximo de 60 caracteres"),
    descricao: z.string().trim().max(240, "Máximo de 240 caracteres"),
    categoryId: z.string().min(1, "Escolha a categoria"),
    preco: z.number({ error: "Informe o preço" }).positive("O preço deve ser maior que zero"),
    precoPromocional: z.number({ error: "Preço inválido" }).positive("Deve ser maior que zero").optional(),
    imagemUrl: z.string(),
    selos: z.array(z.enum(["mais-pedido", "novo", "promo", "vegano", "picante"])),
    disponivel: z.boolean(),
    destaque: z.boolean(),
    setor: z.enum(["cozinha", "balcao", "bar"]),
    grupos: z.array(groupSchema),
  })
  .refine((p) => p.precoPromocional === undefined || p.precoPromocional < p.preco, { message: "O preço promocional deve ser menor que o preço normal", path: ["precoPromocional"] });

type Values = z.infer<typeof schema>;

export function ProductDialog({
  open,
  onOpenChange,
  restaurantId,
  categories,
  product,
  defaultCategoryId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  restaurantId: string;
  categories: Category[];
  product?: Product;
  defaultCategoryId?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {open && (
          <ProductForm
            key={product?.id ?? "new"}
            restaurantId={restaurantId}
            categories={categories}
            product={product}
            defaultCategoryId={defaultCategoryId}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProductForm({
  restaurantId,
  categories,
  product,
  defaultCategoryId,
  onDone,
}: {
  restaurantId: string;
  categories: Category[];
  product?: Product;
  defaultCategoryId?: string;
  onDone: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      nome: product?.nome ?? "",
      descricao: product?.descricao ?? "",
      categoryId: product?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? "",
      preco: product?.preco,
      precoPromocional: product?.precoPromocional,
      imagemUrl: product?.imagemUrl ?? "",
      selos: product?.selos ?? [],
      disponivel: product?.disponivel ?? true,
      destaque: product?.destaque ?? false,
      setor: product?.setor ?? "cozinha",
      grupos: product?.grupos ?? [],
    },
  });
  const grupos = useFieldArray({ control, name: "grupos" });

  const onSubmit = handleSubmit(
    async (v) => {
      await saveProduct({
        ...v,
        id: product?.id,
        ordem: product && product.categoryId === v.categoryId ? product.ordem : undefined,
        restaurantId,
        precoPromocional: v.precoPromocional || undefined,
      });
      toast.success(product ? "Produto atualizado" : "Produto criado", { description: v.nome });
      onDone();
    },
    () => toast.error("Revise os campos destacados"),
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-5" noValidate>
      <DialogHeader>
        <DialogTitle>{product ? "Editar produto" : "Novo produto"}</DialogTitle>
        <DialogDescription>As alterações aparecem no cardápio público assim que você salvar.</DialogDescription>
      </DialogHeader>

      <Controller control={control} name="imagemUrl" render={({ field }) => <ImageField label="Foto do produto" value={field.value} onChange={field.onChange} maxSize={900} />} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" error={errors.nome?.message} htmlFor="p-nome" className="sm:col-span-2">
          <Input id="p-nome" placeholder="Ex.: X-Bacon Duplo" aria-invalid={!!errors.nome} {...register("nome")} />
        </Field>
        <Field label="Descrição" error={errors.descricao?.message} htmlFor="p-desc" className="sm:col-span-2">
          <Textarea id="p-desc" rows={3} placeholder="Ingredientes e diferenciais" {...register("descricao")} />
        </Field>
        <Field label="Categoria" error={errors.categoryId?.message}>
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                <SelectTrigger className="w-full" aria-label="Categoria">
                  <SelectValue>{(v: string) => categories.find((c) => c.id === v)?.nome ?? "Escolha"}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Preço (R$)" error={errors.preco?.message} htmlFor="p-preco">
            <Input id="p-preco" inputMode="decimal" placeholder="0,00" aria-invalid={!!errors.preco} {...register("preco", { setValueAs: num })} />
          </Field>
          <Field label="Promocional" error={errors.precoPromocional?.message} htmlFor="p-promo">
            <Input id="p-promo" inputMode="decimal" placeholder="opcional" aria-invalid={!!errors.precoPromocional} {...register("precoPromocional", { setValueAs: num })} />
          </Field>
        </div>
        <Field label="Setor de preparo" className="sm:col-span-2">
          <Controller
            control={control}
            name="setor"
            render={({ field }) => (
              <Select value={field.value} onValueChange={(v) => v && field.onChange(v)}>
                <SelectTrigger className="w-full" aria-label="Setor de preparo">
                  <SelectValue>{(v: SetorImpressao) => SETOR_LABEL[v]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(SETOR_LABEL) as SetorImpressao[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {SETOR_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <p className="text-xs text-muted-foreground">Define em qual impressora o item sai (cozinha, balcão ou bar).</p>
        </Field>
      </div>

      <Controller
        control={control}
        name="selos"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Selos</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(SELO_LABEL) as Selo[]).map((s) => {
                const on = field.value.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={on}
                    onClick={() => field.onChange(on ? field.value.filter((x) => x !== s) : [...field.value, s])}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      on ? "border-primary bg-brand-soft text-brand" : "hover:bg-muted",
                    )}
                  >
                    {SELO_LABEL[s]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Controller
          control={control}
          name="disponivel"
          render={({ field }) => <ToggleRow title="Disponível" hint="Desligue quando esgotar" checked={field.value} onChange={field.onChange} />}
        />
        <Controller
          control={control}
          name="destaque"
          render={({ field }) => <ToggleRow title="Destaque" hint="Aparece no topo do cardápio" checked={field.value} onChange={field.onChange} />}
        />
      </div>

      {/* adicionais */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Grupos de adicionais</p>
            <p className="text-xs text-muted-foreground">Ex.: “Ponto da carne” (obrigatório, 1) ou “Extras” (até 5).</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => grupos.append({ id: uidLocal("grp"), nome: "", min: 0, max: 1, obrigatorio: false, opcoes: [{ id: uidLocal("add"), nome: "", preco: 0 }] })}
          >
            <Plus /> Grupo
          </Button>
        </div>
        {grupos.fields.length === 0 && <p className="rounded-xl border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">Nenhum grupo de adicionais.</p>}
        {grupos.fields.map((g, gi) => (
          <GroupEditor key={g.id} index={gi} control={control} register={register} errors={errors} onRemove={() => grupos.remove(gi)} />
        ))}
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />} Salvar produto
        </Button>
      </DialogFooter>
    </form>
  );
}

function GroupEditor({
  index,
  control,
  register,
  errors,
  onRemove,
}: {
  index: number;
  control: Control<Values>;
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
  onRemove: () => void;
}) {
  const opcoes = useFieldArray({ control, name: `grupos.${index}.opcoes` });
  const ge = errors.grupos?.[index];
  return (
    <div className="space-y-3 rounded-xl border bg-muted/30 p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <Input placeholder="Nome do grupo (ex.: Escolha o pão)" aria-label="Nome do grupo" aria-invalid={!!ge?.nome} {...register(`grupos.${index}.nome`)} />
          {ge?.nome && <p className="mt-1 text-xs text-destructive">{ge.nome.message}</p>}
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label="Remover grupo" onClick={onRemove} className="text-destructive hover:text-destructive">
          <Trash2 />
        </Button>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-20 space-y-1">
          <Label className="text-xs">Mín.</Label>
          <Input inputMode="numeric" aria-invalid={!!ge?.min} {...register(`grupos.${index}.min`, { setValueAs: (v) => num(v) ?? 0 })} />
        </div>
        <div className="w-20 space-y-1">
          <Label className="text-xs">Máx.</Label>
          <Input inputMode="numeric" aria-invalid={!!ge?.max} {...register(`grupos.${index}.max`, { setValueAs: (v) => num(v) ?? 0 })} />
        </div>
        <Controller
          control={control}
          name={`grupos.${index}.obrigatorio`}
          render={({ field }) => (
            <label className="flex h-8 items-center gap-2 text-sm">
              <Switch checked={field.value} onCheckedChange={field.onChange} /> Obrigatório
            </label>
          )}
        />
      </div>
      {(ge?.min || ge?.max || ge?.opcoes?.root || ge?.opcoes?.message) && (
        <p className="text-xs text-destructive">{ge?.min?.message ?? ge?.max?.message ?? ge?.opcoes?.root?.message ?? ge?.opcoes?.message}</p>
      )}
      <ul className="space-y-2">
        {opcoes.fields.map((o, oi) => (
          <li key={o.id} className="flex items-center gap-2">
            <Input className="flex-1" placeholder="Opção (ex.: Bacon extra)" aria-label="Nome da opção" aria-invalid={!!ge?.opcoes?.[oi]?.nome} {...register(`grupos.${index}.opcoes.${oi}.nome`)} />
            <div className="relative w-28">
              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">+R$</span>
              <Input className="pl-9" inputMode="decimal" aria-label="Preço da opção" aria-invalid={!!ge?.opcoes?.[oi]?.preco} {...register(`grupos.${index}.opcoes.${oi}.preco`, { setValueAs: (v) => num(v) ?? 0 })} />
            </div>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Remover opção" disabled={opcoes.fields.length <= 1} onClick={() => opcoes.remove(oi)}>
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
      <Button type="button" variant="ghost" size="sm" onClick={() => opcoes.append({ id: uidLocal("add"), nome: "", preco: 0 })}>
        <Plus /> Opção
      </Button>
    </div>
  );
}

function Field({ label, error, htmlFor, className, children }: { label: string; error?: string; htmlFor?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function ToggleRow({ title, hint, checked, onChange }: { title: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border p-3">
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
