import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Check, ChevronLeft, ChevronRight, Plus, Shirt, ShoppingCart, Trash2, WandSparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { fetchOutfitCountTiers, quoteOutfit, type OutfitQuote } from "@/lib/db";
import { formatUZS } from "@/lib/format";
import { uid } from "@/lib/format";
import { meta } from "@/lib/meta";
import { addToOutfit, colorSwatch, outfitColorOptions, groupOutfitProducts, hasOutfitPng, nextTier, outfitFlatLayout, outfitImage, outfitTotal, setOutfitColor, type OutfitCountTier, type OutfitSelection } from "@/lib/outfit";
import { LookSuggestions } from "@/components/shop/LookSuggestions";
import type { GeneratedLook } from "@/lib/lookGenerator";
import { cartService } from "@/lib/services";
import { refreshCatalog, useCatalogStatus, useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const outfitSearchSchema = z.object({
  product: z.string().optional(),
  color: z.string().optional(),
  size: z.string().optional(),
});

export const Route = createFileRoute("/_shop/create-your-look")({
  validateSearch: zodValidator(outfitSearchSchema),
  head: () => meta("Подбери себе лук", "Соберите образ из реальных товаров Nuqta и добавьте его в корзину."),
  component: OutfitBuilder,
});

function OutfitBuilder() {
  const navigate = useNavigate();
  const { product: initialProduct, color: initialColor, size: initialSize } = Route.useSearch();
  const products = useStore((state) => state.products);
  const categories = useStore((state) => state.categories);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [canvasAspect, setCanvasAspect] = useState(0.9);
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const [trims, setTrims] = useState<Record<string, TrimmedImage>>({});
  const status = useCatalogStatus();
  const [selections, setSelections] = useState<OutfitSelection[]>([]);
  const [quote, setQuote] = useState<OutfitQuote | null>(null);
  const [quoteError, setQuoteError] = useState(false);
  const [tiers, setTiers] = useState<OutfitCountTier[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchOutfitCountTiers().then((t) => { if (!cancelled) setTiers(t); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!initialProduct) return;
    const product = products.find((item) => item.id === initialProduct);
    if (!product || product.stock <= 0) return;
    setSelections((current) => {
      if (current.some((item) => item.productId === product.id)) return current;
      const next = addToOutfit(current, product, products, initialColor).selections;
      return next.map((item) => (item.productId === product.id && initialSize ? { ...item, size: initialSize } : item));
    });
  }, [initialProduct, initialColor, initialSize, products]);

  const selected = selections.flatMap((selection) => {
    const product = products.find((item) => item.id === selection.productId);
    return product ? [{ selection, product }] : [];
  });
  const sections = groupOutfitProducts(products.filter((product) => product.outfit?.enabled));

  // Crop the transparent margin off each cut-out PNG once, so pieces sit close together.
  const pngUrls = selected.filter(({ product, selection }) => hasOutfitPng(product, selection.color)).map(({ product, selection }) => outfitImage(product, selection.color));
  const pngKey = pngUrls.join("|");
  useEffect(() => {
    let cancelled = false;
    pngUrls.filter((url) => !trims[url]).forEach((url) => {
      void trimTransparent(url).then((result) => {
        if (!cancelled && result) setTrims((current) => (current[url] ? current : { ...current, [url]: result }));
      });
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pngKey]);

  // The layout needs the canvas' width ÷ height (it changes between phone and desktop).
  useEffect(() => {
    const node = canvasRef.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const update = () => { if (node.clientWidth && node.clientHeight) setCanvasAspect(node.clientWidth / node.clientHeight); };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const naiveTotal = outfitTotal(selections, products);

  useEffect(() => {
    if (!selected.length) { setQuote(null); setQuoteError(false); return; }
    let cancelled = false;
    quoteOutfit(selected.map(({ selection }) => ({ productId: selection.productId, color: selection.color, size: selection.size, quantity: 1 })))
      .then((q) => { if (!cancelled) { setQuote(q); setQuoteError(false); } })
      .catch(() => { if (!cancelled) { setQuote(null); setQuoteError(true); } });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selections)]);

  const total = quote?.total ?? naiveTotal;
  const savings = quote?.savings ?? 0;
  const currentPercent = quote?.discountPercentage ?? 0;
  const upcoming = nextTier(tiers, selected.length, currentPercent);

  const announceReplaced = (replaced: Product[], product: Product) => {
    if (replaced.length) toast(replaced.length === 1 ? `«${replaced[0]!.name}» заменён на «${product.name}»` : `Убрано: ${replaced.map((item) => `«${item.name}»`).join(", ")}`, { description: "В образе может быть два верха и по одной вещи остального, а к комплекту — один верх и обувь." });
  };
  const toggle = (product: Product) => {
    if (selections.some((item) => item.productId === product.id)) {
      setSelections(selections.filter((item) => item.productId !== product.id));
      return;
    }
    const result = addToOutfit(selections, product, products);
    if (result.blocked) { toast(result.blocked); return; }
    setSelections(result.selections);
    announceReplaced(result.replaced, product);
  };
  const pickColor = (product: Product, color: string) => {
    if (selections.some((item) => item.productId === product.id)) {
      setSelections(setOutfitColor(selections, product.id, color));
      return;
    }
    if (product.stock <= 0) return;
    const result = addToOutfit(selections, product, products, color);
    if (result.blocked) { toast(result.blocked); return; }
    setSelections(result.selections);
    announceReplaced(result.replaced, product);
  };

  const addToCart = () => {
    if (!selected.length) return;
    const groupId = uid();
    const priced = new Map(quote?.items.map((i) => [`${i.productId}:${i.color ?? ""}:${i.size ?? ""}`, i]));
    cartService.addOutfit(selected.map(({ selection, product }) => {
      const key = `${selection.productId}:${selection.color ?? ""}:${selection.size ?? ""}`;
      const pricedItem = priced.get(key);
      return {
        ...selection,
        quantity: 1,
        outfitGroupId: groupId,
        outfitRuleId: quote?.ruleId ?? undefined,
        outfitDiscountPercent: quote?.discountPercentage ?? undefined,
        unitPrice: pricedItem?.unitPrice ?? product.price,
        originalUnitPrice: pricedItem?.originalPrice ?? product.price,
      };
    }));
    toast.success(savings > 0 ? `Образ добавлен в корзину — скидка ${formatUZS(savings)}` : "Образ добавлен в корзину");
    void navigate({ to: "/cart" });
  };

  if (status === "loading" && !products.length) {
    return <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]"><div className="h-[380px] animate-pulse rounded-3xl bg-muted" /><div className="h-[380px] animate-pulse rounded-3xl bg-muted" /></div>;
  }
  if (status === "error" && !products.length) {
    return <div className="rounded-2xl bg-muted p-10 text-center"><p className="font-semibold">Не удалось загрузить товары</p><button onClick={() => void refreshCatalog()} className="mt-3 rounded-xl bg-primary px-4 py-2 text-primary-foreground">Попробовать снова</button></div>;
  }

  const applyLook = (look: GeneratedLook) => {
    setSelections((current) => look.items.map(({ product, color }) => {
      const previous = current.find((item) => item.productId === product.id);
      const size = previous?.size && product.variants.sizes.includes(previous.size) ? previous.size : product.variants.sizes[0];
      return { productId: product.id, color, size };
    }));
    toast.success("Лук перенесён в конструктор", { description: "Можно заменить любую вещь или сразу добавить образ в корзину." });
    canvasRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-extrabold sm:text-2xl"><WandSparkles className="h-6 w-6 text-primary" />Подбери себе лук</h1>
        <p className="mt-1 text-sm text-muted-foreground">Выберите вещи из каждого раздела, проверьте образ и добавьте его в корзину.</p>
        {tiers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Скидки за образ">
            {tiers.map((tier) => (
              <span key={`${tier.minimumQuantity}-${tier.percent}`} className={cn("rounded-full border px-3 py-1 text-xs font-semibold", currentPercent === tier.percent && selected.length >= tier.minimumQuantity ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground")}>
                {tier.minimumQuantity} {itemsWord(tier.minimumQuantity)} −{tier.percent}%
              </span>
            ))}
          </div>
        )}
      </div>
      <LookSuggestions products={products} categories={categories} selections={selections} preferMine={Boolean(initialProduct)} onUse={applyLook} />
      <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section className="space-y-3 lg:sticky lg:top-36" aria-label="Предпросмотр образа">
          <div ref={canvasRef} className="relative mx-auto h-[340px] max-w-[340px] overflow-hidden rounded-3xl border bg-muted sm:h-[380px]">
            {selected.length ? (() => {
              const pieces = selected.map(({ selection, product }) => {
                const original = outfitImage(product, selection.color);
                const png = hasOutfitPng(product, selection.color);
                return { product, png, original, trimmed: png ? trims[original] : undefined };
              });
              const boxes = outfitFlatLayout(pieces.map((piece) => piece.product), pieces.map((piece) => piece.trimmed?.aspect ?? aspects[piece.original]), canvasAspect);
              return pieces.map(({ product, png, original, trimmed }, index) => {
                const box = boxes[index]!;
                // A catalog photo (no cut-out PNG yet) keeps its white background; multiply
                // blends that white into the canvas so it doesn't show as a box.
                return (
                  <img
                    key={product.id}
                    src={trimmed?.src ?? original}
                    alt={product.name}
                    onLoad={(event) => {
                      const img = event.currentTarget;
                      if (!trimmed && img.naturalWidth && img.naturalHeight && !aspects[original]) {
                        setAspects((current) => ({ ...current, [original]: img.naturalWidth / img.naturalHeight }));
                      }
                    }}
                    className={`absolute object-contain transition-all duration-200 ${png ? "drop-shadow-md" : "mix-blend-multiply"}`}
                    style={{ left: `${box.left}%`, top: `${box.top}%`, width: `${box.width}%`, height: `${box.height}%`, zIndex: box.zIndex, objectPosition: box.align }}
                  />
                );
              });
            })() : (
              <div className="grid h-full place-items-center p-6 text-center text-muted-foreground">
                <div><Shirt className="mx-auto mb-2 h-10 w-10" /><p className="text-sm font-medium">Выберите вещи в разделах</p><p className="mt-1 text-xs">Они появятся здесь</p></div>
              </div>
            )}
          </div>
          <div className="rounded-2xl border p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold">Выбранные товары</h2>
              <span className="text-xs text-muted-foreground">{selected.length} шт.</span>
            </div>
            {selected.length ? (
              <ul className="mb-3 divide-y">
                {selected.map(({ selection, product }) => (
                  <li key={product.id} className="flex items-center gap-2 py-2">
                    <img src={outfitImage(product, selection.color)} alt="" className="h-10 w-10 rounded-lg bg-muted object-contain" />
                    <div className="min-w-0 flex-1"><p className="truncate text-xs font-medium">{product.name}</p><p className="text-[11px] text-muted-foreground">{[selection.color, selection.size].filter(Boolean).join(" · ") || "Без варианта"}</p></div>
                    <span className="whitespace-nowrap text-xs font-semibold">{formatUZS(product.price)}</span>
                    <button onClick={() => setSelections((current) => current.filter((item) => item.productId !== product.id))} className="p-1.5 text-muted-foreground hover:text-destructive" aria-label={`Убрать ${product.name}`}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="mb-3 text-xs text-muted-foreground">Пока ничего не выбрано.</p>}
            <div className="mb-3 border-t pt-3">
              {savings > 0 && (
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Скидка за образ{quote?.discountPercentage ? ` (${quote.discountPercentage}%)` : ""}</span>
                  <span className="font-semibold text-success">−{formatUZS(savings)}</span>
                </div>
              )}
              <div className="flex items-center justify-between"><span className="font-bold">Итого</span><span className="text-lg font-extrabold">{formatUZS(total)}</span></div>
              {upcoming && (
                <p className="mt-1 text-xs text-primary">
                  Добавьте ещё {upcoming.minimumQuantity - selected.length} {itemsWord(upcoming.minimumQuantity - selected.length)} — скидка станет {upcoming.percent}%
                </p>
              )}
              {quoteError && selected.length > 1 && <p className="mt-1 text-xs text-muted-foreground">Не удалось проверить скидку на образ — показана сумма без неё.</p>}
            </div>
            <button onClick={addToCart} disabled={!selected.length} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"><ShoppingCart className="h-4 w-4" />Добавить образ в корзину</button>
          </div>
        </section>

        <section className="min-w-0 space-y-6" aria-label="Товары для образа">
          {sections.length ? sections.map((section) => (
            <OutfitRail
              key={section.key}
              title={section.title}
              products={section.products}
              isSelected={(id) => selections.some((item) => item.productId === id)}
              colorOf={(id) => selections.find((item) => item.productId === id)?.color}
              onToggle={toggle}
              onPickColor={pickColor}
            />
          )) : (
            <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Пока нет товаров для конструктора. Включите «Available in Outfit Builder» в карточке товара.</div>
          )}
        </section>
      </div>
    </div>
  );
}

function itemsWord(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return "вещь";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "вещи";
  return "вещей";
}

/** One horizontal slider of small product cards for a single section of the look. */
function OutfitRail({ title, products, isSelected, colorOf, onToggle, onPickColor }: {
  title: string;
  products: Product[];
  isSelected: (id: string) => boolean;
  colorOf: (id: string) => string | undefined;
  onToggle: (product: Product) => void;
  onPickColor: (product: Product, color: string) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (direction: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.8), behavior: "smooth" });
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">{title} <span className="text-xs font-medium text-muted-foreground">{products.length}</span></h2>
        {products.length > 2 && (
          <div className="hidden gap-1 sm:flex">
            <button onClick={() => scroll(-1)} className="grid h-8 w-8 place-items-center rounded-full border hover:bg-muted" aria-label={`${title}: назад`}><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => scroll(1)} className="grid h-8 w-8 place-items-center rounded-full border hover:bg-muted" aria-label={`${title}: вперёд`}><ChevronRight className="h-4 w-4" /></button>
          </div>
        )}
      </div>
      <div ref={track} className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 scrollbar-none lg:mx-0 lg:px-0">
        {products.map((product) => {
          const chosen = isSelected(product.id);
          const chosenColor = colorOf(product.id);
          return (
            <article key={product.id} className={cn("w-[140px] shrink-0 snap-start overflow-hidden rounded-xl border bg-card sm:w-[160px]", chosen && "border-primary ring-1 ring-primary")}>
              <Link to="/product/$slug" params={{ slug: product.slug }} className="block bg-muted"><img src={product.images[0]} alt={product.name} loading="lazy" className="aspect-square w-full object-cover" /></Link>
              <div className="space-y-1.5 p-2">
                <Link to="/product/$slug" params={{ slug: product.slug }} className="line-clamp-2 min-h-8 text-xs font-medium leading-4 hover:text-primary">{product.name}</Link>
                <p className="text-sm font-extrabold">{formatUZS(product.price)}</p>
                {outfitColorOptions(product.variants.colors).length > 1 && (
                  <ColorSwatches colors={outfitColorOptions(product.variants.colors)} value={chosen ? chosenColor : undefined} onPick={(color) => onPickColor(product, color)} productName={product.name} />
                )}
                <button disabled={!chosen && product.stock <= 0} onClick={() => onToggle(product)} aria-pressed={chosen} className={cn("flex w-full items-center justify-center gap-1 rounded-lg border py-1.5 text-xs font-semibold", chosen ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted", "disabled:cursor-not-allowed disabled:opacity-50")}>
                  {chosen ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}{chosen ? "Убрать" : product.stock > 0 ? "Добавить" : "Нет в наличии"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

/** Small colour dots under a card; a name the swatch table doesn't know shows as a short text chip. */
function ColorSwatches({ colors, value, onPick, productName }: { colors: string[]; value?: string; onPick: (color: string) => void; productName: string }) {
  const shown = colors.slice(0, 5);
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={`${productName}: цвет`}>
      {shown.map((color) => {
        const swatch = colorSwatch(color);
        const active = value === color;
        return swatch ? (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={active}
            title={color}
            aria-label={color}
            onClick={() => onPick(color)}
            className={cn("h-5 w-5 rounded-full border border-black/15", active && "ring-2 ring-primary ring-offset-1 ring-offset-card")}
            style={{ background: swatch }}
          />
        ) : (
          <button
            key={color}
            type="button"
            role="radio"
            aria-checked={active}
            title={color}
            onClick={() => onPick(color)}
            className={cn("max-w-[64px] truncate rounded-full border px-1.5 py-0.5 text-[10px]", active && "border-primary text-primary")}
          >
            {color}
          </button>
        );
      })}
      {colors.length > shown.length && <span className="text-[10px] text-muted-foreground">+{colors.length - shown.length}</span>}
    </div>
  );
}

interface TrimmedImage { src: string; aspect: number }
const trimCache = new Map<string, Promise<TrimmedImage | null>>();

/**
 * Cut-out PNGs often come with a wide transparent margin, which makes a piece look
 * tiny and far from its neighbours. This crops the margin away in the browser and
 * gives back the cropped picture and its width ÷ height. Null when it can't (the
 * picture has no transparency, or its server doesn't allow reading it).
 */
function trimTransparent(url: string): Promise<TrimmedImage | null> {
  let pending = trimCache.get(url);
  if (!pending) {
    pending = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onerror = () => resolve(null);
      img.onload = () => {
        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) return resolve(null);
          const scan = Math.min(1, 400 / Math.max(w, h));
          const sw = Math.max(1, Math.round(w * scan));
          const sh = Math.max(1, Math.round(h * scan));
          const probe = document.createElement("canvas");
          probe.width = sw;
          probe.height = sh;
          const ctx = probe.getContext("2d", { willReadFrequently: true });
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, sw, sh);
          const data = ctx.getImageData(0, 0, sw, sh).data;
          let minX = sw, minY = sh, maxX = -1, maxY = -1;
          for (let y = 0; y < sh; y++) {
            for (let x = 0; x < sw; x++) {
              if (data[(y * sw + x) * 4 + 3]! > 24) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX < 0) return resolve(null);
          const cx = Math.max(0, Math.floor(minX / scan) - 2);
          const cy = Math.max(0, Math.floor(minY / scan) - 2);
          const cw = Math.min(w - cx, Math.ceil((maxX + 1) / scan) + 2 - cx);
          const ch = Math.min(h - cy, Math.ceil((maxY + 1) / scan) + 2 - cy);
          if (cw >= w * 0.97 && ch >= h * 0.97) return resolve({ src: url, aspect: w / h });
          const out = document.createElement("canvas");
          const outScale = Math.min(1, 900 / Math.max(cw, ch));
          out.width = Math.max(1, Math.round(cw * outScale));
          out.height = Math.max(1, Math.round(ch * outScale));
          out.getContext("2d")!.drawImage(img, cx, cy, cw, ch, 0, 0, out.width, out.height);
          out.toBlob((blob) => resolve(blob ? { src: URL.createObjectURL(blob), aspect: cw / ch } : null), "image/png");
        } catch {
          resolve(null);
        }
      };
      img.src = url;
    });
    trimCache.set(url, pending);
  }
  return pending;
}
