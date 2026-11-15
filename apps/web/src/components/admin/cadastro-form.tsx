"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useOnboardingSave } from "@/components/panel/shell/onboarding";
import { updateRestaurant } from "@/lib/services/restaurants";
import { documentoValido, maskDocumento, tipoDocumento } from "@/lib/br";
import { somenteDigitos } from "@/lib/format";
import type { DadosCadastrais, Restaurant } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Draft {
  documento: string;
  razaoSocial: string;
  nomeFantasia: string;
  inscricaoEstadual: string;
  responsavel: string;
  emailFinanceiro: string;
  observacoes: string;
}

const draftDe = (r: Restaurant): Draft => ({
  documento: r.cadastro?.documento ? maskDocumento(r.cadastro.documento) : "",
  razaoSocial: r.cadastro?.razaoSocial ?? "",
  nomeFantasia: r.cadastro?.nomeFantasia ?? r.nome,
  inscricaoEstadual: r.cadastro?.inscricaoEstadual ?? "",
  responsavel: r.cadastro?.responsavel ?? r.dono.nome,
  emailFinanceiro: r.cadastro?.emailFinanceiro ?? "",
  observacoes: r.cadastro?.observacoes ?? "",
});

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Dados cadastrais (DadosCadastrais) editáveis — usado no detalhe do admin e em /painel/configuracoes.
 * `admin` mostra as observações internas.
 */
export function CadastroForm({ restaurant: r, admin, className }: { restaurant: Restaurant; admin?: boolean; className?: string }) {
  const [d, setD] = useState<Draft>(() => draftDe(r));
  const [base, setBase] = useState<Draft>(() => draftDe(r));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const set = (k: keyof Draft) => (v: string) => setD((x) => ({ ...x, [k]: v }));
  const dirty = JSON.stringify(d) !== JSON.stringify(base);

  const docErro = d.documento && !documentoValido(d.documento) ? "CPF ou CNPJ inválido (confira os dígitos)" : !d.documento && tried ? "Informe o CPF ou CNPJ" : undefined;
  const emailErro = d.emailFinanceiro && !EMAIL.test(d.emailFinanceiro) ? "E-mail inválido" : undefined;

  const save = async (): Promise<boolean> => {
    setTried(true);
    if (!d.documento || !documentoValido(d.documento) || emailErro) {
      toast.error("Confira os dados cadastrais");
      return false;
    }
    setBusy(true);
    try {
      const cadastro: DadosCadastrais = {
        ...(r.cadastro ?? {}),
        tipo: tipoDocumento(d.documento),
        documento: somenteDigitos(d.documento),
        razaoSocial: d.razaoSocial.trim() || undefined,
        nomeFantasia: d.nomeFantasia.trim() || undefined,
        inscricaoEstadual: d.inscricaoEstadual.trim() || undefined,
        responsavel: d.responsavel.trim() || undefined,
        emailFinanceiro: d.emailFinanceiro.trim() || undefined,
        observacoes: admin ? d.observacoes.trim() || undefined : r.cadastro?.observacoes,
      };
      await updateRestaurant(r.id, { cadastro });
      setBase(d);
      toast.success("Dados cadastrais salvos");
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar");
      return false;
    } finally {
      setBusy(false);
    }
  };

  // barra de configuração guiada: salva se houver alteração
  useOnboardingSave(() => (dirty ? save() : true));

  const tipo = d.documento ? tipoDocumento(d.documento) : undefined;

  return (
    <form
      className={cn("grid gap-4 sm:grid-cols-2", className)}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <F id="cad-doc" label={tipo === "cpf" ? "CPF" : tipo === "cnpj" ? "CNPJ" : "CPF ou CNPJ"} error={docErro}>
        <Input id="cad-doc" inputMode="numeric" placeholder="00.000.000/0000-00" value={d.documento} onChange={(e) => set("documento")(maskDocumento(e.target.value))} aria-invalid={!!docErro} />
      </F>
      <F id="cad-ie" label="Inscrição estadual" hint="Opcional">
        <Input id="cad-ie" placeholder="Isento" value={d.inscricaoEstadual} onChange={(e) => set("inscricaoEstadual")(e.target.value)} />
      </F>
      <F id="cad-razao" label="Razão social" className="sm:col-span-2">
        <Input id="cad-razao" value={d.razaoSocial} onChange={(e) => set("razaoSocial")(e.target.value)} />
      </F>
      <F id="cad-fantasia" label="Nome fantasia">
        <Input id="cad-fantasia" value={d.nomeFantasia} onChange={(e) => set("nomeFantasia")(e.target.value)} />
      </F>
      <F id="cad-resp" label="Responsável legal">
        <Input id="cad-resp" value={d.responsavel} onChange={(e) => set("responsavel")(e.target.value)} />
      </F>
      <F id="cad-email" label="E-mail financeiro" hint="Recebe faturas e notas fiscais" error={emailErro} className="sm:col-span-2">
        <Input id="cad-email" type="email" value={d.emailFinanceiro} onChange={(e) => set("emailFinanceiro")(e.target.value)} aria-invalid={!!emailErro} />
      </F>
      {admin && (
        <F id="cad-obs" label="Observações internas" hint="Só o admin vê" className="sm:col-span-2">
          <Textarea id="cad-obs" rows={3} value={d.observacoes} onChange={(e) => set("observacoes")(e.target.value)} />
        </F>
      )}
      <div className="flex items-center gap-2 sm:col-span-2">
        <Button type="submit" disabled={busy || !dirty}>
          {busy ? <Loader2 className="animate-spin" /> : <Save />} Salvar dados cadastrais
        </Button>
        {dirty && (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setD(base)}>
            Descartar
          </Button>
        )}
      </div>
    </form>
  );
}

function F({ id, label, hint, error, className, children }: { id: string; label: string; hint?: string; error?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}
