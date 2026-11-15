"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BadgeDollarSign,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Radar,
  ReceiptText,
  Search,
  Settings,
  Store,
  TowerControl,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/store/auth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { RestaurantLogo } from "@/components/shared/kit";
import { useRestaurants } from "./common";

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/restaurantes", label: "Restaurantes", icon: Store },
  { href: "/admin/pedidos", label: "Pedidos", icon: ReceiptText },
  { href: "/admin/pagamentos", label: "Pagamentos", icon: CreditCard },
  { href: "/admin/pix", label: "Pix trackeado", icon: QrCode },
  { href: "/admin/tracking", label: "Tracking", icon: Radar },
  { href: "/admin/assinaturas", label: "Assinaturas", icon: BadgeDollarSign },
  { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
];

function isActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";
  return (
    <div className="flex h-full flex-col">
      <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5 px-5 py-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
        <span className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <TowerControl className="size-4" aria-hidden />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-white">Cardápio Pro</span>
          <span className="block text-[11px] text-sidebar-foreground/60">Torre de controle</span>
        </span>
      </Link>
      <nav aria-label="Admin" className="flex-1 space-y-0.5 px-3">
        {NAV.map((n) => {
          const active = isActive(pathname, n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:outline-none",
                active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
              )}
            >
              {active && <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-sidebar-primary" aria-hidden />}
              <n.icon className={cn("size-4", active ? "text-sidebar-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground")} aria-hidden />
              {n.label}
            </Link>
          );
        })}
      </nav>
      <div className="m-3 rounded-xl border border-sidebar-border bg-sidebar-accent/60 p-3 text-xs text-sidebar-foreground/70">
        <p className="flex items-center gap-1.5 font-medium text-sidebar-foreground">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
          </span>
          Ao vivo
        </p>
        <p className="mt-1">Pedidos do Brasa Burger entram a cada 30–60 s (simulação).</p>
      </div>
    </div>
  );
}

function QuickSearch() {
  const { data } = useRestaurants();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return (data ?? []).filter((r) => r.nome.toLowerCase().includes(t) || r.slug.includes(t) || r.endereco.cidade.toLowerCase().includes(t)).slice(0, 6);
  }, [q, data]);
  const pedido = /^#?\d+$/.test(q.trim()) ? q.trim().replace("#", "") : null;
  const items: { key: string; label: React.ReactNode; go: () => void }[] = [
    ...results.map((r) => ({
      key: r.id,
      label: (
        <span className="flex items-center gap-2">
          <RestaurantLogo src={r.logoUrl} nome={r.nome} size={20} />
          {r.nome}
          <span className="text-xs text-muted-foreground">/{r.slug}</span>
        </span>
      ),
      go: () => router.push(`/admin/restaurantes/${r.id}`),
    })),
    ...(q.trim()
      ? [
          {
            key: "pedidos",
            label: <span>{pedido ? `Buscar pedido #${pedido}` : `Buscar "${q.trim()}" em pedidos`}</span>,
            go: () => router.push(`/admin/pedidos?busca=${encodeURIComponent(q.trim())}`),
          },
        ]
      : []),
  ];
  const choose = (i: number) => {
    items[i]?.go();
    setQ("");
    setOpen(false);
    ref.current?.blur();
  };

  return (
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        ref={ref}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(items.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            choose(active);
          } else if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Buscar restaurante ou pedido #…"
        aria-label="Busca rápida"
        role="combobox"
        aria-expanded={open && items.length > 0}
        aria-controls="admin-quick-search"
        className="h-9 bg-muted/50 pl-8"
      />
      {open && items.length > 0 && (
        <ul id="admin-quick-search" role="listbox" className="absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-xl border bg-popover p-1 text-sm shadow-lg">
          {items.map((it, i) => (
            <li
              key={it.key}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(i);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn("cursor-pointer rounded-lg px-2.5 py-2", i === active && "bg-muted")}
            >
              {it.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Profile() {
  const { session, logout } = useAuth();
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" className="h-9 gap-2 px-1.5" aria-label="Perfil" />}>
        <span className="flex size-7 items-center justify-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900">SA</span>
        <span className="hidden text-sm font-medium sm:inline">{session?.nome ?? "Super admin"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            <span className="block font-medium text-foreground">{session?.nome ?? "Super admin"}</span>
            <span className="block text-xs font-normal">Dono da plataforma</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push("/admin/configuracoes")}>
          <Settings /> Configurações
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => {
            logout();
            router.push("/login");
          }}
        >
          <LogOut /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:block">
        <SidebarNav />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-64 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="sr-only">Menu do admin</SheetTitle>
          <SidebarNav onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
            <Menu />
          </Button>
          <QuickSearch />
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden rounded-full border bg-muted/60 px-2 py-0.5 text-[11px] font-medium text-muted-foreground md:inline">Super admin</span>
            <Profile />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
