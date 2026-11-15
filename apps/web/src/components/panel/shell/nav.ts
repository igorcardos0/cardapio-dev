import {
  BookOpen,
  Bike,
  ChartColumn,
  ClipboardList,
  CircleUser,
  LayoutDashboard,
  Link2,
  ListChecks,
  Palette,
  Plug,
  Rocket,
  Send,
  Settings,
  Sparkles,
  TicketPercent,
  TrendingUp,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Recurso } from "@cardapio/shared/plans";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** contador de pedidos novos · progresso da configuração (enquanto não publicado) */
  badge?: "pedidos" | "onboarding";
  /** recurso do plano exigido — fora do plano aparece com cadeado e abre o card de upgrade */
  recurso?: Recurso;
}

export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Operação",
    items: [
      { href: "/painel/configurar", label: "Configurar", icon: ListChecks, badge: "onboarding" },
      { href: "/painel", label: "Dashboard", icon: LayoutDashboard },
      { href: "/painel/pedidos", label: "Pedidos", icon: ClipboardList, badge: "pedidos" },
      { href: "/painel/cardapio", label: "Cardápio", icon: BookOpen },
      { href: "/painel/entregas", label: "Entregas", icon: Bike },
    ],
  },
  {
    label: "Vitrine",
    items: [
      { href: "/painel/aparencia", label: "Aparência", icon: Palette },
      { href: "/painel/landing", label: "Landing page", icon: Rocket, recurso: "landing" },
      { href: "/painel/links-rastreados", label: "Links rastreados", icon: Link2, recurso: "links_rastreados" },
      { href: "/painel/cupons", label: "Cupons", icon: TicketPercent },
      { href: "/painel/publicar", label: "Publicar", icon: Send },
    ],
  },
  {
    label: "Gestão",
    items: [
      { href: "/painel/pagamentos", label: "Pagamentos", icon: Wallet },
      { href: "/painel/integracoes", label: "Integrações", icon: Plug },
      { href: "/painel/clientes", label: "Clientes", icon: Users },
      { href: "/painel/relatorios", label: "Relatórios", icon: ChartColumn },
      { href: "/painel/roi", label: "ROI de campanhas", icon: TrendingUp, recurso: "roi_campanhas" },
      { href: "/painel/plano", label: "Meu plano", icon: Sparkles },
      { href: "/painel/configuracoes", label: "Configurações", icon: Settings },
      { href: "/painel/conta", label: "Minha conta", icon: CircleUser },
    ],
  },
];

export function isActive(pathname: string, href: string) {
  if (href === "/painel") return pathname === "/painel";
  return pathname === href || pathname.startsWith(`${href}/`);
}
