import type React from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import type { ListingSearch } from "@/lib/searchParams";
import { searchProducts, descendantIds, type SortKey } from "@/lib/search";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ProductGrid } from "./ProductCard";
import { tr } from "@/lib/tr";

const SORTS: [SortKey, string][] = [["relevance", "По релевантности"], ["popular", "Популярные"], ["price_asc", "Сначала дешевле"], ["price_desc", "Сначала дороже"], ["newest", "Новинки"]];

export function Listing({ search, onChange, baseCategoryId }: { search: ListingSearch; onChange: (s: ListingSearch) => void; baseCategoryId?: string }) {
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const [open, setOpen] = useState(false);
  const sort = (SORTS.find(([k]) => k === search.sort)?.[0] ?? "relevance");

  const scope = useMemo(() => {
    if (!baseCategoryId) return products;
    const ids = new Set(descendantIds(baseCategoryId, categories));
    return products.filter((p) => ids.has(p.categoryId));
  }, [products, categories, baseCategoryId]);

  const results = useMemo(() => searchProducts(scope, categories, {
    q: search.q, sort, brands: search.brand, categoryIds: search.cat, sizes: search.size, colors: search.color,
    minPrice: search.min, maxPrice: search.max, inStock: search.stock,
  }), [scope, categories, search, sort]);

  const facets = useMemo(() => {
    const uniq = (a: string[]) => [...new Set(a)].sort();
    const catIds = new Set(scope.map((p) => p.categoryId));
    return {
      brands: uniq(scope.map((p) => p.brand)),
      sizes: uniq(scope.flatMap((p) => p.variants.sizes)),
      colors: uniq(scope.flatMap((p) => p.variants.colors)),
      cats: categories.filter((c) => catIds.has(c.id) || (baseCategoryId ? c.parentId === baseCategoryId : !c.parentId)),
    };
  }, [scope, categories, baseCategoryId]);

  const toggle = (key: "brand" | "cat" | "size" | "color", v: string) => {
    const cur = search[key] ?? [];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    onChange({ ...search, [key]: next.length ? next : undefined });
  };
  const num = (v: string) => (v === "" || isNaN(Number(v)) ? undefined : Math.max(0, Number(v)));

  const filters = (
    <div className="space-y-6">
      <FacetGroup title={tr("Цена, сум")}>
        <div className="flex gap-2">
          <input type="number" placeholder={tr("от")} defaultValue={search.min} onBlur={(e) => onChange({ ...search, min: num(e.target.value) })} className="w-full rounded-lg border px-3 py-2 text-sm" />
          <input type="number" placeholder={tr("до")} defaultValue={search.max} onBlur={(e) => onChange({ ...search, max: num(e.target.value) })} className="w-full rounded-lg border px-3 py-2 text-sm" />
        </div>
      </FacetGroup>
      <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!search.stock} onChange={(e) => onChange({ ...search, stock: e.target.checked || undefined })} className="h-4 w-4 accent-primary" />{tr("Только доступные к заказу")}</label>
      {facets.cats.length > 1 && <FacetGroup title={tr("Категория")}>{facets.cats.map((c) => <Check key={c.id} label={c.name} checked={!!search.cat?.includes(c.id)} onChange={() => toggle("cat", c.id)} />)}</FacetGroup>}
      <FacetGroup title={tr("Бренд")}>{facets.brands.map((b) => <Check key={b} label={b} checked={!!search.brand?.includes(b)} onChange={() => toggle("brand", b)} />)}</FacetGroup>
      {facets.sizes.length > 0 && <FacetGroup title={tr("Размер")}><div className="flex flex-wrap gap-1.5">{facets.sizes.map((s) => <Chip key={s} label={s} active={!!search.size?.includes(s)} onClick={() => toggle("size", s)} />)}</div></FacetGroup>}
      {facets.colors.length > 0 && <FacetGroup title={tr("Цвет")}><div className="flex flex-wrap gap-1.5">{facets.colors.map((s) => <Chip key={s} label={s} active={!!search.color?.includes(s)} onClick={() => toggle("color", s)} />)}</div></FacetGroup>}
      <button onClick={() => onChange({ q: search.q })} className="text-sm font-semibold text-primary">{tr("Сбросить фильтры")}</button>
    </div>
  );

  return (
    <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden md:block">{filters}</aside>
      <div className="min-w-0 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">{tr("Найдено:")} <b className="text-foreground">{results.length}</b></span>
          <div className="flex gap-2">
            <button onClick={() => setOpen(true)} className="flex items-center gap-1 rounded-lg border px-3 py-2 text-sm md:hidden"><SlidersHorizontal className="h-4 w-4" />{tr("Фильтры")}</button>
            <select value={sort} onChange={(e) => onChange({ ...search, sort: e.target.value })} className="rounded-lg border bg-background px-3 py-2 text-sm" aria-label={tr("Сортировка")}>
              {SORTS.map(([k, l]) => <option key={k} value={k}>{tr(l)}</option>)}
            </select>
          </div>
        </div>
        {results.length ? <ProductGrid products={results} /> : <div className="rounded-2xl bg-muted p-10 text-center text-muted-foreground">{tr("По вашему запросу ничего не найдено. Попробуйте изменить фильтры.")}</div>}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 overflow-auto bg-background p-5 md:hidden">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-lg font-bold">{tr("Фильтры")}</h2><button onClick={() => setOpen(false)} aria-label={tr("Закрыть")}><X /></button></div>
          {filters}
          <button onClick={() => setOpen(false)} className="mt-6 w-full rounded-xl bg-primary py-3 font-semibold text-primary-foreground">{tr("Показать")} {results.length} {tr("товаров")}</button>
        </div>
      )}
    </div>
  );
}

const FacetGroup = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="space-y-2"><h3 className="text-sm font-bold">{title}</h3>{children}</div>;
const Check = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 accent-primary" />{label}</label>;
const Chip = ({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) => <button onClick={onClick} className={cn("rounded-lg border px-2.5 py-1 text-xs", active ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary")}>{label}</button>;
