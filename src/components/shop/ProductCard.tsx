import { Link } from "@tanstack/react-router";
import { Heart, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { discountPercent, formatUZS } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cartService, favoritesService } from "@/lib/services";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/tr";

export function ProductCard({ product: p }: { product: Product }) {
  const t = useT();
  const fav = useStore((s) => s.favorites.includes(p.id));
  const d = discountPercent(p.price, p.oldPrice);
  const out = p.stock <= 0;
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-card transition hover:shadow-lg">
      <Link to="/product/$slug" params={{ slug: p.slug }} className="relative block aspect-[3/4] overflow-hidden rounded-arch bg-muted">
        <img src={p.images[0]} alt={p.name} loading="lazy" className={cn("h-full w-full object-cover transition duration-300 group-hover:scale-105", out && "opacity-50")} />
        {d > 0 && <span className="absolute bottom-2 left-2 rounded-md bg-sale px-2 py-0.5 text-xs font-bold text-sale-foreground">−{d}%</span>}
        {out && <span className="absolute inset-x-2 bottom-2 rounded-md bg-background/90 py-1 text-center text-xs font-semibold">{t("outOfStock")}</span>}
      </Link>
      <button onClick={() => favoritesService.toggle(p.id)} aria-label={fav ? tr("Убрать из избранного") : tr("В избранное")} className="absolute right-2 top-2 rounded-full bg-background/80 p-2 backdrop-blur">
        <Heart className={cn("h-4 w-4", fav ? "fill-sale text-sale" : "text-foreground")} />
      </button>
      <div className="flex flex-1 flex-col gap-1 p-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base font-extrabold">{formatUZS(p.price)}</span>
          {p.oldPrice && <span className="text-xs text-muted-foreground line-through">{formatUZS(p.oldPrice)}</span>}
        </div>
        <Link to="/product/$slug" params={{ slug: p.slug }} className="line-clamp-2 text-sm leading-snug hover:text-primary">{p.name}</Link>
        <span className="text-[11px] text-muted-foreground">{tr("Арт.")} {p.sku} · {out ? t("outOfStock") : `${t("inStock")}: ${p.stock}`}</span>
        <button
          disabled={out}
          onClick={() => { cartService.add({ productId: p.id, quantity: 1, size: p.variants.sizes[0], color: p.variants.colors[0] }); toast.success(tr("Товар добавлен в корзину")); }}
          className="mt-auto flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"
        >
          <ShoppingCart className="h-4 w-4" />{t("addToCart")}
        </button>
      </div>
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
}

export function ProductRail({ title, products, link }: { title: string; products: Product[]; link?: string }) {
  if (!products.length) return null;
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-xl font-extrabold sm:text-2xl">{title}</h2>
        {link && <a href={link} className="shrink-0 text-sm font-semibold text-primary">{tr("Смотреть все")}</a>}
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 scrollbar-none">
        {products.map((p) => <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[19%]"><ProductCard product={p} /></div>)}
      </div>
    </section>
  );
}
