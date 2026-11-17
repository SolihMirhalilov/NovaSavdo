import { createFileRoute } from "@tanstack/react-router";
import { WidgetView } from "@/components/shop/HomeWidgets";
import { meta } from "@/lib/meta";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/_shop/")({
  head: () => meta("Интернет-магазин: всё, что нужно", "Одежда, товары для дома, детей, аксессуары и развлечения. Заказ по телефону, оплата при получении."),
  component: Home,
});

function Home() {
  const widgets = useStore((s) => s.widgets).filter((w) => w.isEnabled).sort((a, b) => a.sortOrder - b.sortOrder);
  return <div className="space-y-10">{widgets.map((w) => <WidgetView key={w.id} w={w} />)}</div>;
}
