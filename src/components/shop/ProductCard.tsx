import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Heart, ShoppingCart } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import { formatUZS } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { cartService, favoritesService } from "@/lib/services";
import { pickSize, sizeOptions } from "@/lib/sizes";
import { getState, useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/tr";
import { ProductBadges } from "./ProductBadges";

export function ProductCard({ product: p }: { product: Product }) {
  const t = useT();
  const fav = useStore((s) => s.favorites.includes(p.id));
  const navigate = useNavigate();
  const out = p.stock <= 0;
  // Clothes and shoes need a size: the shopper's own size fills in, otherwise the product page asks for one.
  const quickAdd = () => {
    const { categories, mySizes } = getState();
    const sizing = sizeOptions(p, categories);
    const size = pickSize(sizing, mySizes);
    if (sizing && !size) {
      toast(tr("Выберите размер"));
      void navigate({ to: "/product/$slug", params: { slug: p.slug } });
      return;
    }
    cartService.add({ productId: p.id, quantity: 1, size, color: p.variants.colors[0] });
    toast.success(size ? `${tr("Товар добавлен в корзину")} · ${size}` : tr("Товар добавлен в корзину"));
  };
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl bg-card transition hover:shadow-lg">
      <Link to="/product/$slug" params={{ slug: p.slug }} className="relative block aspect-[3/4] overflow-hidden rounded-2xl bg-muted">
        <img src={p.images[0]} alt={p.name} loading="lazy" className={cn("h-full w-full object-cover transition duration-300 group-hover:scale-105", out && "opacity-50")} />
        <ProductBadges product={p} className="absolute left-2 top-2" />
        {out && <span className="absolute inset-x-2 bottom-2 rounded-md bg-background/90 py-1 text-center text-xs font-semibold">{t("outOfStock")}</span>}
      </Link>
      <button onClick={() => favoritesService.toggle(p.id)} aria-label={fav ? tr("Убрать из избранного") : tr("В избранное")} className="absolute right-1.5 top-1.5 grid h-9 w-9 place-items-center rounded-full bg-background/80 backdrop-blur">
        <Heart className={cn("h-4 w-4", fav ? "fill-sale text-sale" : "text-foreground")} />
      </button>
      <div className="flex flex-1 flex-col gap-1 p-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base font-extrabold">{formatUZS(p.price)}</span>
          {p.oldPrice && <span className="text-xs text-muted-foreground line-through">{formatUZS(p.oldPrice)}</span>}
        </div>
        <Link to="/product/$slug" params={{ slug: p.slug }} className="line-clamp-2 text-sm leading-snug hover:text-primary">{p.name}</Link>
        <span className="text-[11px] text-muted-foreground">{tr("Арт.")} {p.sku} · {out ? t("outOfStock") : tr("Под заказ")}</span>
        <button
          disabled={out}
          onClick={quickAdd}
          className="mt-auto flex h-10 min-w-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-2 text-[13px] font-semibold sm:text-sm text-primary-foreground transition hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"
        >
          <ShoppingCart className="h-4 w-4 shrink-0" /><span className="truncate">{t("addToCart")}</span>
        </button>
      </div>
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{products.map((p) => <ProductCard key={p.id} product={p} />)}</div>;
}

export function ProductRail({ title, products, link }: { title: string; products: Product[]; link?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [edges, setEdges] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    update();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update, products.length]);

  if (!products.length) return null;

  const page = (dir: -1 | 1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  // Mouse drag to scroll on a computer; touch keeps the native swipe.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !ref.current) return;
    drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = ref.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(e.pointerId);
    }
    if (d.moved) el.scrollLeft = d.left - dx;
  };
  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (el?.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    setDragging(false);
    // keep `moved` until the click that follows the drag has been swallowed
    setTimeout(() => { drag.current = null; }, 0);
  };
  const onClickCapture = (e: MouseEvent) => {
    if (drag.current?.moved) { e.preventDefault(); e.stopPropagation(); }
  };

  const arrow = "absolute top-[38%] z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border bg-background/95 text-foreground shadow-md transition hover:bg-primary hover:text-primary-foreground md:grid";
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-xl font-extrabold sm:text-2xl">{title}</h2>
        {link && <a href={link} className="shrink-0 text-sm font-semibold text-primary">{tr("Смотреть все")}</a>}
      </div>
      <div className="relative">
        <div
          ref={ref}
          onScroll={update}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
          className={cn("-mx-4 flex scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 scrollbar-none", dragging ? "cursor-grabbing select-none" : "snap-x md:cursor-grab")}
        >
          {products.map((p) => <div key={p.id} className="w-[46%] shrink-0 snap-start sm:w-[30%] lg:w-[19%]"><ProductCard product={p} /></div>)}
        </div>
        {edges.left && <button type="button" onClick={() => page(-1)} aria-label={tr("Прокрутить влево")} className={cn(arrow, "-left-3")}><ChevronLeft className="h-5 w-5" /></button>}
        {edges.right && <button type="button" onClick={() => page(1)} aria-label={tr("Прокрутить вправо")} className={cn(arrow, "-right-3")}><ChevronRight className="h-5 w-5" /></button>}
      </div>
    </section>
  );
}
