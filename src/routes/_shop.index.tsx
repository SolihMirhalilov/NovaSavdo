import { createFileRoute } from "@tanstack/react-router";
import { buildHomeSections, HomeSectionView } from "@/components/shop/HomeWidgets";
import { WeeklyLooks } from "@/components/shop/WeeklyLooks";
import { meta } from "@/lib/meta";
import { refreshCatalog, useCatalogStatus, useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/")({
  head: () => meta("Интернет-магазин: всё, что нужно", "Одежда, товары для дома, детей, аксессуары и развлечения. Заказ по телефону, оплата при получении."),
  component: Home,
});

function Home() {
  const widgets = useStore((s) => s.widgets).filter((w) => w.isEnabled).sort((a, b) => a.sortOrder - b.sortOrder);
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  useStore((s) => s.locale); // re-render titles when the language changes
  const status = useCatalogStatus();
  if (status === "error") return <div className="rounded-2xl bg-muted p-10 text-center"><p className="font-semibold">{tr("Не удалось загрузить товары")}</p><button onClick={() => void refreshCatalog()} className="mt-3 rounded-xl bg-primary px-4 py-2 text-primary-foreground">{tr("Попробовать снова")}</button></div>;
  if (status === "loading" && !widgets.length) return <div className="space-y-6">{[0, 1, 2].map((i) => <div key={i} className="h-48 animate-pulse rounded-3xl bg-muted" />)}</div>;
  const sections = buildHomeSections(widgets, products, categories, { newArrivals: tr("Новые поступления") });
  // Ready looks come right after the hero (or first, when there is none): the look is the way into the shop.
  const looksAt = sections[0]?.kind === "widget" && sections[0].widget.type === "hero_banner" ? 1 : 0;
  return (
    <div className="space-y-10">
      {sections.slice(0, looksAt).map((s) => <HomeSectionView key={s.key} s={s} />)}
      <WeeklyLooks />
      {sections.slice(looksAt).map((s) => <HomeSectionView key={s.key} s={s} />)}
    </div>
  );
}
