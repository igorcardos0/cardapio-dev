"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Link2, Loader2, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { imageFileToDataUrl } from "@/components/shared/kit";
import { cn } from "@/lib/utils";

/** Campo de imagem: upload (vira data URL redimensionada) ou URL externa, com preview */
export function ImageField({
  value,
  onChange,
  label = "Imagem",
  aspect = "aspect-[4/3]",
  maxSize = 1000,
  allowUrl = true,
  round,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  aspect?: string;
  maxSize?: number;
  allowUrl?: boolean;
  round?: boolean;
  className?: string;
}) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [urlMode, setUrlMode] = useState(false);
  const [url, setUrl] = useState("");

  const onFile = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Escolha um arquivo de imagem (JPG, PNG ou WebP)");
      return;
    }
    setLoading(true);
    try {
      onChange(await imageFileToDataUrl(file, maxSize));
    } catch {
      toast.error("Não foi possível ler a imagem");
    } finally {
      setLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex gap-3">
        <label
          htmlFor={inputId}
          className={cn(
            "group relative flex shrink-0 cursor-pointer items-center justify-center overflow-hidden border border-dashed bg-muted/50 transition-colors hover:border-primary hover:bg-brand-soft focus-within:ring-3 focus-within:ring-ring/50",
            round ? "size-20 rounded-full" : cn("w-36 rounded-xl", aspect),
          )}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void onFile(e.dataTransfer.files[0]);
          }}
        >
          {loading ? (
            <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={`Pré-visualização: ${label}`} className="absolute inset-0 size-full object-cover" />
          ) : (
            <ImagePlus className="size-6 text-muted-foreground group-hover:text-brand" aria-hidden />
          )}
          <input ref={fileRef} id={inputId} type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} aria-label={`Enviar ${label.toLowerCase()}`} />
        </label>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">Arraste uma imagem ou clique para enviar. Ela é otimizada automaticamente.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
              <Upload /> Enviar
            </Button>
            {allowUrl && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setUrlMode((v) => !v)} aria-expanded={urlMode}>
                <Link2 /> Usar URL
              </Button>
            )}
            {value && (
              <Button type="button" variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => onChange("")}>
                <Trash2 /> Remover
              </Button>
            )}
          </div>
        </div>
      </div>
      {urlMode && (
        <div className="flex gap-2">
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." aria-label={`URL da ${label.toLowerCase()}`} type="url" />
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              if (!/^https?:\/\//.test(url.trim())) {
                toast.error("Informe uma URL começando com http:// ou https://");
                return;
              }
              onChange(url.trim());
              setUrl("");
              setUrlMode(false);
            }}
          >
            Aplicar
          </Button>
        </div>
      )}
    </div>
  );
}
