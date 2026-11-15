"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Eye, EyeOff, KeyRound, Loader2, LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Panel } from "@/components/shared/kit";
import { useCurrentRestaurant } from "@/hooks/use-current-restaurant";
import { changePassword, signOut } from "@/lib/services/auth";
import { ApiError } from "@/lib/errors";
import { useAuth } from "@/lib/store/auth";
import { cn } from "@/lib/utils";

function forca(s: string) {
  let n = 0;
  if (s.length >= 8) n++;
  if (s.length >= 12) n++;
  if (/[A-Z]/.test(s) && /[a-z]/.test(s)) n++;
  if (/\d/.test(s)) n++;
  if (/[^A-Za-z0-9]/.test(s)) n++;
  return Math.min(4, n);
}
const FORCA = ["Muito fraca", "Fraca", "Razoável", "Boa", "Forte"];
const FORCA_COR = ["bg-rose-500", "bg-rose-500", "bg-amber-500", "bg-emerald-500", "bg-emerald-600"];

export default function ContaPage() {
  const session = useAuth((s) => s.session);
  const { restaurant } = useCurrentRestaurant();
  const router = useRouter();
  const impersonando = !!session?.impersonando;

  return (
    <div className="space-y-6">
      <PageHeader title="Minha conta" description="Seus dados de acesso ao painel e troca de senha." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel title="Acesso">
          <dl className="space-y-3 text-sm">
            <Row icon={UserRound} k="Nome" v={session?.nome} />
            <Row icon={Mail} k="E-mail de login" v={session?.email ?? restaurant?.dono.email} />
            <Row icon={ShieldCheck} k="Perfil" v={session?.role === "admin" ? (impersonando ? `Super admin vendo como ${restaurant?.nome ?? "restaurante"}` : "Super admin") : `Dono · ${restaurant?.nome ?? ""}`} />
          </dl>
          <Button
            variant="outline"
            className="mt-5"
            onClick={() => {
              signOut();
              router.replace("/login");
            }}
          >
            <LogOut /> Sair da conta
          </Button>
        </Panel>

        <Panel title="Trocar senha" description={impersonando ? "Você está impersonando: a troca vale para a SUA conta de admin, não para a do dono." : "Recomendado no primeiro acesso, se você recebeu uma senha temporária."}>
          <PasswordForm />
        </Panel>
      </div>
    </div>
  );
}

function Row({ icon: Icon, k, v }: { icon: typeof Mail; k: string; v?: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{k}</dt>
        <dd className="truncate font-medium">{v || "—"}</dd>
      </div>
    </div>
  );
}

function PasswordForm() {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [conf, setConf] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string>();
  const f = forca(nova);
  const invalida = nova.length > 0 && nova.length < 8;
  const diferente = conf.length > 0 && conf !== nova;
  const igual = nova.length > 0 && nova === atual;
  const ok = atual.length > 0 && nova.length >= 8 && conf === nova && !igual;
  const type = show ? "text" : "password";

  return (
    <form
      className="grid gap-4"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!ok) return;
        setBusy(true);
        setErro(undefined);
        try {
          await changePassword(atual, nova);
          toast.success("Senha alterada", { description: "Use a nova senha no próximo acesso." });
          setAtual("");
          setNova("");
          setConf("");
        } catch (err) {
          const msg = err instanceof ApiError && (err.status === 400 || err.status === 403 || err.code === "credenciais") ? "Senha atual incorreta." : err instanceof Error ? err.message : "Não foi possível alterar a senha";
          setErro(msg);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="senha-atual">Senha atual</Label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input id="senha-atual" type={type} autoComplete="current-password" className="pr-10 pl-8" value={atual} onChange={(e) => setAtual(e.target.value)} aria-invalid={!!erro} />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Ocultar senhas" : "Mostrar senhas"}
            className="absolute top-1/2 right-1.5 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid content-start gap-1.5">
          <Label htmlFor="senha-nova">Nova senha</Label>
          <Input id="senha-nova" type={type} autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} aria-invalid={invalida || igual} aria-describedby="senha-forca" />
          <div id="senha-forca" className="space-y-1" aria-live="polite">
            <div className="flex gap-1" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cn("h-1 flex-1 rounded-full", nova && i < Math.max(1, f) ? FORCA_COR[f] : "bg-muted")} />
              ))}
            </div>
            <p className={cn("text-xs", invalida || igual ? "text-destructive" : "text-muted-foreground")}>{invalida ? "Mínimo de 8 caracteres" : igual ? "A nova senha deve ser diferente da atual" : nova ? FORCA[f] : "Mínimo de 8 caracteres. Misture letras, números e símbolos."}</p>
          </div>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor="senha-conf">Confirmar nova senha</Label>
          <Input id="senha-conf" type={type} autoComplete="new-password" value={conf} onChange={(e) => setConf(e.target.value)} aria-invalid={diferente} />
          {diferente && <p className="text-xs text-destructive">As senhas não conferem</p>}
        </div>
      </div>
      {erro && (
        <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {erro}
        </p>
      )}
      <div>
        <Button type="submit" disabled={!ok || busy}>
          {busy ? <Loader2 className="animate-spin" /> : <KeyRound />} Alterar senha
        </Button>
      </div>
    </form>
  );
}
