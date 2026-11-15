import { MenuView } from "@/components/menu/menu-view";

export default async function CardapioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <MenuView slug={decodeURIComponent(slug)} />;
}
