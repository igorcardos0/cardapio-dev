"use client";

import { useState } from "react";
import { CircleCheck, Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Campo de segredo write-only: a API nunca devolve o valor, só se está configurado.
 * Configurado → mostra "configurado" + Trocar/Remover. Ao trocar, o novo valor vai no próximo "Salvar".
 */
export function SecretField({
  id,
  label,
  configured,
  value,
  onChange,
  placeholder,
  hint,
  onRemove,
  removing,
}: {
  id: string;
  label: string;
  configured: boolean;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  onRemove?: () => void;
  removing?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [show, setShow] = useState(false);
  const aberto = !configured || editing;

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {aberto ? (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              id={id}
              type={show ? "text" : "password"}
              className="pr-9 font-mono text-[13px]"
              placeholder={configured ? "Cole o novo valor" : placeholder}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
              aria-label={show ? "Ocultar" : "Mostrar"}
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          {configured && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onChange("");
                setEditing(false);
              }}
            >
              Cancelar
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2">
          <span className="inline-flex flex-1 items-center gap-1.5 text-sm font-medium text-emerald-700">
            <CircleCheck className="size-4" aria-hidden /> Configurado
            <span className="font-mono text-xs font-normal text-muted-foreground">••••••••••••</span>
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            Trocar
          </Button>
          {onRemove && (
            <Button type="button" variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={onRemove} disabled={removing}>
              {removing ? <Loader2 className="animate-spin" /> : <Trash2 />} Remover
            </Button>
          )}
        </div>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
