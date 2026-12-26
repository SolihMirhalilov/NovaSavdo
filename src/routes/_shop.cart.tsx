import { Link, createFileRoute } from "@tanstack/react-router";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { OrderSummary } from "@/components/shop/OrderSummary";
import { cartLines } from "@/lib/cart";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { cartService, sizeService } from "@/lib/services";
import { rememberable, sizeMissing, sizeOptions, validSize } from "@/lib/sizes";
import { SizeSelect } from "@/components/shop/SizePicker";
import { useStore } from "@/lib/store";
import { Empty } from "./_shop.favorites";
import { tr, trf } from "@/lib/tr";
import { applyQuantityDiscount } from "@/lib/quantityDiscount";

export const Route = createFileRoute("/_shop/cart")({
  head: () => meta("Корзина", "Товары в вашей корзине Nuqta."),
  component: Cart,
});

function Cart() {
  const cart = useStore((s) => s.cart);
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const tiers = useStore((s) => s.quantityTiers) ?? [];
  const priced = applyQuantityDiscount(cartLines(cart, products), tiers);
  const lines = priced.lines.map((l) => {
    const sizing = sizeOptions(l.product, categories);
    return { ...l, sizing, chosenSize: validSize(sizing, l.size) };
  });
  const missing = lines.filter((l) => sizeMissing(l.sizing, l.chosenSize));
  if (!lines.length) return <Empty icon={<ShoppingCart className="h-10 w-10" />} title={tr("Корзина пуста")} text={tr("Добавьте товары из каталога, чтобы оформить заказ.")} />;
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{tr("Корзина")}</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ul className="divide-y rounded-2xl border">
          {lines.map((l) => (
            <li key={`${l.productId}-${l.size}-${l.color}-${l.outfitGroupId ?? "regular"}`} className="flex gap-4 p-4">
              <Link to="/product/$slug" params={{ slug: l.product.slug }} className="shrink-0"><img src={l.product.images[0]} alt="" className="h-24 w-24 rounded-xl object-cover" /></Link>
              <div className="min-w-0 flex-1 space-y-1">
                <Link to="/product/$slug" params={{ slug: l.product.slug }} className="line-clamp-2 font-medium hover:text-primary">{l.product.name}</Link>
                <p className="text-xs text-muted-foreground">{[l.color, l.sizing ? undefined : l.size, `${formatUZS(l.unitPrice ?? l.product.price)} / ${tr("шт.")}`].filter(Boolean).join(" · ")}</p>
                {l.sizing && (
                  <SizeSelect
                    options={l.sizing}
                    value={l.chosenSize}
                    invalid={!l.chosenSize}
                    onChange={(size) => {
                      cartService.setSize(l, size);
                      if (rememberable(l.sizing, size)) sizeService.setMine(l.sizing!.kind, size);
                    }}
                  />
                )}
                {l.quantityDiscountPercent ? (
                  <p className="text-xs font-semibold text-sale">{trf("Скидка за количество −{p}%", { p: l.quantityDiscountPercent })} · <span className="line-through opacity-70">{formatUZS(l.product.price)}</span></p>
                ) : !!l.outfitDiscountPercent && <p className="text-xs font-semibold text-sale">{trf("Скидка образа −{p}%", { p: l.outfitDiscountPercent })} · <span className="line-through opacity-70">{formatUZS(l.originalUnitPrice ?? l.product.price)}</span></p>}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center rounded-lg border">
                    <button onClick={() => cartService.setQty(l, l.quantity - 1)} className="p-2" aria-label={tr("Меньше")}><Minus className="h-3.5 w-3.5" /></button>
                    <span className="w-8 text-center text-sm font-bold tabular-nums">{l.quantity}</span>
                    <button onClick={() => cartService.setQty(l, l.quantity + 1)} className="p-2" aria-label={tr("Больше")}><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  <span className="font-extrabold">{formatUZS(l.lineTotal)}</span>
                  <button onClick={() => cartService.setQty(l, 0)} className="text-muted-foreground hover:text-destructive" aria-label={tr("Удалить")}><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <OrderSummary lines={lines} quantity={priced.summary}>
          {missing.length ? (
            <>
              <p className="rounded-xl bg-destructive/10 p-3 text-sm font-medium text-destructive">{tr("Выберите размер у отмеченных товаров, чтобы оформить заказ.")}</p>
              <button type="button" disabled className="block w-full rounded-xl bg-muted py-3 text-center font-bold text-muted-foreground">{tr("Оформить заказ")}</button>
            </>
          ) : (
            <Link to="/checkout" className="block rounded-xl bg-primary py-3 text-center font-bold text-primary-foreground hover:bg-primary/90">{tr("Оформить заказ")}</Link>
          )}
        </OrderSummary>
      </div>
    </div>
  );
}
