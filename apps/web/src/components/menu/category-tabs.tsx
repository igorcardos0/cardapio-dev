"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CategoryIcon } from "@/components/shared/category-icon";
import type { Category } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useTemaUI } from "./tema-ui";

export const sectionId = (categoryId: string) => `cat-${categoryId}`;

/**
 * Scroll spy: observa as seções e devolve a categoria ativa.
 * `lock()` suspende a observação por um instante (durante a rolagem suave após um clique).
 */
export function useScrollSpy(ids: string[]) {
  const [active, setActive] = useState<string | undefined>(undefined);
  const visible = useRef(new Map<string, number>());
  const lockedUntil = useRef(0);
  const key = ids.join("|");

  useEffect(() => {
    const list = key ? key.split("|") : [];
    if (!list.length) return;
    const vis = visible.current;
    vis.clear();
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = e.target.getAttribute("data-cat");
          if (!id) continue;
          if (e.isIntersecting) vis.set(id, e.boundingClientRect.top);
          else vis.delete(id);
        }
        if (Date.now() < lockedUntil.current) return;
        const first = list.find((id) => vis.has(id));
        if (first) setActive(first);
      },
      // faixa de leitura logo abaixo das abas sticky
      { rootMargin: "-150px 0px -55% 0px", threshold: 0 },
    );
    for (const id of list) {
      const el = document.getElementById(sectionId(id));
      if (el) obs.observe(el);
    }
    return () => obs.disconnect();
  }, [key]);

  const select = useCallback((id: string) => {
    lockedUntil.current = Date.now() + 900;
    setActive(id);
    const el = document.getElementById(sectionId(id));
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, []);

  return { active, select };
}

export function CategoryTabs({
  categories,
  active,
  onSelect,
  className,
}: {
  categories: (Category & { total: number })[];
  active?: string;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const current = active ?? categories[0]?.id;
  const t = useTemaUI();
  const estilo = t.estiloAbas;

  // mantém a aba ativa visível na faixa horizontal
  useEffect(() => {
    const box = scroller.current;
    const btn = box?.querySelector<HTMLElement>(`[data-tab="${current}"]`);
    if (!box || !btn) return;
    box.scrollTo({ left: btn.offsetLeft - box.clientWidth / 2 + btn.clientWidth / 2, behavior: "smooth" });
  }, [current]);

  return (
    <nav aria-label="Categorias do cardápio" className={cn("sticky z-20 -mx-4 border-b bg-background/90 px-4 backdrop-blur-md lg:mx-0 lg:rounded-b-[var(--radius)] lg:px-0", className)}>
      <div ref={scroller} className={cn("no-scrollbar flex overflow-x-auto", estilo === "sublinhado" ? "gap-4 sm:gap-6" : "gap-1.5 py-2.5 sm:gap-2")}>
        {categories.map((c) => {
          const on = c.id === current;
          return (
            <button
              key={c.id}
              type="button"
              data-tab={c.id}
              aria-current={on ? "true" : undefined}
              onClick={() => onSelect(c.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 text-sm font-medium whitespace-nowrap transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                estilo === "pilula" && cn("h-9 rounded-full px-3.5", on ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"),
                estilo === "sublinhado" &&
                  cn("h-12 border-b-2 px-0.5 focus-visible:ring-inset", on ? "border-primary font-semibold text-foreground" : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"),
                estilo === "caixa" &&
                  cn("h-9 rounded-[calc(var(--radius)*0.7)] border px-3.5", on ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"),
              )}
            >
              {t.mostrarIconesCategoria && <CategoryIcon name={c.icone} className={cn("hidden size-4 lg:block", estilo === "sublinhado" && on && "text-primary")} />}
              {c.nome}
              <span className={cn("hidden text-xs tabular lg:inline", on ? "opacity-80" : "opacity-60")}>{c.total}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
