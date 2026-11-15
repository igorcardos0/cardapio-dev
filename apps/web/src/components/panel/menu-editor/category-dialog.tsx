"use client";

import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CATEGORY_ICONS } from "@/components/shared/category-icon";
import { saveCategory } from "@/lib/services/products";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";

const schema = z.object({
  nome: z.string().trim().min(2, "Dê um nome com pelo menos 2 letras").max(40, "Máximo de 40 caracteres"),
  icone: z.string().min(1),
  ativa: z.boolean(),
});
type Values = z.infer<typeof schema>;

export function CategoryDialog({
  open,
  onOpenChange,
  restaurantId,
  category,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  restaurantId: string;
  category?: Category;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {/* key remonta o formulário com os valores certos a cada abertura */}
        {open && <CategoryForm key={category?.id ?? "new"} restaurantId={restaurantId} category={category} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({ restaurantId, category, onDone }: { restaurantId: string; category?: Category; onDone: () => void }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { nome: category?.nome ?? "", icone: category?.icone ?? "Utensils", ativa: category?.ativa ?? true },
  });

  const onSubmit = handleSubmit(async (v) => {
    await saveCategory({ ...v, id: category?.id, ordem: category?.ordem, restaurantId });
    toast.success(category ? "Categoria atualizada" : "Categoria criada");
    onDone();
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <DialogHeader>
        <DialogTitle>{category ? "Editar categoria" : "Nova categoria"}</DialogTitle>
        <DialogDescription>Categorias organizam o cardápio em seções (ex.: Burgers, Bebidas).</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="cat-nome">Nome</Label>
        <Input id="cat-nome" autoFocus placeholder="Ex.: Sobremesas" aria-invalid={!!errors.nome} {...register("nome")} />
        {errors.nome && <p className="text-xs text-destructive">{errors.nome.message}</p>}
      </div>
      <Controller
        control={control}
        name="icone"
        render={({ field }) => (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Ícone</legend>
            <div className="grid grid-cols-7 gap-1.5">
              {Object.entries(CATEGORY_ICONS).map(([name, Icon]) => (
                <button
                  key={name}
                  type="button"
                  aria-label={name}
                  aria-pressed={field.value === name}
                  onClick={() => field.onChange(name)}
                  className={cn(
                    "flex aspect-square items-center justify-center rounded-lg border transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    field.value === name ? "border-primary bg-brand-soft text-brand" : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                </button>
              ))}
            </div>
          </fieldset>
        )}
      />
      <Controller
        control={control}
        name="ativa"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-3 rounded-xl border p-3">
            <span>
              <span className="block text-sm font-medium">Categoria ativa</span>
              <span className="block text-xs text-muted-foreground">Inativas ficam ocultas no cardápio público.</span>
            </span>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" />} Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}
