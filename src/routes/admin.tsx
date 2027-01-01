import type React from "react";
import { Link, Outlet, createFileRoute } from "@tanstack/react-router";
import { BarChart3, Boxes, History, FolderTree, Home, Import, Inbox, Layers, LogOut, Menu, MessageCircle, Package, PackageCheck, Percent, Settings, Shirt, ShoppingBag, Sparkles, Store, TrendingUp, Users, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Field } from "@/components/admin/ui";
import { useAdmin } from "@/components/admin/useAdmin";
import { Logo } from "@/components/shop/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { supabase } from "@/integrations/supabase/client";
import { useSupportUnread } from "@/lib/support";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Boshqaruv paneli — Nuqta" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Nuqta do'kon boshqaruvi" },
      { property: "og:title", content: "Boshqaruv paneli — Nuqta" },
      { property: "og:description", content: "Nuqta do'kon boshqaruvi" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLayout,
});

const nav = [
  { to: "/admin", label: "Bosh sahifa", icon: BarChart3 },
  { to: "/admin/analytics", label: "Analitika", icon: BarChart3 },
  { to: "/admin/finance", label: "Daromad va xarajatlar", icon: Wallet },
  { to: "/admin/products", label: "Mahsulotlar", icon: Package },
  { to: "/admin/sellers", label: "Продавцы", icon: Store },
  { to: "/admin/support", label: "Чаты продавцов", icon: MessageCircle },
  { to: "/admin/seller-finance", label: "Финансы продавцов", icon: TrendingUp },
  { to: "/admin/assembly", label: "Точка сборки", icon: PackageCheck },
  { to: "/admin/categories", label: "Kategoriyalar", icon: FolderTree },
  { to: "/admin/orders", label: "Buyurtmalar", icon: ShoppingBag },
  { to: "/admin/customers", label: "Mijozlar", icon: Users },
  { to: "/admin/seller-applications", label: "Старые заявки продавцов", icon: Inbox },
  { to: "/admin/activity", label: "Kim nima qildi", icon: History },
  { to: "/admin/inventory", label: "Ombor", icon: Boxes },
  { to: "/admin/homepage", label: "Bosh sahifa bloklari", icon: Home },
  { to: "/admin/looks", label: "Образы недели", icon: Sparkles },
  { to: "/admin/promotions", label: "Aksiyalar", icon: Percent },
  { to: "/admin/outfit-discounts", label: "Obraz chegirmalari", icon: Shirt },
  { to: "/admin/quantity-discounts", label: "Miqdor chegirmalari", icon: Layers },
  { to: "/admin/import-export", label: "Import / Eksport", icon: Import },
  { to: "/admin/settings", label: "Sozlamalar", icon: Settings },
] as const;

function AdminLayout() {
  const { session, isAdmin, loading } = useAdmin();
  const [open, setOpen] = useState(false);
  const newApplications = useNewApplications(isAdmin);
  const draftShops = useDraftShops(isAdmin);
  const supportUnread = useSupportUnread({ asAdmin: true, enabled: isAdmin });
  if (loading) return <div className="grid min-h-screen place-items-center text-muted-foreground">Yuklanmoqda…</div>;
  if (!session) return <Login />;
  if (!isAdmin)
    return (
      <div className="grid min-h-screen place-items-center p-4 text-center">
        <div className="space-y-3">
          <h1 className="text-xl font-bold">Ruxsat yo'q</h1>
          <p className="text-sm text-muted-foreground">Bu hisobda administrator huquqi yo'q.</p>
          <Btn variant="outline" onClick={() => supabase.auth.signOut()}>
            Chiqish
          </Btn>
        </div>
      </div>
    );
  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col overflow-y-auto overscroll-contain border-r bg-sidebar p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0", open ? "translate-x-0" : "-translate-x-full")}>
        <div className="mb-4 px-2"><Logo /></div>
        <nav className="space-y-0.5">
          {nav.map(({ to, label, icon: I }) => (
            <Link key={to} to={to} onClick={() => setOpen(false)} activeOptions={{ exact: to === "/admin" }} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground md:py-2 hover:bg-sidebar-accent" activeProps={{ className: "bg-sidebar-accent text-primary" }}>
              <I className="h-4 w-4" />{label}
              {to === "/admin/support" && supportUnread > 0 && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground" title="Новые сообщения">{supportUnread}</span>}
              {to === "/admin/sellers" && draftShops > 0 && <span className="ml-auto rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white" title="Ждут публикации">{draftShops}</span>}
              {to === "/admin/seller-applications" && newApplications > 0 && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">{newApplications}</span>}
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
          <button className="-ml-2 grid h-10 w-10 place-items-center rounded-lg hover:bg-muted md:hidden" onClick={() => setOpen(true)} aria-label="Menyu"><Menu className="h-5 w-5" /></button>
          <Link to="/" className="shrink-0 text-sm text-primary">Do'konni ochish →</Link>
          <div className="flex min-w-0 items-center gap-3">
            <ThemeToggle />
            <span className="hidden truncate text-sm text-muted-foreground sm:inline">{session.user.email}</span>
            <Btn variant="ghost" onClick={() => supabase.auth.signOut()} aria-label="Chiqish"><LogOut className="h-4 w-4" /></Btn>
          </div>
        </header>
        <main className="min-w-0 flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** How many seller applications nobody has called yet (0 until db/seller-applications.sql is run). */
function useNewApplications(isAdmin: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    const load = async () => {
      const r = await supabase.from("seller_applications").select("id", { count: "exact", head: true }).eq("status", "new");
      setCount(r.error ? 0 : (r.count ?? 0));
    };
    const refresh = () => void load();
    refresh();
    const id = setInterval(refresh, 60_000);
    window.addEventListener("seller-applications-changed", refresh);
    return () => { clearInterval(id); window.removeEventListener("seller-applications-changed", refresh); };
  }, [isAdmin]);
  return count;
}

/** How many shops sellers opened themselves and nobody has published yet. */
function useDraftShops(isAdmin: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!isAdmin) return;
    const load = async () => {
      const r = await supabase.from("sellers").select("id", { count: "exact", head: true }).eq("status", "draft");
      setCount(r.error ? 0 : (r.count ?? 0));
    };
    const refresh = () => void load();
    refresh();
    const id = setInterval(refresh, 60_000);
    return () => clearInterval(id);
  }, [isAdmin]);
  return count;
}

function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")).trim(),
      password = String(f.get("password"));
    setBusy(true);
    const { data, error } =
      mode === "in"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({
            email,
            password,
            options: { emailRedirectTo: `${window.location.origin}/admin` },
          });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    if (mode === "up" && !data.session)
      toast.success("Elektron pochtangizga tasdiqlash havolasi yuborildi.");
  };
  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-sm space-y-4 rounded-2xl border bg-background p-6"
      >
        <Logo />
        <h1 className="text-xl font-bold">
          {mode === "in" ? "Administrator kirishi" : "Ro'yxatdan o'tish"}
        </h1>
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field
          label="Parol"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === "in" ? "current-password" : "new-password"}
        />
        <Btn type="submit" disabled={busy} className="w-full">
          {mode === "in" ? "Kirish" : "Ro'yxatdan o'tish"}
        </Btn>
        <button
          type="button"
          onClick={() => setMode(mode === "in" ? "up" : "in")}
          className="w-full text-sm text-primary"
        >
          {mode === "in" ? "Hisob yo'qmi? Ro'yxatdan o'ting" : "Hisobingiz bormi? Kiring"}
        </button>
      </form>
    </div>
  );
}
