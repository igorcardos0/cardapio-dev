"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, Mail, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/shared/kit";
import { whatsappLink } from "@/lib/format";
import { cn } from "@/lib/utils";

const noop = () => () => {};
const useOrigin = () => useSyncExternalStore(noop, () => window.location.origin, () => "");

/** texto pronto para mandar ao cliente no WhatsApp */
export function mensagemAcesso({ nome, restaurante, email, senha, origin, slug, reset }: { nome: string; restaurante: string; email: string; senha?: string; origin: string; slug?: string; reset?: boolean }) {
  const primeiro = nome.trim().split(/\s+/)[0] || nome;
  return [
    reset ? `Olá, ${primeiro}! Geramos uma nova senha de acesso ao painel do ${restaurante}.` : `Olá, ${primeiro}! O cardápio digital do ${restaurante} foi criado no Cardápio Pro 🎉`,
    "",
    "Seu acesso ao painel:",
    `🔗 ${origin}/login`,
    `📧 E-mail: ${email}`,
    senha ? `🔑 Senha temporária: ${senha}` : "🔑 Senha: a mesma que você já usa no Cardápio Pro",
    "",
    senha ? "No primeiro acesso, troque a senha em *Minha conta*." : "",
    slug ? `Seu cardápio ficará em ${origin}/${slug} assim que for publicado.` : "",
    "Qualquer dúvida, é só responder aqui!",
  ]
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** e-mail + senha temporária com copiar, mensagem pronta e botão do WhatsApp */
export function AccessCard({
  nome,
  restaurante,
  email,
  senha,
  whatsapp,
  slug,
  reset,
  className,
}: {
  nome: string;
  restaurante: string;
  email: string;
  senha?: string;
  whatsapp?: string;
  slug?: string;
  reset?: boolean;
  className?: string;
}) {
  const origin = useOrigin();
  const [show, setShow] = useState(true);
  const texto = mensagemAcesso({ nome, restaurante, email, senha, origin, slug, reset });

  return (
    <div className={cn("space-y-4 text-left", className)}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Secret icon={Mail} label="E-mail de login" value={email} />
        {senha ? (
          <Secret
            icon={KeyRound}
            label="Senha temporária"
            value={senha}
            mono
            hidden={!show}
            extra={
              <Button type="button" variant="ghost" size="icon-sm" onClick={() => setShow((v) => !v)} aria-label={show ? "Ocultar senha" : "Mostrar senha"}>
                {show ? <EyeOff /> : <Eye />}
              </Button>
            }
          />
        ) : (
          <div className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
            <p className="flex items-center gap-1.5 font-medium text-foreground">
              <KeyRound className="size-4" aria-hidden /> Senha
            </p>
            <p className="mt-1 text-xs">Este e-mail já tinha conta: o cliente continua com a senha atual.</p>
          </div>
        )}
      </div>

      <div className="rounded-xl border bg-muted/40">
        <div className="flex items-center justify-between gap-2 border-b px-3 py-2">
          <p className="text-xs font-semibold text-muted-foreground">Mensagem para o cliente</p>
          <CopyButton value={texto} label="Copiar texto" variant="ghost" />
        </div>
        <pre className="max-h-56 overflow-auto px-3 py-2.5 font-sans text-[13px] leading-relaxed whitespace-pre-wrap">{texto}</pre>
      </div>

      {whatsapp && (
        <Button variant="outline" className="w-full border-emerald-600/30 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-500/10" nativeButton={false} render={<a href={whatsappLink(whatsapp, texto)} target="_blank" rel="noopener noreferrer" />}>
          <MessageCircle /> Enviar no WhatsApp do cliente
        </Button>
      )}
    </div>
  );
}

function Secret({ icon: Icon, label, value, mono, hidden, extra }: { icon: typeof Mail; label: string; value: string; mono?: boolean; hidden?: boolean; extra?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0 rounded-xl border bg-card p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5" aria-hidden /> {label}
      </p>
      <div className="mt-1 flex items-center gap-1">
        <span className={cn("min-w-0 flex-1 truncate text-sm font-semibold", mono && "font-mono tracking-wide")}>{hidden ? "•".repeat(Math.min(12, value.length)) : value}</span>
        {extra}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={`Copiar ${label.toLowerCase()}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            } catch {
              /* sem permissão de clipboard */
            }
          }}
        >
          {copied ? <Check className="text-emerald-600" /> : <Copy />}
        </Button>
      </div>
    </div>
  );
}
