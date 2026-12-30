import type React from "react";
import { cartTotals, type CartLine } from "@/lib/cart";
import { DELIVERY_DAYS, deliveryFee, missingForFreeDelivery } from "@/lib/delivery";
import { formatUZS } from "@/lib/format";
import type { QuantityDiscountSummary } from "@/lib/quantityDiscount";
import { itemsWord, tr, trf } from "@/lib/tr";

export function OrderSummary({
  lines,
  quantity,
  children,
}: {
  lines: CartLine[];
  quantity?: QuantityDiscountSummary;
  children?: React.ReactNode;
}) {
  const t = cartTotals(lines);
  const qtySavings = quantity?.savings ?? 0;
  const otherDiscount = t.discount - qtySavings;
  const fee = deliveryFee(t.total);
  const missing = missingForFreeDelivery(t.total);
  return (
    <div className="space-y-3 rounded-2xl border p-5 lg:sticky lg:top-36">
      <h2 className="text-lg font-bold">{tr("Ваш заказ")}</h2>
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">
          {tr("Товары")} ({t.count})
        </span>
        <span>{formatUZS(t.subtotal)}</span>
      </div>
      {otherDiscount > 0 && (
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">{tr("Скидка")}</span>
          <span className="text-sale">−{formatUZS(otherDiscount)}</span>
        </div>
      )}
      {qtySavings > 0 && quantity && (
        <div className="flex justify-between gap-2 text-sm" data-testid="quantity-discount-row">
          <span className="text-muted-foreground">
            {trf("Скидка за {n} {items} (−{p}%)", {
              n: quantity.count,
              items: itemsWord(quantity.count),
              p: quantity.percent,
            })}
          </span>
          <span className="shrink-0 text-sale">−{formatUZS(qtySavings)}</span>
        </div>
      )}
      <div className="flex justify-between text-sm" data-testid="delivery-row">
        <span className="text-muted-foreground">{tr("Доставка")}</span>
        <span className={fee ? undefined : "font-semibold text-teal"}>{fee ? formatUZS(fee) : tr("Бесплатно")}</span>
      </div>
      <div className="flex justify-between border-t pt-3 text-lg font-extrabold">
        <span>{tr("Итого")}</span>
        <span>{formatUZS(t.total + fee)}</span>
      </div>
      {missing > 0 && (
        <p className="rounded-xl bg-primary/5 p-3 text-sm font-semibold" data-testid="free-delivery-hint">
          {trf("Добавьте ещё на {sum}, и доставка будет бесплатной", { sum: formatUZS(missing) })}
        </p>
      )}
      <p className="text-base font-bold" data-testid="delivery-days">
        {trf("Срок доставки: {min}–{max} дней", DELIVERY_DAYS)}
      </p>
      {quantity && <QuantityHint quantity={quantity} />}
      <p className="text-xs text-muted-foreground">
        {tr("Оплата при получении. Онлайн-оплата не требуется.")}
      </p>
      {children}
    </div>
  );
}

/** "Add 2 more items for 8% off the whole order" and the whole scale, so the shopper sees why buying more pays. */
function QuantityHint({ quantity }: { quantity: QuantityDiscountSummary }) {
  if (!quantity.tiers.length) return null;
  const { next, percent } = quantity;
  return (
    <div
      className="space-y-1.5 rounded-xl bg-primary/5 p-3 text-sm"
      data-testid="quantity-discount-hint"
    >
      {next ? (
        <p className="font-semibold">
          {trf("Добавьте ещё {n} {items}, и скидка на весь заказ будет {p}%", {
            n: next.missing,
            items: itemsWord(next.missing),
            p: next.percent,
          })}
        </p>
      ) : (
        percent > 0 && (
          <p className="font-semibold">
            {trf("У вас самая большая скидка за количество: {p}%", { p: percent })}
          </p>
        )
      )}
      <p className="text-xs text-muted-foreground">
        {tr("Чем больше вещей в заказе, тем больше скидка")}:{" "}
        {quantity.tiers.map((t) => `${t.minimumQuantity}+ ${tr("шт.")} −${t.percent}%`).join(" · ")}
      </p>
    </div>
  );
}
