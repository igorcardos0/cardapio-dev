"use client";

import { useEffect } from "react";
import { applyThemeToBody, themeStyle } from "@/lib/theme";
import type { Tema } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Aplica o tema do restaurante via CSS variables (tokens shadcn).
 * - `global` (padrão): aplica também no <body>, para dialogs/sheets/toasts herdarem o tema.
 * - `global={false}`: só no container (ex.: preview dentro do frame de celular no painel).
 */
export function ThemeScope({ tema, children, className, global = true }: { tema: Tema; children: React.ReactNode; className?: string; global?: boolean }) {
  useEffect(() => {
    if (!global) return;
    return applyThemeToBody(tema);
  }, [tema, global]);

  return (
    <div style={themeStyle(tema)} className={cn("bg-background font-sans text-foreground", tema.modo === "escuro" && "dark", className)} data-tema={tema.modo}>
      {children}
    </div>
  );
}
