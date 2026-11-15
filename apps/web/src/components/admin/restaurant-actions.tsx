"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ban, Check, ExternalLink, Eye, Loader2, LogIn, MoreHorizontal, Pencil, Rocket, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { isSlugAvailable, setRestaurantStatus, updateRestaurant, logActivity } from "@/lib/services/restaurants";
import { useAuth } from "@/lib/store/auth";
import { slugify, telefone as maskTelefone, somenteDigitos } from "@/lib/format";
import type { Restaurant } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** "Entrar como restaurante" (impersonação) */
export function useImpersonate() {
  const impersonate = useAuth((s) => s.impersonate);
  const router = useRouter();
  return (r: Pick<Restaurant, "id" | "nome">, destino = "/painel") => {
    // o admin continua com o próprio token; a API aceita admin em qualquer restaurante
    impersonate(r.id);
    void logActivity(r.id, "Super admin", "Super admin entrou no painel (impersonação)").catch(() => undefined);
    toast.info(`Você está vendo o painel como ${r.nome}`);
    router.push(destino);
  };
}

/** Menu de ações por linha / header do restaurante */
export function RestaurantActions({ restaurant, showView = true, trigger }: { restaurant: Restaurant; showView?: boolean; trigger?: "icon" | "button" }) {
  const [editOpen, setEditOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const impersonate = useImpersonate();
  const router = useRouter();
  const suspenso = restaurant.status === "suspenso";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            trigger === "button" ? (
              <Button variant="outline" aria-label={`Ações para ${restaurant.nome}`} />
            ) : (
              <Button variant="ghost" size="icon-sm" aria-label={`Ações para ${restaurant.nome}`} />
            )
          }
        >
          <MoreHorizontal />
          {trigger === "button" && "Ações"}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel className="truncate">{restaurant.nome}</DropdownMenuLabel>
            {showView && (
              <DropdownMenuItem onClick={() => router.push(`/admin/restaurantes/${restaurant.id}`)}>
                <Eye /> Ver detalhes
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={() => window.open(`/${restaurant.slug}`, "_blank", "noopener")}>
              <ExternalLink /> Abrir cardápio
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => window.open(`/lp/${restaurant.slug}`, "_blank", "noopener")}>
              <Rocket /> Abrir landing
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Pencil /> Editar dados
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => impersonate(restaurant)}>
              <LogIn /> Entrar como restaurante
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant={suspenso ? "default" : "destructive"} onClick={() => setStatusOpen(true)}>
            {suspenso ? <RotateCcw /> : <Ban />} {suspenso ? "Reativar restaurante" : "Suspender restaurante"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditRestaurantDialog restaurant={restaurant} open={editOpen} onOpenChange={setEditOpen} />
      <StatusDialog restaurant={restaurant} open={statusOpen} onOpenChange={setStatusOpen} />
    </>
  );
}

export function StatusDialog({ restaurant, open, onOpenChange }: { restaurant: Restaurant; open: boolean; onOpenChange: (o: boolean) => void }) {
  const suspenso = restaurant.status === "suspenso";
  const [pending, setPending] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{suspenso ? `Reativar ${restaurant.nome}?` : `Suspender ${restaurant.nome}?`}</AlertDialogTitle>
          <AlertDialogDescription>
            {suspenso
              ? "O cardápio e a landing voltam a ficar no ar e o restaurante pode receber pedidos novamente."
              : "O cardápio público passa a mostrar uma página de indisponível e nenhum pedido novo poderá ser feito. Você pode reativar a qualquer momento."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            variant={suspenso ? "default" : "destructive"}
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                await setRestaurantStatus(restaurant.id, suspenso ? "ativo" : "suspenso");
                toast.success(suspenso ? `${restaurant.nome} reativado` : `${restaurant.nome} suspenso`);
                onOpenChange(false);
              } finally {
                setPending(false);
              }
            }}
          >
            {pending && <Loader2 className="animate-spin" />}
            {suspenso ? "Reativar" : "Suspender"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

type SlugState = "idle" | "checking" | "ok" | "taken";

/** valida slug em tempo real (debounce) */
export function useSlugCheck(slug: string, exceptId?: string, original?: string) {
  const [state, setState] = useState<{ slug: string; status: SlugState }>({ slug: "", status: "idle" });
  const s = slugify(slug);
  useEffect(() => {
    if (!s || s === original) return;
    let alive = true;
    const t = setTimeout(async () => {
      const ok = await isSlugAvailable(s, exceptId);
      if (alive) setState({ slug: s, status: ok ? "ok" : "taken" });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [s, exceptId, original]);
  if (!s) return "idle" as SlugState;
  if (s === original) return "ok" as SlugState;
  return state.slug === s ? state.status : ("checking" as SlugState);
}

export function SlugHint({ status, slug }: { status: SlugState; slug: string }) {
  const s = slugify(slug);
  return (
    <p className="flex items-center gap-1 text-xs" aria-live="polite">
      {status === "checking" && (
        <>
          <Loader2 className="size-3 animate-spin text-muted-foreground" aria-hidden /> <span className="text-muted-foreground">Verificando disponibilidade…</span>
        </>
      )}
      {status === "ok" && (
        <>
          <Check className="size-3 text-emerald-600" aria-hidden /> <span className="text-emerald-700 dark:text-emerald-400">cardapio.pro/{s} está disponível</span>
        </>
      )}
      {status === "taken" && (
        <>
          <X className="size-3 text-rose-600" aria-hidden /> <span className="text-rose-600">Este endereço já está em uso ou é reservado</span>
        </>
      )}
      {status === "idle" && <span className="text-muted-foreground">Use letras, números e hífens.</span>}
    </p>
  );
}

export function EditRestaurantDialog({ restaurant, open, onOpenChange }: { restaurant: Restaurant; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">{open && <EditForm restaurant={restaurant} onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function EditForm({ restaurant, onDone }: { restaurant: Restaurant; onDone: () => void }) {
  const [nome, setNome] = useState(restaurant.nome);
  const [descricao, setDescricao] = useState(restaurant.descricao);
  const [tel, setTel] = useState(maskTelefone(restaurant.telefone));
  const [slug, setSlug] = useState(restaurant.slug);
  const [pending, setPending] = useState(false);
  const slugStatus = useSlugCheck(slug, restaurant.id, restaurant.slug);
  const valid = nome.trim().length >= 2 && slugStatus === "ok" && somenteDigitos(tel).length >= 10;

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!valid) return;
        setPending(true);
        try {
          await updateRestaurant(restaurant.id, { nome: nome.trim(), descricao: descricao.trim(), telefone: somenteDigitos(tel), slug: slugify(slug) });
          await logActivity(restaurant.id, "Super admin", "Dados do restaurante editados pelo admin");
          toast.success("Restaurante atualizado");
          onDone();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível salvar");
        } finally {
          setPending(false);
        }
      }}
    >
      <DialogHeader>
        <DialogTitle>Editar restaurante</DialogTitle>
        <DialogDescription>Alterar o endereço (slug) muda os links do cardápio e da landing.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-1.5">
        <Label htmlFor="ed-nome">Nome</Label>
        <Input id="ed-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ed-slug">Endereço (slug)</Label>
        <div className="flex items-center rounded-lg border border-input focus-within:ring-3 focus-within:ring-ring/50">
          <span className="pl-2.5 text-sm text-muted-foreground">/</span>
          <Input id="ed-slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} onBlur={() => setSlug(slugify(slug))} className="border-0 pl-0.5 focus-visible:ring-0" aria-invalid={slugStatus === "taken"} />
        </div>
        <SlugHint status={slugStatus} slug={slug} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ed-desc">Descrição</Label>
        <Textarea id="ed-desc" value={descricao} onChange={(e) => setDescricao(e.target.value)} rows={3} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ed-tel">Telefone / WhatsApp</Label>
        <Input id="ed-tel" inputMode="tel" value={tel} onChange={(e) => setTel(maskTelefone(e.target.value))} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!valid || pending}>
          {pending && <Loader2 className="animate-spin" />} Salvar
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RestaurantLinks({ slug }: { slug: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/${slug}`} target="_blank" />}>
        <ExternalLink /> Cardápio
      </Button>
      <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/lp/${slug}`} target="_blank" />}>
        <Rocket /> Landing
      </Button>
    </div>
  );
}
