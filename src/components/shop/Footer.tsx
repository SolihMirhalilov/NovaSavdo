import { Link } from "@tanstack/react-router";
import { useStore } from "@/lib/store";
import { Logo } from "./Logo";
import { tr, trSetting } from "@/lib/tr";
import { telHref } from "@/lib/contacts";
import { SocialList } from "./SocialLinks";
import { useAuthText } from "./GoogleSignIn";

export function Footer() {
  const s = useStore((x) => x.settings);
  const roots = useStore((x) => x.categories).filter((c) => !c.parentId).slice(0, 7);
  return (
    <footer className="mt-16 border-t bg-muted pb-[calc(var(--mobile-nav-h)+1rem)] md:pb-0">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3"><Logo /><p className="text-sm text-muted-foreground">{tr("Всё, что нужно. Оформите заказ — мы позвоним для подтверждения. Оплата при получении.")}</p><Link to="/about" className="block text-sm font-semibold text-primary hover:underline">{tr("О Nuqta")}</Link><a href="/sellers" className="block text-sm font-semibold text-primary hover:underline">{tr("Продавцам")}</a></div>
        <div><h3 className="mb-3 font-bold">{tr("Категории")}</h3><ul className="space-y-1.5 text-sm text-muted-foreground">{roots.map((c) => <li key={c.id}><Link to="/category/$slug" params={{ slug: c.slug }} className="hover:text-primary">{c.name}</Link></li>)}</ul></div>
        <div><h3 className="mb-3 font-bold">{tr("Контакты")}</h3><ul className="space-y-1.5 text-sm text-muted-foreground"><li><a href={telHref(s.phone)} className="hover:text-primary">{s.phone}</a></li><li>{trSetting(s.address)}</li><li>{trSetting(s.workingHours)}</li></ul></div>
        <div><h3 className="mb-3 font-bold">{tr("Мы в соцсетях")}</h3><SocialList /></div>
      </div>
      <div className="border-t py-4 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {s.storeName === "Nova Savdo" ? "Nuqta" : s.storeName} · <Link to="/privacy" className="hover:text-primary hover:underline"><PrivacyLabel /></Link></div>
    </footer>
  );
}

function PrivacyLabel() {
  return <>{useAuthText()("privacy")}</>;
}
