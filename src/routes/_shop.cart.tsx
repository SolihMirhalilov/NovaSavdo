import { Link, createFileRoute } from "@tanstack/react-router";
import { Minus, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { OrderSummary } from "@/components/shop/OrderSummary";
import { cartLines } from "@/lib/cart";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { cartService } from "@/lib/services";
import { useStore } from "@/lib/store";
import { Empty } from "./_shop.favorites";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/cart")({
  head: () => meta("Корзина", "Товары в вашей корзине Nova Savdo."),
  component: Cart,
});

function Cart() {
  const cart = useStore((s) => s.cart);
  const products = useStore((s) => s.products);
  const lines = cartLines(cart, products);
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
                <p className="text-xs text-muted-foreground">{[l.color, l.size].filter(Boolean).join(" · ")} · {formatUZS(l.unitPrice ?? l.product.price)} / {tr("шт.")}</p>
                {!!l.outfitDiscountPercent && <p className="text-xs font-semibold text-sale">Скидка образа −{l.outfitDiscountPercent}% · <span className="line-through opacity-70">{formatUZS(l.originalUnitPrice ?? l.product.price)}</span></p>}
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
        <OrderSummary lines={lines}><Link to="/checkout" className="block rounded-xl bg-primary py-3 text-center font-bold text-primary-foreground hover:bg-primary/90">{tr("Оформить заказ")}</Link></OrderSummary>
      </div>
    </div>
  );
}
