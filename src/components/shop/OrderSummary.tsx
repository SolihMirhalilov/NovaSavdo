import type React from "react";
import { cartTotals, type CartLine } from "@/lib/cart";
import { formatUZS } from "@/lib/format";
import { tr } from "@/lib/tr";

export function OrderSummary({ lines, children }: { lines: CartLine[]; children?: React.ReactNode }) {
  const t = cartTotals(lines);
  return (
    <div className="space-y-3 rounded-2xl border p-5 lg:sticky lg:top-36">
      <h2 className="text-lg font-bold">{tr("Ваш заказ")}</h2>
      <div className="flex justify-between text-sm"><span className="text-muted-foreground">{tr("Товары")} ({t.count})</span><span>{formatUZS(t.subtotal)}</span></div>
      {t.discount > 0 && <div className="flex justify-between text-sm"><span className="text-muted-foreground">{tr("Скидка")}</span><span className="text-sale">−{formatUZS(t.discount)}</span></div>}
      <div className="flex justify-between border-t pt-3 text-lg font-extrabold"><span>{tr("Итого")}</span><span>{formatUZS(t.total)}</span></div>
      <p className="text-xs text-muted-foreground">{tr("Оплата при получении. Онлайн-оплата не требуется.")}</p>
      {children}
    </div>
  );
}
