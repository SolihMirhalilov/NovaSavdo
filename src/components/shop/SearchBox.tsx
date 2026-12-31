import { useNavigate } from "@tanstack/react-router";
import { Clock, Search, TrendingUp, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { formatUZS } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { searchProducts } from "@/lib/search";
import { searchService } from "@/lib/services";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

const POPULAR = ["Куртка", "Кроссовки", "Худи", "Брюки", "Рюкзак"];

export function SearchBox() {
  const t = useT();
  const navigate = useNavigate();
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const history = useStore((s) => s.searchHistory);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const results = useMemo(() => (q.trim() ? searchProducts(products, categories, { q }).slice(0, 6) : []), [q, products, categories]);

  const go = (query: string) => {
    searchService.remember(query);
    setOpen(false);
    navigate({ to: "/search", search: { q: query } });
  };

  return (
    <div ref={ref} className="relative w-full" onBlur={(e) => { if (!ref.current?.contains(e.relatedTarget)) setOpen(false); }}>
      <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="flex h-11 items-center rounded-xl border-2 border-primary/80 bg-background focus-within:border-primary">
        <input
          value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          placeholder={t("search")} aria-label={tr("Поиск")} maxLength={100}
          enterKeyHint="search" type="search" className="h-full min-w-0 flex-1 bg-transparent px-4 text-base outline-none placeholder:text-muted-foreground md:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
        {q && <button type="button" onClick={() => setQ("")} className="grid h-full w-9 place-items-center text-muted-foreground" aria-label={tr("Очистить")}><X className="h-4 w-4" /></button>}
        <button type="submit" className="flex h-full items-center rounded-r-lg bg-primary px-4 text-primary-foreground" aria-label={tr("Найти")}><Search className="h-5 w-5" /></button>
      </form>
      {open && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-[70vh] overflow-auto rounded-xl border bg-popover p-2 shadow-xl">
          {q.trim() ? (
            results.length ? results.map((p) => (
              <button key={p.id} type="button" onClick={() => { searchService.remember(q); setOpen(false); navigate({ to: "/product/$slug", params: { slug: p.slug } }); }}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-muted">
                <img src={p.images[0]} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{p.name}</span><span className="text-xs text-muted-foreground">{[p.brand, p.sku].filter(Boolean).join(" · ")}</span></span>
                <span className="shrink-0 text-sm font-bold">{formatUZS(p.price)}</span>
              </button>
            )) : <p className="p-3 text-sm text-muted-foreground">{tr("Ничего не найдено")}</p>
          ) : (
            <>
              {history.length > 0 && (
                <div className="mb-2">
                  <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">{tr("История")}<button type="button" onClick={() => searchService.clearHistory()} className="normal-case text-primary">{tr("Очистить")}</button></div>
                  {history.map((h) => <button key={h} type="button" onClick={() => go(h)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm hover:bg-muted"><Clock className="h-4 w-4 text-muted-foreground" />{h}</button>)}
                </div>
              )}
              <div className="px-2 py-1 text-xs font-semibold uppercase text-muted-foreground">{tr("Популярные запросы")}</div>
              {POPULAR.map((h) => <button key={h} type="button" onClick={() => go(tr(h))} className="flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-sm hover:bg-muted"><TrendingUp className="h-4 w-4 text-accent" />{tr(h)}</button>)}
            </>
          )}
        </div>
      )}
    </div>
  );
}
