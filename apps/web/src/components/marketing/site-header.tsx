"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

const NAV = [
  { href: "/#recursos", label: "Recursos" },
  { href: "/#rastreamento", label: "Rastreamento" },
  { href: "/#comparativo", label: "Comparativo" },
  { href: "/#preco", label: "Preço" },
  { href: "/#exemplos", label: "Exemplos" },
  { href: "/demo", label: "Demo" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full transition-all duration-300",
        scrolled || open ? "border-b border-border/70 bg-background/80 shadow-[0_1px_0_rgba(0,0,0,0.02)] backdrop-blur-xl" : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none" aria-label="Cardápio Pro — início">
          <Logo />
        </Link>

        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button variant="ghost" className="hidden h-9 px-3 sm:inline-flex" render={<Link href="/login" />}>
            Entrar
          </Button>
          <Button className="hidden h-9 gap-1.5 px-4 shadow-sm shadow-orange-600/20 sm:inline-flex" render={<Link href="/login?papel=dono" />}>
            Começar agora <ArrowRight className="size-4" />
          </Button>
          <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border/70 bg-background/95 px-4 pt-2 pb-5 backdrop-blur-xl lg:hidden">
          <nav aria-label="Menu móvel" className="flex flex-col">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-muted">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="outline" className="h-11" render={<Link href="/login" onClick={() => setOpen(false)} />}>
              Entrar
            </Button>
            <Button className="h-11" render={<Link href="/login?papel=dono" onClick={() => setOpen(false)} />}>
              Começar agora
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
