import Link from "next/link";
import { Logo } from "./logo";

const COLS = [
  {
    titulo: "Produto",
    links: [
      { href: "/#recursos", label: "Recursos" },
      { href: "/#rastreamento", label: "Rastreamento de anúncios" },
      { href: "/#preco", label: "Preço" },
      { href: "/#faq", label: "Perguntas frequentes" },
    ],
  },
  {
    titulo: "Demonstração",
    links: [
      { href: "/lp/brasa-burger", label: "Landing de exemplo" },
      { href: "/brasa-burger", label: "Cardápio de exemplo" },
      { href: "/login?papel=dono&next=%2Fpainel", label: "Painel do restaurante" },
      { href: "/login?papel=admin&next=%2Fadmin", label: "Super admin" },
      { href: "/demo", label: "Roteiro de demo" },
    ],
  },
  {
    titulo: "Exemplos",
    links: [
      { href: "/lp/sakura-sushi", label: "Sakura Sushi" },
      { href: "/lp/nonna-pizzaria", label: "Nonna Pizzaria" },
      { href: "/lp/acai-da-praia", label: "Açaí da Praia" },
      { href: "/lp/padaria-pao-quente", label: "Padaria Pão Quente" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t bg-background">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)] lg:px-8">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            Cardápio digital, PDV e rastreamento do anúncio até o Pix pago. Feito para restaurantes que querem vender direto, sem comissão.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.titulo}>
            <p className="text-sm font-semibold">{c.titulo}</p>
            <ul className="mt-4 space-y-2.5">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-sm text-muted-foreground transition-colors hover:text-foreground">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Cardápio Pro. Ambiente de demonstração com dados fictícios.</p>
          <p>Feito em Indaiatuba · SP</p>
        </div>
      </div>
    </footer>
  );
}
