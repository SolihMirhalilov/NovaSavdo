import type React from "react";
import { Link, Outlet, createFileRoute } from "@tanstack/react-router";
import {
  BarChart3,
  Boxes,
  FileUp,
  LogOut,
  Menu,
  MessageCircle,
  Package,
  Percent,
  ShoppingBag,
  Store,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Field, Select } from "@/components/admin/ui";
import { GoogleSignInButton } from "@/components/shop/GoogleSignIn";
import { OpenShop } from "@/components/seller/OpenShop";
import { ProfileReminder } from "@/components/seller/ProfileReminder";
import { ShopStatusCard } from "@/components/seller/ShopStatusCard";
import { Logo } from "@/components/shop/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { SellerContext, useSellerAccount } from "@/lib/sellers";
import { showMoneyPage } from "@/lib/sellerTools";
import { useSupportUnread } from "@/lib/support";
import { useStore } from "@/lib/store";
import { setRenderLocale, tr, trf } from "@/lib/tr";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/seller")({
  ssr: false,
  head: () => ({
    meta: [{ title: tr("Кабинет продавца — Nuqta") }, { name: "robots", content: "noindex" }],
  }),
  component: SellerLayout,
});

const nav = [
  { to: "/seller", label: "Заказы", icon: ShoppingBag },
  { to: "/seller/products", label: "Товары", icon: Package },
  { to: "/seller/stock", label: "Склад", icon: Boxes },
  { to: "/seller/import", label: "Загрузка списком", icon: FileUp },
  { to: "/seller/report", label: "Отчёт", icon: BarChart3 },
  { to: "/seller/finance", label: "Финансы", icon: TrendingUp },
  { to: "/seller/money", label: "Деньги", icon: Wallet },
  { to: "/seller/promo", label: "Скидки", icon: Percent },
  { to: "/seller/profile", label: "Магазин", icon: Store },
  { to: "/seller/support", label: "Поддержка", icon: MessageCircle },
] as const;

const PICK_KEY = "nuqta.seller.current";

function SellerLayout() {
  const locale = useStore((s) => s.locale);
  // Same as the shop layout: every tr() below uses the language of this render.
  setRenderLocale(locale);
  const { session, sellers, loading, reload } = useSellerAccount();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState("");
  useEffect(() => {
    setPick(localStorage.getItem(PICK_KEY) ?? "");
  }, []);
  // Only shops linked to this account can be picked; the saved choice is just a preference.
  const seller = sellers.find((s) => s.id === pick) ?? sellers[0];
  const unread = useSupportUnread({ sellerId: seller?.id, enabled: !!session && !!seller });
  if (loading)
    return (
      <div className="grid min-h-screen place-items-center text-muted-foreground">
        {tr("Загрузка…")}
      </div>
    );
  if (!session) return <Login />;
  if (!seller) return <NoShop onOpened={reload} />;
  const choose = (id: string) => {
    localStorage.setItem(PICK_KEY, id);
    setPick(id);
  };
  return (
    <SellerContext.Provider value={{ seller, reload }}>
      <div key={locale} className="flex min-h-screen bg-muted/40">
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-40 w-64 shrink-0 border-r bg-sidebar p-3 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0",
            open ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="mb-2 px-2">
            <Logo />
          </div>
          <div className="mb-4 px-2">
            {sellers.length > 1 ? (
              <Select
                value={seller.id}
                onChange={(e) => choose(e.target.value)}
                aria-label={tr("Магазин")}
              >
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="text-sm font-semibold">{seller.name}</div>
            )}
            {seller.status === "draft" && (
              <p className="mt-2 rounded-lg bg-amber-500/10 p-2 text-xs text-amber-700 dark:text-amber-400">
                {tr("Магазин ещё не опубликован. Покупатели его пока не видят.")}
              </p>
            )}
            {seller.status === "paused" && (
              <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
                {tr("Магазин приостановлен администратором. Товары не видны покупателям.")}
                {seller.status_note && (
                  <>
                    {" "}
                    {tr("Причина:")} {seller.status_note}
                  </>
                )}
              </p>
            )}
          </div>
          <nav className="space-y-0.5">
            {nav
              // While a shop takes payment itself (trial), there is nothing to settle with Nuqta yet.
              .filter((n) => n.to !== "/seller/money" || showMoneyPage(seller))
              .map(({ to, label, icon: I }) => (
                <Link
                  key={to}
                  to={to}
                  onClick={() => setOpen(false)}
                  activeOptions={{ exact: to === "/seller" }}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent"
                  activeProps={{ className: "bg-sidebar-accent text-primary" }}
                >
                  <I className="h-4 w-4" />
                  {tr(label)}
                  {to === "/seller/support" && unread > 0 && (
                    <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                      {unread}
                    </span>
                  )}
                </Link>
              ))}
          </nav>
        </aside>
        {open && (
          <div
            className="fixed inset-0 z-30 bg-foreground/30 md:hidden"
            onClick={() => setOpen(false)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b bg-background px-4">
            <button className="md:hidden" onClick={() => setOpen(true)} aria-label={tr("Меню")}>
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="text-sm text-primary">
              {tr("Открыть магазин →")}
            </Link>
            <div className="flex min-w-0 items-center gap-3">
              <ThemeToggle />
              <span className="truncate text-sm text-muted-foreground">{session.user.email}</span>
              <Btn variant="ghost" onClick={() => supabase.auth.signOut()} aria-label={tr("Выйти")}>
                <LogOut className="h-4 w-4" />
              </Btn>
            </div>
          </header>
          <main className="min-w-0 flex-1 p-4 md:p-6">
            {seller.status === "active" ? (
              <ProfileReminder seller={seller} />
            ) : (
              <ShopStatusCard seller={seller} />
            )}
            <Outlet key={seller.id} />
          </main>
        </div>
      </div>
    </SellerContext.Provider>
  );
}

/** A signed-in account with no shop yet: open one right here. */
function NoShop({ onOpened }: { onOpened: () => void }) {
  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 p-4">
      <div className="w-full max-w-xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Logo />
          <Btn variant="ghost" onClick={() => supabase.auth.signOut()} className="text-muted-foreground">
            <LogOut className="h-4 w-4" />
            {tr("Выйти")}
          </Btn>
        </div>
        <OpenShop next="/seller" onOpened={onOpened} />
      </div>
    </div>
  );
}

function Login() {
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: String(f.get("email")).trim(),
      password: String(f.get("password")),
    });
    setBusy(false);
    if (error) toast.error(error.message);
  };
  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 p-4">
      <div className="w-full max-w-sm space-y-4 rounded-2xl border bg-background p-6">
        <Logo />
        <h1 className="text-xl font-bold">{tr("Кабинет продавца")}</h1>
        <GoogleSignInButton next="/seller" className="w-full" />
        <form onSubmit={submit} className="space-y-3 border-t pt-4">
          <Field label={tr("Почта")} name="email" type="email" required autoComplete="email" />
          <Field
            label={tr("Пароль")}
            name="password"
            type="password"
            required
            autoComplete="current-password"
          />
          <Btn type="submit" disabled={busy} className="w-full">
            {tr("Войти")}
          </Btn>
        </form>
        <p className="text-xs text-muted-foreground">
          {tr("Нет магазина в Nuqta? Войдите через Google и откройте его здесь же: кабинет откроется сразу.")}
        </p>
      </div>
    </div>
  );
}
