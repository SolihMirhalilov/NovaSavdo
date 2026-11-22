import { Link, createFileRoute } from "@tanstack/react-router";
import { CategoryIcon } from "@/components/shop/CategoryIcon";
import { meta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/catalog")({
  head: () => meta("Каталог товаров", "Все категории Nova Savdo: мужские и женские товары, для дома, для детей, аксессуары и развлечения."),
  component: Catalog,
});

function Catalog() {
  const cats = useStore((s) => s.categories).filter((c) => c.isActive);
  const roots = cats.filter((c) => !c.parentId).sort((a, b) => a.sortOrder - b.sortOrder);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{tr("Каталог")}</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {roots.map((c) => (
          <div key={c.id} className="rounded-2xl border p-5">
            <Link to="/category/$slug" params={{ slug: c.slug }} className="flex items-center gap-3 font-bold hover:text-primary">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>{c.name}
            </Link>
            <ul className="mt-3 space-y-1 pl-14 text-sm text-muted-foreground">
              {cats.filter((s) => s.parentId === c.id).map((s) => <li key={s.id}><Link to="/category/$slug" params={{ slug: s.slug }} className="hover:text-primary">{s.name}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
