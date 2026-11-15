"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ChefHat, Eye, ShieldCheck, ShoppingBag, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/store/auth";
import { signInDemoAs } from "@/lib/services/auth";
import { DEMO_MODE } from "@/lib/demo";
import { cn } from "@/lib/utils";

/** Seletor de papel flutuante e discreto (modo demo) para alternar visões rapidamente */
export function RoleSwitcher() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { session, login, hydrated } = useAuth();

  // não polui a landing de anúncio nem a página de impressão
  const embedded = typeof window !== "undefined" && (window.self !== window.top || new URLSearchParams(window.location.search).has("preview"));
  if (!DEMO_MODE || !hydrated || embedded || pathname?.startsWith("/lp/")) return null;

  const go = async (role: "cliente" | "dono" | "admin") => {
    setOpen(false);
    if (role === "cliente") {
      login({ role: "cliente", nome: "Cliente demo" });
      router.push("/brasa-burger");
      return;
    }
    try {
      // contas de demonstração do seed da API (dono do restaurante atual ou do Brasa Burger)
      await signInDemoAs(role, session?.restaurantId ?? "rst_1");
      router.push(role === "dono" ? "/painel" : "/admin");
    } catch (e) {
      toast.error("Não foi possível trocar de visão", { description: e instanceof Error ? e.message : undefined });
    }
  };

  const opts = [
    { role: "cliente" as const, label: "Cliente", icon: ShoppingBag },
    { role: "dono" as const, label: "Dono do restaurante", icon: ChefHat },
    { role: "admin" as const, label: "Super admin", icon: ShieldCheck },
  ];

  return (
    <div className={cn("fixed bottom-4 left-4 z-[60] print:hidden", (pathname?.startsWith("/painel") || pathname?.startsWith("/admin")) && "lg:left-[272px]")} data-demo-switcher>
      {open && (
        <div className="mb-2 w-56 rounded-xl border border-zinc-200 bg-white p-1.5 text-zinc-900 shadow-xl" role="menu">
          <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase">Modo demo · trocar visão</p>
          {opts.map((o) => (
            <button
              key={o.role}
              role="menuitem"
              onClick={() => void go(o.role)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:outline-none",
                session?.role === o.role && "font-semibold text-orange-600",
              )}
            >
              <o.icon className="size-4" aria-hidden />
              {o.label}
            </button>
          ))}
          <button onClick={() => { setOpen(false); router.push("/demo"); }} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-zinc-600 hover:bg-zinc-100">
            <Eye className="size-4" aria-hidden /> Roteiro de demonstração
          </button>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Fechar seletor de visão" : "Abrir seletor de visão (demo)"}
        aria-expanded={open}
        className="flex h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white/90 px-3 text-xs font-medium text-zinc-700 shadow-lg backdrop-blur transition hover:bg-white focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:outline-none"
      >
        {open ? <X className="size-3.5" /> : <Eye className="size-3.5" />}
        Demo
      </button>
    </div>
  );
}
