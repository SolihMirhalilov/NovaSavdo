import { Link } from "@tanstack/react-router";
import { tr } from "@/lib/tr";
import { Home, LayoutGrid, ShoppingCart, User, WandSparkles } from "lucide-react";
import { useStore } from "@/lib/store";

// Phone bottom bar. «Образ» sits in the middle because it is the store's own feature;
// favourites moved to the phone header (heart icon) to keep five easy-to-hit items here.
const items = [
  { to: "/", label: "Главная", icon: Home },
  { to: "/catalog", label: "Каталог", icon: LayoutGrid },
  { to: "/create-your-look", label: "Образ", icon: WandSparkles },
  { to: "/cart", label: "Корзина", icon: ShoppingCart },
  { to: "/account", label: "Кабинет", icon: User },
] as const;

export function MobileNav() {
  const cartCount = useStore((s) => s.cart.reduce((a, c) => a + c.quantity, 0));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-safe backdrop-blur md:hidden">
      <div className="grid h-14 grid-cols-5">
        {items.map(({ to, label, icon: I }) => (
          <Link key={to} to={to} activeOptions={{ exact: to === "/" }} className="relative flex min-w-0 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground" activeProps={{ className: "text-primary" }}>
            {to === "/create-your-look"
              ? <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground"><I className="h-4 w-4" /></span>
              : <I className="h-5 w-5" />}
            <span className="max-w-full truncate px-1">{tr(label)}</span>
            {to === "/cart" && cartCount > 0 && <span className="absolute left-1/2 top-1 ml-1.5 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-accent-foreground">{cartCount}</span>}
          </Link>
        ))}
      </div>
    </nav>
  );
}
