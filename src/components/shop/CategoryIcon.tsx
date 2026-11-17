import { Baby, BatteryCharging, CookingPot, Footprints, Gamepad2, Headphones, Package, Shirt, ShoppingBag, Sofa, Sparkles, Watch, type LucideIcon } from "lucide-react";

export const CATEGORY_ICONS: Record<string, LucideIcon> = { Baby, BatteryCharging, CookingPot, Footprints, Gamepad2, Headphones, Package, Shirt, ShoppingBag, Sofa, Sparkles, Watch };
export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const I = CATEGORY_ICONS[name] ?? Package;
  return <I className={className} />;
}
