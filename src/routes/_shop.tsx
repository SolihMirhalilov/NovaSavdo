import { Outlet, createFileRoute } from "@tanstack/react-router";
import { Footer } from "@/components/shop/Footer";
import { Header } from "@/components/shop/Header";
import { MobileNav } from "@/components/shop/MobileNav";
import { TryOnBadge } from "@/components/shop/TryOnResult";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_shop")({ component: ShopLayout });

function ShopLayout() {
  const locale = useStore((s) => s.locale);
  return (
    <div key={locale} className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5"><Outlet /></main>
      <Footer />
      <MobileNav />
      <TryOnBadge />
    </div>
  );
}
