import { Link, createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { ChevronRight } from "lucide-react";
import { Listing } from "@/components/shop/Listing";
import { listingSearchSchema } from "@/lib/searchParams";
import { seedCategories } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/category/$slug")({
  validateSearch: zodValidator(listingSearchSchema),
  head: ({ params }) => {
    const name = seedCategories.find((c) => c.slug === params.slug)?.name ?? "Категория";
    return { meta: [
      { title: `${name} — Nova Savdo` }, { name: "description", content: `${name}: широкий выбор товаров с доставкой по Узбекистану.` },
      { property: "og:title", content: `${name} — Nova Savdo` }, { property: "og:description", content: `${name} в Nova Savdo` },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
    ] };
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const categories = useStore((s) => s.categories);
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) return <div className="py-20 text-center"><h1 className="text-2xl font-bold">{tr("Категория не найдена")}</h1><Link to="/catalog" className="mt-4 inline-block text-primary">{tr("В каталог")}</Link></div>;
  const parent = categories.find((c) => c.id === cat.parentId);
  const subs = categories.filter((c) => c.parentId === cat.id && c.isActive);
  return (
    <div className="space-y-5">
      <nav className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link to="/">{tr("Главная")}</Link><ChevronRight className="h-3 w-3" /><Link to="/catalog">{tr("Каталог")}</Link>
        {parent && <><ChevronRight className="h-3 w-3" /><Link to="/category/$slug" params={{ slug: parent.slug }}>{parent.name}</Link></>}
      </nav>
      <h1 className="text-2xl font-extrabold sm:text-3xl">{cat.name}</h1>
      {subs.length > 0 && <div className="flex flex-wrap gap-2">{subs.map((s) => <Link key={s.id} to="/category/$slug" params={{ slug: s.slug }} className="rounded-full bg-muted px-4 py-2 text-sm font-medium hover:bg-primary/10 hover:text-primary">{s.name}</Link>)}</div>}
      <Listing key={slug} baseCategoryId={cat.id} search={search} onChange={(s) => navigate({ to: ".", search: s, replace: true })} />
    </div>
  );
}
