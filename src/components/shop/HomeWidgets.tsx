import { Link } from "@tanstack/react-router";
import { ArrowRight, Info, Timer, WandSparkles, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fetchOutfitMaxDiscount } from "@/lib/db";
import { discountPercent } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Category, HomeWidget, Product } from "@/lib/types";
import { CategoryIcon } from "./CategoryIcon";
import { HeroLookBuilder, heroLook } from "./HeroLookBuilder";
import { ProductRail } from "./ProductCard";
import { tr } from "@/lib/tr";

function useCountdown(endsAt?: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  if (!endsAt || now == null) return null;
  const ms = Math.max(0, new Date(endsAt).getTime() - now);
  return { d: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 };
}

/** True once the widget's end time has passed (checked in the browser, so the page renders the same on the server). */
function useEnded(endsAt?: string): boolean {
  const [ended, setEnded] = useState(false);
  useEffect(() => {
    if (!endsAt) return;
    const end = new Date(endsAt).getTime();
    if (!Number.isFinite(end)) return;
    const check = () => setEnded(Date.now() >= end);
    check();
    const t = setInterval(check, 1000);
    return () => clearInterval(t);
  }, [endsAt]);
  return ended;
}

function CountdownBanner({ w }: { w: HomeWidget }) {
  const ended = useEnded(w.endsAt);
  if (ended) return null;
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-secondary-foreground p-6 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div className="flex items-center gap-3"><Timer className="h-8 w-8 text-accent" /><div><h2 className="text-xl font-extrabold sm:text-2xl">{w.title}</h2>{w.subtitle && <p className="text-sm opacity-80">{w.subtitle}</p>}</div></div>
      <Countdown endsAt={w.endsAt} />
    </section>
  );
}

function FlashSale({ w, products }: { w: HomeWidget; products: Product[] }) {
  const ended = useEnded(w.endsAt);
  const items = selectWidgetProducts(w, products);
  // After the sale ends the timer would sit at 00:00:00, so the block becomes a plain rail of discounted items.
  if (ended) return <ProductRail title={w.title} products={items} link="/search?sort=price_asc" />;
  return (
    <div className="space-y-3 rounded-3xl bg-sale/5 p-4 sm:p-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-center gap-2 text-sale"><Zap className="h-5 w-5 fill-current" /><span className="text-sm font-bold uppercase">{tr("Горящая распродажа")}</span></span>
        <div className="text-sale"><Countdown endsAt={w.endsAt} /></div>
      </div>
      <ProductRail title={w.title} products={items} link="/search?sort=price_asc" />
    </div>
  );
}

function Countdown({ endsAt }: { endsAt?: string }) {
  const c = useCountdown(endsAt);
  const cells = c ? [[c.d, tr("дн")], [c.h, tr("ч")], [c.m, tr("мин")], [c.s, tr("сек")]] : [["–", tr("дн")], ["–", tr("ч")], ["–", tr("мин")], ["–", tr("сек")]];
  return <div className="flex gap-2">{cells.map(([v, l]) => <div key={l} className="min-w-14 rounded-xl bg-background/20 px-2 py-1.5 text-center"><div className="text-xl font-extrabold tabular-nums">{String(v).padStart(2, "0")}</div><div className="text-[10px] uppercase">{l}</div></div>)}</div>;
}

export function selectWidgetProducts(w: HomeWidget, products: Product[]): Product[] {
  const active = products.filter((p) => p.isActive);
  const lim = w.limit ?? 10;
  switch (w.type) {
    case "discounted": case "flash_sale": return active.filter((p) => discountPercent(p.price, p.oldPrice) > 0).sort((a, b) => discountPercent(b.price, b.oldPrice) - discountPercent(a.price, a.oldPrice)).slice(0, lim);
    case "popular": return [...active].sort((a, b) => b.popularity - a.popularity).slice(0, lim);
    case "new_arrivals": return [...active].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, lim);
    case "featured": return active.filter((p) => p.isFeatured).slice(0, lim);
    case "custom_collection": return active.filter((p) => w.productIds?.includes(p.id)).slice(0, lim);
    default: return [];
  }
}

const PRODUCT_WIDGETS = new Set<HomeWidget["type"]>(["flash_sale", "discounted", "popular", "new_arrivals", "featured", "custom_collection"]);
const RAIL_LIMIT = 12;
const MIN_RAIL = 4;

export type HomeSection =
  | { kind: "widget"; key: string; widget: HomeWidget }
  | { kind: "rail"; key: string; title: string; products: Product[]; link: string };

/**
 * The home page: the widgets set up in the admin, plus product shelves filled from the catalog
 * (new arrivals after the first product shelf, then one shelf per main category). A shelf with
 * fewer than MIN_RAIL products is left out so the page never shows a half-empty row.
 */
export function buildHomeSections(widgets: HomeWidget[], products: Product[], categories: Category[], titles: { newArrivals: string }): HomeSection[] {
  const sections: HomeSection[] = widgets.map((w) => ({ kind: "widget", key: w.id, widget: w }));
  const active = products.filter((p) => p.isActive);
  const newest = (list: Product[]) => [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const byId = new Map(categories.map((c) => [c.id, c]));
  const topOf = (id: string) => {
    let c = byId.get(id);
    for (let i = 0; c?.parentId && i < 10; i++) c = byId.get(c.parentId) ?? c;
    return c?.id;
  };
  const tops = categories.filter((c) => !c.parentId && c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const perTop = new Map(tops.map((c) => [c.id, newest(active.filter((p) => topOf(p.categoryId) === c.id))]));

  // New arrivals take the newest product of each main category in turn, so one big category doesn't fill the shelf.
  const shown = new Set<string>();
  if (!widgets.some((w) => w.type === "new_arrivals")) {
    const fresh: Product[] = [];
    const queues = [...perTop.values()].map((l) => [...l]);
    while (fresh.length < RAIL_LIMIT && queues.some((q) => q.length)) for (const q of queues) { const p = q.shift(); if (p && fresh.length < RAIL_LIMIT) fresh.push(p); }
    if (fresh.length < RAIL_LIMIT) fresh.push(...newest(active).filter((p) => !fresh.includes(p)).slice(0, RAIL_LIMIT - fresh.length));
    if (fresh.length >= MIN_RAIL) {
      fresh.forEach((p) => shown.add(p.id));
      const firstShelf = sections.findIndex((s) => s.kind === "widget" && PRODUCT_WIDGETS.has(s.widget.type));
      const grid = sections.findIndex((s) => s.kind === "widget" && (s.widget.type === "category_grid" || s.widget.type === "hero_banner"));
      const at = firstShelf >= 0 ? firstShelf + 1 : grid >= 0 ? grid + 1 : sections.length;
      sections.splice(at, 0, { kind: "rail", key: "auto-new", title: titles.newArrivals, products: fresh, link: "/search?sort=newest" });
    }
  }

  for (const c of tops) {
    const all = perTop.get(c.id) ?? [];
    // Skip products already on the new arrivals shelf when the category has enough others.
    const unseen = all.filter((p) => !shown.has(p.id));
    const list = (unseen.length >= MIN_RAIL ? unseen : all).slice(0, RAIL_LIMIT);
    if (list.length >= MIN_RAIL) sections.push({ kind: "rail", key: `auto-cat-${c.id}`, title: c.name, products: list, link: `/category/${c.slug}` });
  }
  return sections;
}

export function HomeSectionView({ s }: { s: HomeSection }) {
  if (s.kind === "widget") return <WidgetView w={s.widget} />;
  return <ProductRail title={s.title} products={s.products} link={s.link} />;
}

/** Call to action in the home hero: build a look on /create-your-look and get the look discount. */
export function OutfitPromo() {
  const [max, setMax] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchOutfitMaxDiscount().then((n) => { if (!cancelled) setMax(n); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  const title = max > 0 ? tr("Собери свой образ — получи скидку до {n}%").replace("{n}", String(max)) : tr("Собери свой образ и получи скидку");
  return (
    <Link to="/create-your-look" className="group flex max-w-lg items-center gap-3 rounded-2xl border border-accent/60 bg-accent/15 p-3 pr-4 transition hover:bg-accent/25 sm:p-4">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><WandSparkles className="h-5 w-5" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-extrabold leading-tight sm:text-lg">{title}</span>
        <span className="mt-0.5 block text-sm opacity-85">{tr("Скидка для образов с курткой или пальто")}</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-accent-foreground sm:inline-flex">{tr("Собрать образ")} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></span>
      <ArrowRight className="h-5 w-5 shrink-0 sm:hidden" />
    </Link>
  );
}

export function WidgetView({ w }: { w: HomeWidget }) {
  const products = useStore((s) => s.products);
  const allCategories = useStore((s) => s.categories);
  const look = useMemo(() => (w.type === "hero_banner" ? heroLook(products, allCategories) : null), [w.type, products, allCategories]);
  const categories = useStore((s) => s.categories).filter((c) => !c.parentId && c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);

  switch (w.type) {
    case "hero_banner":
      return (
        <section className="relative overflow-hidden rounded-3xl bg-gradient-brand text-sale-foreground">
          <div aria-hidden className="absolute inset-0 bg-stars" />
          {w.image && <img src={w.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-overlay" />}
          <div className="relative grid gap-6 p-6 sm:p-12 md:grid-cols-[1.3fr_1fr] md:items-center">
            <div className="space-y-4">
              <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">{tr("Всё, что нужно")}</span>
              <h1 className="font-script text-5xl font-bold leading-none sm:text-7xl">{w.title}</h1>
              {w.subtitle && <p className="max-w-md text-base opacity-90 sm:text-lg">{w.subtitle}</p>}
              <OutfitPromo />
              <Link to="/create-your-look" className="inline-flex items-center gap-2 rounded-xl bg-background px-5 py-3 font-bold text-primary">{tr("Подобрать стиль")} <ArrowRight className="h-4 w-4" /></Link>
            </div>
            {look ? (
              <div className="hidden md:block"><HeroLookBuilder look={look} /></div>
            ) : (
              <div className="hidden grid-cols-2 gap-3 md:grid">
                {products.filter((p) => p.isFeatured).slice(0, 4).map((p) => <img key={p.id} src={p.images[0]} alt={p.name} className="aspect-square rounded-2xl object-cover shadow-lg" />)}
              </div>
            )}
          </div>
        </section>
      );
    case "promo_banner":
      return (
        <a href={w.link ?? "#"} className="flex items-center justify-between gap-4 rounded-3xl bg-gradient-warm p-6 text-accent-foreground sm:p-8">
          <div><h2 className="text-xl font-extrabold sm:text-3xl">{w.title}</h2>{w.subtitle && <p className="mt-1 opacity-80">{w.subtitle}</p>}</div>
          <ArrowRight className="h-8 w-8 shrink-0" />
        </a>
      );
    case "info_banner":
      return <div className="flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-5"><Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><h3 className="font-bold">{w.title}</h3>{w.subtitle && <p className="text-sm text-muted-foreground">{w.subtitle}</p>}</div></div>;
    case "countdown":
      return <CountdownBanner w={w} />;
    case "category_grid":
      return (
        <section className="space-y-3">
          <h2 className="text-xl font-extrabold sm:text-2xl">{w.title}</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {categories.map((c) => (
              <Link key={c.id} to="/category/$slug" params={{ slug: c.slug }} className="flex flex-col items-center gap-2 rounded-2xl bg-muted p-4 text-center transition hover:bg-primary/10">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-background text-primary"><CategoryIcon name={c.icon} className="h-6 w-6" /></span>
                <span className="text-xs font-semibold leading-tight sm:text-sm">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      );
    case "category_carousel":
      return (
        <section className="space-y-3"><h2 className="text-xl font-extrabold">{w.title}</h2>
          <div className="flex gap-2 overflow-x-auto scrollbar-none">{categories.map((c) => <Link key={c.id} to="/category/$slug" params={{ slug: c.slug }} className="flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary"><CategoryIcon name={c.icon} className="h-4 w-4" />{c.name}</Link>)}</div>
        </section>
      );
    case "flash_sale":
      return <FlashSale w={w} products={products} />;
    default:
      return <ProductRail title={w.title} products={selectWidgetProducts(w, products)} link={w.type === "new_arrivals" ? "/search?sort=newest" : w.type === "popular" ? "/search?sort=popular" : "/search"} />;
  }
}
