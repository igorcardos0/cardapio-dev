"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowLeft, ArrowRight, Check, ChefHat, Info, Loader2, LogIn, ShieldCheck, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { RestaurantLogo } from "@/components/shared/kit";
import { PlanBadge } from "@/components/shared/plan";
import { listRestaurants } from "@/lib/services/restaurants";
import { signIn, signInDemo, signInDemoAs } from "@/lib/services/auth";
import { useQuery } from "@/lib/services/use-query";
import { useAuth } from "@/lib/store/auth";
import { DEMO_MODE } from "@/lib/demo";
import { ApiError } from "@/lib/errors";
import { SEGMENTO_LABEL } from "@/lib/mock/catalog";
import type { AuthSession, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

type Papel = "cliente" | "dono" | "admin";

/** só aceita caminhos internos (evita open redirect) */
function safeNext(raw: string | null): string | undefined {
  if (!raw) return undefined;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return undefined;
  return raw;
}

const STATUS_LABEL: Record<Restaurant["status"], string> = { ativo: "Ativo", trial: "Em avaliação", suspenso: "Suspenso" };

const schema = z.object({
  email: z.string().trim().min(1, "Informe seu e-mail").email("E-mail inválido"),
  senha: z.string().min(1, "Informe sua senha"),
});
type FormValues = z.infer<typeof schema>;

const errorMessage = (e: unknown) =>
  e instanceof ApiError && (e.status === 401 || e.status === 400) ? "E-mail ou senha incorretos." : e instanceof Error ? e.message : "Não foi possível entrar agora.";

export function LoginScreen() {
  const router = useRouter();
  const sp = useSearchParams();
  const next = safeNext(sp.get("next"));
  const expirada = sp.get("expirada") === "1";
  const papelParam = sp.get("papel");
  const inicial: Papel | null = papelParam === "dono" || papelParam === "admin" || papelParam === "cliente" ? papelParam : null;
  const [papel, setPapel] = useState<Papel | null>(inicial);
  const [entrando, setEntrando] = useState<string | null>(null);
  const login = useAuth((s) => s.login);
  const { data: restaurants, loading } = useQuery(() => listRestaurants(), [], { enabled: DEMO_MODE, live: false });

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: "", senha: "" } });
  const e = form.formState.errors;

  const destino = (s: AuthSession) => {
    if (s.role === "admin") return next && next.startsWith("/admin") ? next : "/admin";
    return next && next.startsWith("/painel") ? next : "/painel";
  };

  const done = (s: AuthSession) => {
    toast.success(`Bem-vindo, ${s.nome.split(" ")[0]}!`, { description: s.role === "admin" ? "Super admin" : undefined });
    router.push(destino(s));
  };

  const onSubmit = form.handleSubmit(async (v) => {
    try {
      done(await signIn(v.email, v.senha));
    } catch (err) {
      form.setError("senha", { message: errorMessage(err) });
    }
  });

  const quick = async (key: string, fn: () => Promise<AuthSession>) => {
    setEntrando(key);
    try {
      done(await fn());
    } catch (err) {
      toast.error("Não foi possível entrar", { description: errorMessage(err) });
    } finally {
      setEntrando(null);
    }
  };

  const entrarCliente = () => {
    login({ role: "cliente", nome: "Cliente demo" });
    toast.success("Você entrou como cliente");
    router.push(next ?? "/brasa-burger");
  };
  const entrarDono = (r: Restaurant) => void quick(r.id, () => signInDemo(r.dono.email));
  const entrarAdmin = () => void quick("admin", () => signInDemoAs("admin"));

  const opcoes: { papel: Papel; titulo: string; desc: string; icon: typeof ShoppingBag; acao?: () => void }[] = [
    { papel: "cliente", titulo: "Cliente", desc: "Pedir no cardápio do Brasa Burger, pagar com Pix e acompanhar o pedido (sem login).", icon: ShoppingBag, acao: entrarCliente },
    { papel: "dono", titulo: "Dono do restaurante", desc: "Painel com pedidos em tempo real, cardápio, aparência, links e relatórios.", icon: ChefHat },
    { papel: "admin", titulo: "Super admin", desc: "Torre de controle: todos os restaurantes, planos, pagamentos, Pix e assinaturas.", icon: ShieldCheck, acao: entrarAdmin },
  ];

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background">
      <div aria-hidden className="pointer-events-none absolute -top-48 left-1/2 h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(251,146,60,0.22),transparent)]" />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" aria-label="Cardápio Pro — início" className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <Logo />
        </Link>
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Voltar ao site
        </Link>
      </header>

      <main className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Entrar no Cardápio Pro</h1>
          <p className="mx-auto mt-3 max-w-lg text-muted-foreground">Acesse o painel do seu restaurante ou o admin da plataforma.</p>
        </div>

        {expirada && (
          <p role="status" className="mx-auto mt-6 w-full max-w-md rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-center text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            Sua sessão expirou. Entre novamente para continuar.
          </p>
        )}

        <form onSubmit={onSubmit} noValidate className="mx-auto mt-8 w-full max-w-md space-y-4 rounded-2xl border bg-card p-6 shadow-sm sm:p-7">
          <div className="space-y-1.5">
            <Label htmlFor="login-email">E-mail</Label>
            <Input id="login-email" type="email" autoComplete="email" inputMode="email" placeholder="voce@restaurante.com.br" aria-invalid={!!e.email} {...form.register("email")} />
            {e.email && <p className="text-xs text-destructive">{e.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="login-senha">Senha</Label>
            <Input id="login-senha" type="password" autoComplete="current-password" aria-invalid={!!e.senha} {...form.register("senha")} />
            {e.senha && (
              <p className="text-xs text-destructive" role="alert">
                {e.senha.message}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <Loader2 className="animate-spin" /> : <LogIn />} Entrar
          </Button>
          <p className="text-center text-xs text-muted-foreground">Esqueceu a senha? Fale com o suporte da plataforma.</p>
        </form>

        {DEMO_MODE && (
          <>
            <div className="mt-12 flex items-center gap-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              <span className="h-px flex-1 bg-border" />
              Acesso rápido de demonstração
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="mt-6 flex flex-col gap-3" role="list">
              {opcoes.map((o) => {
                const selected = papel === o.papel;
                const isDono = o.papel === "dono";
                const busy = (o.papel === "admin" && entrando === "admin") || false;
                return (
                  <div
                    key={o.papel}
                    role="listitem"
                    className={cn(
                      "overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-200",
                      selected ? "border-orange-300 shadow-lg shadow-orange-600/10 ring-4 ring-orange-500/10" : "hover:border-orange-200 hover:shadow-md",
                    )}
                  >
                    <button
                      type="button"
                      disabled={!!entrando}
                      onClick={() => {
                        setPapel(o.papel);
                        o.acao?.();
                      }}
                      aria-expanded={isDono ? selected : undefined}
                      className="group flex w-full items-center gap-4 p-5 text-left focus-visible:bg-muted/60 focus-visible:outline-none disabled:cursor-wait sm:p-6"
                    >
                      <span
                        className={cn(
                          "grid size-14 shrink-0 place-items-center rounded-2xl transition-colors",
                          selected ? "bg-primary text-primary-foreground" : "bg-brand-soft text-brand group-hover:bg-primary group-hover:text-primary-foreground",
                        )}
                      >
                        {busy ? <Loader2 className="size-7 animate-spin" aria-hidden /> : <o.icon className="size-7" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-lg font-bold">{o.titulo}</span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">{o.desc}</span>
                      </span>
                      <ArrowRight className={cn("size-5 shrink-0 text-muted-foreground transition-transform", isDono && selected ? "rotate-90" : "group-hover:translate-x-0.5")} aria-hidden />
                    </button>

                    {isDono && selected && (
                      <div className="border-t bg-muted/30 p-3 sm:p-4">
                        <p className="px-2 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Escolha o restaurante</p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {loading || !restaurants
                            ? Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)
                            : restaurants.map((r) => (
                                <button
                                  key={r.id}
                                  type="button"
                                  disabled={!!entrando}
                                  onClick={() => entrarDono(r)}
                                  className="group/r flex items-center gap-3 rounded-xl border bg-card p-3 text-left transition-all hover:border-orange-300 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-wait"
                                >
                                  <RestaurantLogo src={r.logoUrl} nome={r.nome} size={40} className="ring-1 ring-border" />
                                  <span className="min-w-0 flex-1">
                                    <span className="block truncate text-sm font-semibold">{r.nome}</span>
                                    <span className="block truncate text-xs text-muted-foreground">
                                      {r.dono.nome} · {SEGMENTO_LABEL[r.segmento]}
                                      {r.status !== "ativo" && ` · ${STATUS_LABEL[r.status]}`}
                                    </span>
                                    <PlanBadge plano={r.plano} className="mt-1" />
                                  </span>
                                  {entrando === r.id ? (
                                    <Loader2 className="size-4 animate-spin text-brand" aria-label="Entrando" />
                                  ) : r.id === "rst_1" ? (
                                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-brand">Principal</span>
                                  ) : (
                                    <Check className="size-4 text-transparent group-hover/r:text-brand" aria-hidden />
                                  )}
                                </button>
                              ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-8 flex gap-3 rounded-2xl border border-dashed bg-card/60 p-4 text-sm text-muted-foreground">
              <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
              <p>
                <span className="font-semibold text-foreground">Modo demonstração.</span> Os acessos rápidos entram com as contas de exemplo do servidor (admin e o dono de cada restaurante). O cliente final pede sem login.
                {next && (
                  <>
                    {" "}
                    Depois de entrar você volta para <code className="rounded bg-muted px-1 py-0.5 text-xs">{next}</code>.
                  </>
                )}{" "}
                Quer um passo a passo?{" "}
                <Link href="/demo" className="font-medium text-brand underline-offset-4 hover:underline">
                  Veja o roteiro de demo
                </Link>
                .
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
