import { Link } from "@tanstack/react-router";
import { Store } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchShops, type ShopInfo } from "@/lib/shopPage";
import { tr } from "@/lib/tr";

/** «Магазин: XWAY» under the product name, linking to the shop's page. Nothing until the shop is known. */
export function ShopLine({ sellerId }: { sellerId?: string }) {
  const [shop, setShop] = useState<ShopInfo | null>(null);
  useEffect(() => {
    if (!sellerId) return;
    let cancelled = false;
    fetchShops()
      .then((all) => {
        if (!cancelled) setShop(all.find((s) => s.id === sellerId) ?? null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [sellerId]);
  if (!shop) return null;
  return (
    <p
      className="flex items-center gap-1.5 text-sm text-muted-foreground"
      data-testid="product-shop"
    >
      <Store className="h-4 w-4" />
      {tr("Магазин:")}{" "}
      <Link
        to="/shop/$slug"
        params={{ slug: shop.slug }}
        className="font-semibold text-foreground hover:text-primary"
      >
        {shop.name}
      </Link>
    </p>
  );
}
