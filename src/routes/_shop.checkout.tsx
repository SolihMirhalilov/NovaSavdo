import type React from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { OrderSummary } from "@/components/shop/OrderSummary";
import { PromoCodeField } from "@/components/shop/PromoCodeField";
import { promoErrorKind, type PromoCheck } from "@/lib/sellerPromo";
import { cartLines } from "@/lib/cart";
import { checkoutSchema } from "@/lib/checkout";
import { meta } from "@/lib/meta";
import { orderService } from "@/lib/services";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";
import { linesWithoutSize } from "@/lib/sizes";
import { applyQuantityDiscount } from "@/lib/quantityDiscount";

export const Route = createFileRoute("/_shop/checkout")({
  head: () => meta("Оформление заказа", "Оформите заказ в Nuqta: только имя и телефон, оплата при получении."),
  component: Checkout,
});

function Checkout() {
  const navigate = useNavigate();
  const priced = applyQuantityDiscount(cartLines(useStore((s) => s.cart), useStore((s) => s.products)), useStore((s) => s.quantityTiers) ?? []);
  const lines = priced.lines;
  const profile = useStore((s) => s.profile);
  const categories = useStore((s) => s.categories);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [promo, setPromo] = useState<{ code: string; check: PromoCheck } | null>(null);
  if (!lines.length) return <div className="py-20 text-center"><h1 className="text-xl font-bold">{tr("Корзина пуста")}</h1><Link to="/catalog" className="mt-3 inline-block text-primary">{tr("Перейти в каталог")}</Link></div>;

  // Clothes and shoes need a size before the order goes out; the cart is where it's picked.
  const noSize = linesWithoutSize(lines, categories);
  if (noSize.length) return (
    <div className="mx-auto max-w-md space-y-3 py-16 text-center">
      <h1 className="text-xl font-bold">{tr("Не у всех товаров выбран размер")}</h1>
      <p className="text-sm text-muted-foreground">{noSize.map((l) => l.product.name).join(", ")}</p>
      <Link to="/cart" className="inline-block rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{tr("Вернуться в корзину")}</Link>
    </div>
  );

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const r = checkoutSchema.safeParse(Object.fromEntries(f));
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message]))); return; }
    setErrors({}); setBusy(true);
    try {
      const order = await orderService.create({ ...r.data, address: r.data.address || undefined, comment: r.data.comment || undefined }, promo?.code);
      navigate({ to: "/order-success", search: { n: order.number } });
    } catch (err) {
      const m = err instanceof Error ? err.message : "";
      const promoKind = promoErrorKind(m);
      if (promoKind) {
        setPromo(null);
        toast.error(promoKind === "not_for_cart" ? tr("Этот промокод не подходит к вещам в корзине. Уберите его и оформите заказ ещё раз.") : tr("Промокод уже не действует. Мы его убрали, оформите заказ ещё раз."));
        return;
      }
      toast.error(m.includes("out_of_stock") ? "Kechirasiz, ba'zi mahsulotlar omborda yetarli emas" : "Buyurtmani yuborib bo'lmadi. Qayta urinib ko'ring.");
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{tr("Оформление заказа")}</h1>
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" noValidate>
        <div className="space-y-4 rounded-2xl border p-5">
          <Field name="customerName" label={tr("Имя *")} defaultValue={profile.name} error={errors.customerName} autoComplete="name" />
          <Field name="phone" label={tr("Телефон *")} type="tel" placeholder="+998 90 123 45 67" defaultValue={profile.phone} error={errors.phone} autoComplete="tel" />
          <Field name="address" label={tr("Адрес доставки")} defaultValue={profile.address} error={errors.address} autoComplete="street-address" />
          <PromoCodeField lines={lines} value={promo} onChange={setPromo} />
          <label className="block space-y-1.5"><span className="text-sm font-semibold">{tr("Комментарий")}</span><textarea name="comment" rows={3} maxLength={500} className="w-full rounded-xl border px-4 py-3 text-sm outline-none focus:border-primary" /></label>
          <p className="rounded-xl bg-primary/5 p-3 text-sm text-muted-foreground">{tr("Онлайн-оплата не нужна. После оформления менеджер позвонит вам, чтобы подтвердить заказ и доставку.")}</p>
        </div>
        <OrderSummary lines={lines} quantity={priced.summary}><button type="submit" disabled={busy} className="w-full disabled:opacity-60 rounded-xl bg-primary py-3 font-bold text-primary-foreground hover:bg-primary/90">{tr("Подтвердить заказ")}</button></OrderSummary>
      </form>
    </div>
  );
}

function Field({ label, error, ...props }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="block space-y-1.5"><span className="text-sm font-semibold">{label}</span><input {...props} maxLength={300} className="w-full rounded-xl border px-4 py-3 text-sm outline-none focus:border-primary aria-[invalid=true]:border-destructive" aria-invalid={!!error} />{error && <span className="text-xs text-destructive">{tr(error)}</span>}</label>;
}
