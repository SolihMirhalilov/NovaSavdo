import { Link, createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { CheckCircle2 } from "lucide-react";
import { OrderTelegramButton } from "@/components/shop/OrderTelegramButton";
import { z } from "zod";
import { ORDER_CONFIRMATION } from "@/lib/checkout";
import { meta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/order-success")({
  validateSearch: zodValidator(z.object({ n: z.number().optional() })),
  head: () => meta("Заказ принят", "Ваша заявка принята. Мы скоро позвоним для подтверждения."),
  component: Success,
});

function Success() {
  const { n } = Route.useSearch();
  const phone = useStore((s) => s.settings.phone);
  const order = useStore((s) => (n ? s.orders.find((o) => o.number === n) : undefined));
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
      <CheckCircle2 className="h-16 w-16 text-teal" />
      {n && <p className="text-sm font-semibold text-muted-foreground">{tr("Заказ №")}{n}</p>}
      <h1 className="text-2xl font-extrabold">{tr(ORDER_CONFIRMATION)}</h1>
      <p className="text-sm text-muted-foreground">{tr("Если есть вопросы — звоните:")} {phone}</p>
      {order && <OrderTelegramButton orderId={order.id} phone={order.phone} />}
      <div className="flex gap-3"><Link to="/" className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{tr("На главную")}</Link><Link to="/account" className="rounded-xl border px-5 py-2.5 font-semibold">{tr("Мои заказы")}</Link></div>
    </div>
  );
}
