import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronRight, EyeOff, Send, Store, WandSparkles } from "lucide-react";
import { InstagramIcon } from "@/components/shop/SocialLinks";
import { useEffect, useState } from "react";
import { ProductGrid } from "@/components/shop/ProductCard";
import { fetchSellerProducts } from "@/lib/db";
import { fetchShopPreview, fetchShops, logShopVisit, type ShopInfo } from "@/lib/shopPage";
import { useCatalogStatus, useStore } from "@/lib/store";
import { tr, trf } from "@/lib/tr";
import type { Product } from "@/lib/types";

export const Route = createFileRoute("/_shop/shop/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.slug.toUpperCase()} — Nuqta` },
      {
        name: "description",
        content:
          "Вещи магазина в Nuqta: соберите образ с вещами разных магазинов и купите одним заказом.",
      },
      { property: "og:title", content: `${params.slug.toUpperCase()} — Nuqta` },
      { property: "og:type", content: "website" },
    ],
  }),
  component: ShopPage,
});

/** A shop's own page in nuqta: its logo, its items and a way into the look builder. Its link counts visits. */
function ShopPage() {
  const { slug } = Route.useParams();
  const products = useStore((s) => s.products);
  const status = useCatalogStatus();
  const locale = useStore((s) => s.locale);
  const [shop, setShop] = useState<ShopInfo | null | undefined>(undefined);
  // A shop that isn't published yet, shown to its owner and the admin as buyers will see it.
  const [preview, setPreview] = useState<{ status: string; items: Product[] } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setShop(undefined);
    setPreview(null);
    (async () => {
      const all = await fetchShops().catch(() => [] as ShopInfo[]);
      const found = all.find((s) => s.slug === slug.toLowerCase());
      if (found) return found;
      const draft = await fetchShopPreview(slug.toLowerCase()).catch(() => null);
      if (!draft) return null;
      const items = await fetchSellerProducts(draft.id, locale).catch(() => [] as Product[]);
      if (!cancelled) setPreview({ status: draft.status, items });
      return draft;
    })().then((s) => {
      if (!cancelled) setShop(s);
    });
    return () => {
      cancelled = true;
    };
  }, [slug, locale]);

  useEffect(() => {
    if (shop && !preview) logShopVisit(shop.slug, "page");
  }, [shop, preview]);

  if (shop === undefined || (status === "loading" && !products.length))
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-3xl bg-muted" />
        <div className="h-64 animate-pulse rounded-3xl bg-muted" />
      </div>
    );
  if (!shop)
    return (
      <div className="py-20 text-center">
        <h1 className="text-2xl font-bold">{tr("Магазин не найден")}</h1>
        <Link to="/catalog" className="mt-4 inline-block text-primary">
          {tr("В каталог")}
        </Link>
      </div>
    );

  const items = preview ? preview.items : products.filter((p) => p.isActive && p.sellerId === shop.id);
  const forLook = preview ? undefined : items.find((p) => p.stock > 0 && p.outfit?.enabled);

  return (
    <div className="space-y-6">
      {preview && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <span>
            <span className="font-semibold">
              {preview.status === "paused"
                ? tr("Предпросмотр: магазин скрыт, покупатели его не видят.")
                : tr("Предпросмотр: покупатели увидят магазин таким после публикации.")}
            </span>{" "}
            {tr("Эту страницу сейчас видите только вы. Страницы товаров откроются после публикации.")}
          </span>
        </div>
      )}
      <nav className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link to="/">{tr("Главная")}</Link>
        <ChevronRight className="h-3 w-3" />
        <span>{tr("Магазины")}</span>
      </nav>
      {shop.cover && (
        <div
          className="h-32 rounded-3xl bg-muted bg-cover bg-center sm:h-48"
          style={{ backgroundImage: `url(${shop.cover})` }}
          role="img"
          aria-label={shop.name}
        />
      )}
      <header className="flex flex-wrap items-center gap-4 rounded-3xl border bg-card p-5">
        {shop.logo ? (
          <img src={shop.logo} alt="" className="h-16 w-16 rounded-2xl object-cover" />
        ) : (
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Store className="h-7 w-7" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{shop.name}</h1>
          <p className="text-sm text-muted-foreground">
            {trf(
              "{n} вещей в nuqta. Соберите образ с вещами других магазинов и получите всё одним заказом.",
              { n: items.length },
            )}
          </p>
          {shop.description && <p className="mt-2 whitespace-pre-line text-sm">{shop.description}</p>}
          {(shop.instagram || shop.tgChannel) && (
            <div className="mt-2 flex flex-wrap gap-2 text-sm">
              {shop.instagram && (
                <a
                  href={`https://instagram.com/${shop.instagram}`}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 hover:bg-muted"
                >
                  <InstagramIcon className="h-4 w-4" />@{shop.instagram}
                </a>
              )}
              {shop.tgChannel && (
                <a
                  href={`https://t.me/${shop.tgChannel}`}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 hover:bg-muted"
                >
                  <Send className="h-4 w-4" />@{shop.tgChannel}
                </a>
              )}
            </div>
          )}
        </div>
        {forLook && (
          <Link
            to="/create-your-look"
            search={{ product: forLook.id }}
            className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
          >
            <WandSparkles className="h-4 w-4" />
            {tr("Собрать образ")}
          </Link>
        )}
      </header>
      {items.length ? (
        <ProductGrid products={items} />
      ) : (
        <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
          {tr("У магазина пока нет вещей в продаже.")}
        </p>
      )}
    </div>
  );
}
