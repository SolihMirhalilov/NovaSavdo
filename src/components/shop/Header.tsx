import type React from "react";
import { Link } from "@tanstack/react-router";
import { Heart, LayoutGrid, MapPin, Phone, ShoppingCart, User, WandSparkles } from "lucide-react";
import { useState } from "react";
import { useT } from "@/lib/i18n";
import { profileService } from "@/lib/services";
import { useStore } from "@/lib/store";
import type { Locale } from "@/lib/types";
import { ThemeToggle } from "@/components/ThemeToggle";
import { CategoryIcon } from "./CategoryIcon";
import { Logo } from "./Logo";
import { SearchBox } from "./SearchBox";
import { SocialIconLinks } from "./SocialLinks";
import { telHref } from "@/lib/contacts";
import { tr, trSetting } from "@/lib/tr";
import { useCustomer } from "@/lib/customerAuth";
import { useAuthText } from "./GoogleSignIn";

export function Header() {
  const t = useT();
  const cartCount = useStore((s) => s.cart.reduce((a, c) => a + c.quantity, 0));
  const favCount = useStore((s) => s.favorites.length);
  const { user } = useCustomer();
  const authText = useAuthText();
  const settings = useStore((s) => s.settings);
  const locale = useStore((s) => s.locale);
  const roots = useStore((s) => s.categories).filter((c) => !c.parentId && c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const [menu, setMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="hidden bg-navy text-xs text-navy-foreground md:block">
        <div className="mx-auto flex h-8 max-w-7xl items-center justify-between px-4">
          <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{trSetting(settings.address)}</span>
          <div className="flex items-center gap-4">
            <Link to="/about" className="font-semibold hover:underline">{tr("О Nuqta")}</Link>
            <a href={telHref(settings.phone)} className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{settings.phone}</a>
            <SocialIconLinks />
            <select value={locale} onChange={(e) => profileService.setLocale(e.target.value as Locale)} className="bg-transparent font-semibold [&>option]:bg-background [&>option]:text-foreground" aria-label={tr("Язык")}>
              <option value="uz">UZ</option><option value="ru">RU</option><option value="en">EN</option>
            </select>
            <ThemeToggle className="rounded p-1 hover:bg-white/10" />
          </div>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 md:flex-nowrap md:gap-4 md:py-3">
        <Logo compact />
        {/* Phone-only controls: language, theme and favourites, each a 40px target. */}
        <div className="ml-auto flex items-center gap-0.5 md:hidden">
          <select value={locale} onChange={(e) => profileService.setLocale(e.target.value as Locale)} className="h-10 rounded-lg bg-transparent px-2 text-sm font-semibold" aria-label={tr("Язык")}><option value="uz">UZ</option><option value="ru">RU</option><option value="en">EN</option></select>
          <ThemeToggle className="grid h-10 w-10 place-items-center rounded-lg hover:bg-muted" />
          <Link to="/favorites" className="relative grid h-10 w-10 place-items-center rounded-lg hover:bg-muted" activeProps={{ className: "text-primary" }} aria-label={t("favorites")}>
            <Heart className="h-5 w-5" />
            {!!favCount && <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-accent-foreground">{favCount}</span>}
          </Link>
        </div>
        <div className="flex w-full min-w-0 items-center gap-2 md:w-auto md:flex-1">
          <button onClick={() => setMenu((v) => !v)} className="hidden h-11 shrink-0 items-center gap-2 rounded-xl bg-primary/10 px-4 text-sm font-semibold text-primary hover:bg-primary/15 md:flex">
            <LayoutGrid className="h-5 w-5" />{t("catalog")}
          </button>
          <SearchBox />
        </div>
        <nav className="hidden shrink-0 items-center gap-1 md:flex">
          <HeaderLink to="/create-your-look" icon={<WandSparkles className="h-5 w-5" />} label={tr("Образ")} />
          <HeaderLink to="/account" icon={<User className="h-5 w-5" />} label={user ? authText("cabinet") : t("account")} />
          <HeaderLink to="/favorites" icon={<Heart className="h-5 w-5" />} label={t("favorites")} badge={favCount} />
          <HeaderLink to="/cart" icon={<ShoppingCart className="h-5 w-5" />} label={t("cart")} badge={cartCount} />
        </nav>
      </div>
      <div className="mx-auto hidden max-w-7xl gap-5 overflow-x-auto px-4 pb-2 text-sm text-muted-foreground scrollbar-none md:flex">
        {roots.map((c) => <Link key={c.id} to="/category/$slug" params={{ slug: c.slug }} className="shrink-0 hover:text-primary">{c.name}</Link>)}
      </div>
      {menu && (
        <div className="absolute inset-x-0 top-full hidden border-b bg-background shadow-xl md:block" onMouseLeave={() => setMenu(false)}>
          <div className="mx-auto grid max-w-7xl grid-cols-4 gap-2 p-4">
            {roots.map((c) => (
              <Link key={c.id} to="/category/$slug" params={{ slug: c.slug }} onClick={() => setMenu(false)} className="flex items-center gap-3 rounded-lg p-3 hover:bg-muted">
                <CategoryIcon name={c.icon} className="h-5 w-5 text-primary" /><span className="text-sm font-medium">{c.name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

function HeaderLink({ to, icon, label, badge }: { to: "/create-your-look" | "/account" | "/favorites" | "/cart"; icon: React.ReactNode; label: string; badge?: number }) {
  return (
    <Link to={to} className="relative flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted" activeProps={{ className: "text-primary" }}>
      {icon}<span>{label}</span>
      {!!badge && <span className="absolute left-6 top-0.5 min-w-5 rounded-full bg-accent px-1.5 text-center text-[11px] font-bold text-accent-foreground">{badge}</span>}
    </Link>
  );
}
