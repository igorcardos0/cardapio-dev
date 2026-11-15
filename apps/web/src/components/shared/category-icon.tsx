import {
  Beef, Cake, Candy, CircleDot, Coffee, Croissant, CupSoda, Fish, GlassWater, IceCreamBowl, IceCreamCone, Leaf, Package, Pizza,
  Salad, Sandwich, Soup, Sparkles, Star, Utensils, Wine, type LucideIcon,
} from "lucide-react";

/** ícones disponíveis para categorias (nome salvo em Category.icone) */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Package, Beef, Utensils, CupSoda, IceCreamCone, Cake, Fish, CircleDot, Soup, Pizza, Sparkles, Candy, Wine, IceCreamBowl,
  Salad, GlassWater, Leaf, Sandwich, Croissant, Coffee, Star,
};

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = CATEGORY_ICONS[name] ?? Utensils;
  return <Icon className={className} aria-hidden />;
}
