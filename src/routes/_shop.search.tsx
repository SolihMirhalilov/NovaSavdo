import { createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Listing } from "@/components/shop/Listing";
import { meta } from "@/lib/meta";
import { listingSearchSchema } from "@/lib/searchParams";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/search")({
  validateSearch: zodValidator(listingSearchSchema),
  head: () => meta("Поиск товаров", "Поиск по названию, артикулу, штрихкоду, бренду и категории в Nuqta."),
  component: SearchPage,
});

function SearchPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">{search.q ? <>{tr("Результаты по запросу")} «{search.q}»</> : tr("Все товары")}</h1>
      <Listing key={search.q ?? ""} search={search} onChange={(s) => navigate({ to: ".", search: s, replace: true })} />
    </div>
  );
}
