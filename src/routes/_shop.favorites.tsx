import type React from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { ProductGrid } from "@/components/shop/ProductCard";
import { meta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/favorites")({
  head: () => meta("Избранное", "Ваши избранные товары в Nova Savdo."),
  component: Favorites,
});

function Favorites() {
  const favs = useStore((s) => s.favorites);
  const items = useStore((s) => s.products).filter((p) => favs.includes(p.id));
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{tr("Избранное")}</h1>
      {items.length ? <ProductGrid products={items} /> : <Empty icon={<Heart className="h-10 w-10" />} title={tr("В избранном пока пусто")} text={tr("Нажмите на сердечко на карточке товара, чтобы сохранить его.")} />}
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return <div className="flex flex-col items-center gap-3 rounded-3xl bg-muted px-4 py-16 text-center"><span className="text-primary">{icon}</span><h2 className="text-lg font-bold">{title}</h2><p className="max-w-sm text-sm text-muted-foreground">{text}</p><Link to="/catalog" className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{tr("Перейти в каталог")}</Link></div>;
}
