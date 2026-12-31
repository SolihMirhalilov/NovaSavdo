import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { Footer } from "@/components/shop/Footer";
import { Header } from "@/components/shop/Header";
import { MobileNav } from "@/components/shop/MobileNav";
import { TryOnBadge } from "@/components/shop/TryOnResult";
import { logShopVisit } from "@/lib/shopPage";
import { useStore } from "@/lib/store";
import { setRenderLocale } from "@/lib/tr";

export const Route = createFileRoute("/_shop")({ component: ShopLayout });

function ShopLayout() {
  const locale = useStore((s) => s.locale);
  // A shop's link to one item or a look carries ?from=<shop>; count it once, wherever it lands.
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("from");
    if (from) logShopVisit(from, "ref");
  }, []);
  // Set before the children render, so every tr() below uses the same language as this render.
  setRenderLocale(locale);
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
