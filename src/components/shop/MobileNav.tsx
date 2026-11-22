import { Link } from "@tanstack/react-router";
import { tr } from "@/lib/tr";
import { Heart, Home, LayoutGrid, ShoppingCart, User } from "lucide-react";
import { useStore } from "@/lib/store";

const items = [
  { to: "/", label: "Главная", icon: Home },
  { to: "/catalog", label: "Каталог", icon: LayoutGrid },
  { to: "/cart", label: "Корзина", icon: ShoppingCart },
  { to: "/favorites", label: "Избранное", icon: Heart },
  { to: "/account", label: "Кабинет", icon: User },
] as const;

export function MobileNav() {
  const cartCount = useStore((s) => s.cart.reduce((a, c) => a + c.quantity, 0));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background md:hidden">
      {items.map(({ to, label, icon: I }) => (
        <Link key={to} to={to} activeOptions={{ exact: to === "/" }} className="relative flex flex-col items-center gap-0.5 py-2 text-[11px] text-muted-foreground" activeProps={{ className: "text-primary" }}>
          <I className="h-5 w-5" />{tr(label)}
          {to === "/cart" && cartCount > 0 && <span className="absolute right-1/4 top-1 rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-foreground">{cartCount}</span>}
        </Link>
      ))}
    </nav>
  );
}
