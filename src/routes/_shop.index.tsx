import { createFileRoute } from "@tanstack/react-router";
import { WidgetView } from "@/components/shop/HomeWidgets";
import { meta } from "@/lib/meta";
import { refreshCatalog, useCatalogStatus, useStore } from "@/lib/store";

export const Route = createFileRoute("/_shop/")({
  head: () => meta("Интернет-магазин: всё, что нужно", "Одежда, товары для дома, детей, аксессуары и развлечения. Заказ по телефону, оплата при получении."),
  component: Home,
});

function Home() {
  const widgets = useStore((s) => s.widgets).filter((w) => w.isEnabled).sort((a, b) => a.sortOrder - b.sortOrder);
  const status = useCatalogStatus();
  if (status === "error") return <div className="rounded-2xl bg-muted p-10 text-center"><p className="font-semibold">Ma'lumotlarni yuklab bo'lmadi</p><button onClick={() => void refreshCatalog()} className="mt-3 rounded-xl bg-primary px-4 py-2 text-primary-foreground">Qayta urinish</button></div>;
  if (status === "loading" && !widgets.length) return <div className="space-y-6">{[0, 1, 2].map((i) => <div key={i} className="h-48 animate-pulse rounded-3xl bg-muted" />)}</div>;
  return <div className="space-y-10">{widgets.map((w) => <WidgetView key={w.id} w={w} />)}</div>;
}
