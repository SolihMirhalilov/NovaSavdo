import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Shirt,
  ShoppingCart,
  Sparkles,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { fetchOutfitCountTiers, quoteOutfit, type OutfitQuote } from "@/lib/db";
import { formatUZS } from "@/lib/format";
import { uid } from "@/lib/format";
import { meta } from "@/lib/meta";
import {
  addToOutfit,
  colorSwatch,
  outfitQuoteItems,
  outfitColorOptions,
  groupOutfitProducts,
  nextTier,
  outfitImage,
  outfitTotal,
  setOutfitColor,
  type OutfitCountTier,
  type OutfitSelection,
} from "@/lib/outfit";
import { LookSuggestions } from "@/components/shop/LookSuggestions";
import { OutfitCanvas } from "@/components/shop/OutfitCanvas";
import { TryOnDialog } from "@/components/shop/TryOnDialog";
import { TryOnResult } from "@/components/shop/TryOnResult";
import type { GeneratedLook } from "@/lib/lookGenerator";
import { cartService, sizeService } from "@/lib/services";
import { rememberable, resolveSize, sizeOptions, type SizeKind } from "@/lib/sizes";
import { MySizesPanel, SizeSelect } from "@/components/shop/SizePicker";
import { refreshCatalog, useCatalogStatus, useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { itemsWord, tr, trf } from "@/lib/tr";
import { parseLookItemsParam } from "@/lib/weeklyLooks";

const outfitSearchSchema = z.object({
  product: z.string().optional(),
  color: z.string().optional(),
  size: z.string().optional(),
  /** A ready look from the home page: "productId~colour,productId". */
  items: z.string().max(800).optional(),
});

export const Route = createFileRoute("/_shop/create-your-look")({
  validateSearch: zodValidator(outfitSearchSchema),
  head: () =>
    meta(
      tr("Подбери себе лук"),
      tr("Соберите образ из реальных товаров Nuqta и добавьте его в корзину."),
    ),
  component: OutfitBuilder,
});

function OutfitBuilder() {
  useStore((s) => s.locale); // re-render the texts when the language changes
  const navigate = useNavigate();
  const {
    product: initialProduct,
    color: initialColor,
    size: initialSize,
    items: initialItems,
  } = Route.useSearch();
  const products = useStore((state) => state.products);
  const canvasRef = useRef<HTMLDivElement>(null);
  const categories = useStore((state) => state.categories);
  const status = useCatalogStatus();
  const [selections, setSelections] = useState<OutfitSelection[]>([]);
  const [quote, setQuote] = useState<OutfitQuote | null>(null);
  const [quoteError, setQuoteError] = useState(false);
  const [tiers, setTiers] = useState<OutfitCountTier[]>([]);
  const mySizes = useStore((state) => state.mySizes) ?? {};
  const [showMissingSizes, setShowMissingSizes] = useState(false);
  const [tryOnOpen, setTryOnOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchOutfitCountTiers()
      .then((t) => {
        if (!cancelled) setTiers(t);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!initialProduct) return;
    const product = products.find((item) => item.id === initialProduct);
    if (!product || product.stock <= 0) return;
    setSelections((current) => {
      if (current.some((item) => item.productId === product.id)) return current;
      const next = addToOutfit(current, product, products, initialColor).selections;
      return next.map((item) =>
        item.productId === product.id && initialSize ? { ...item, size: initialSize } : item,
      );
    });
  }, [initialProduct, initialColor, initialSize, products]);

  // A ready look opens with all its pieces; the shopper then swaps or removes any of them.
  useEffect(() => {
    const wanted = parseLookItemsParam(initialItems);
    if (!wanted.length || !products.length) return;
    setSelections((current) => {
      let next = current;
      for (const it of wanted) {
        const product = products.find((p) => p.id === it.productId);
        if (!product || product.stock <= 0 || next.some((s) => s.productId === product.id))
          continue;
        next = addToOutfit(next, product, products, it.color).selections;
      }
      return next;
    });
  }, [initialItems, products]);

  // Each item's size: the one picked for it, or the shopper's own size from "My sizes" when the item has it.
  const selected = selections.flatMap((selection) => {
    const product = products.find((item) => item.id === selection.productId);
    if (!product) return [];
    const sizing = sizeOptions(product, categories);
    return [
      {
        selection: { ...selection, size: resolveSize(sizing, selection.size, mySizes) },
        product,
        sizing,
      },
    ];
  });
  const missingSizes = selected.filter(({ selection, sizing }) => sizing && !selection.size);
  const sizeKey = selected
    .map(
      ({ selection }) => `${selection.productId}:${selection.color ?? ""}:${selection.size ?? ""}`,
    )
    .join("|");
  const sections = groupOutfitProducts(products.filter((product) => product.outfit?.enabled));

  const naiveTotal = outfitTotal(selections, products);

  useEffect(() => {
    if (!selected.length) {
      setQuote(null);
      setQuoteError(false);
      return;
    }
    let cancelled = false;
    const picks = selected.map(({ selection }) => selection);
    quoteOutfit(outfitQuoteItems(selected))
      // The check may stand in a size or color the shopper hasn't picked yet: keep their own picks on the priced items.
      .then((q) => ({
        ...q,
        items: q.items.map((item, i) => ({
          ...item,
          color: picks[i]?.color ?? item.color,
          size: picks[i]?.size,
        })),
      }))
      .then((q) => {
        if (!cancelled) {
          setQuote(q);
          setQuoteError(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQuote(null);
          setQuoteError(true);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sizeKey]);

  const total = quote?.total ?? naiveTotal;
  const savings = quote?.savings ?? 0;
  const currentPercent = quote?.discountPercentage ?? 0;
  const upcoming = nextTier(tiers, selected.length, currentPercent);

  const announceReplaced = (replaced: Product[], product: Product) => {
    if (replaced.length)
      toast(
        replaced.length === 1
          ? trf("«{old}» заменён на «{new}»", { old: replaced[0]!.name, new: product.name })
          : trf("Убрано: {list}", { list: replaced.map((item) => `«${item.name}»`).join(", ") }),
        {
          description: tr(
            "В образе может быть два верха и по одной вещи остального, а к комплекту — один верх и обувь.",
          ),
        },
      );
  };
  const toggle = (product: Product) => {
    if (selections.some((item) => item.productId === product.id)) {
      setSelections(selections.filter((item) => item.productId !== product.id));
      return;
    }
    const result = addToOutfit(selections, product, products);
    if (result.blocked) {
      toast(result.blocked);
      return;
    }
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
    if (result.blocked) {
      toast(result.blocked);
      return;
    }
    setSelections(result.selections);
    announceReplaced(result.replaced, product);
  };

  const setItemSize = (productId: string, size: string) => {
    setSelections((current) =>
      current.map((item) => (item.productId === productId ? { ...item, size } : item)),
    );
    const sizing = selected.find((item) => item.product.id === productId)?.sizing ?? null;
    if (sizing && rememberable(sizing, size)) sizeService.setMine(sizing.kind, size);
  };
  const setMySize = (kind: SizeKind, size: string | undefined) => {
    sizeService.setMine(kind, size);
    // A new "my size" replaces sizes picked by hand for that kind, so the whole look follows it.
    if (size)
      setSelections((current) =>
        current.map((item) => {
          const product = products.find((p) => p.id === item.productId);
          const sizing = product ? sizeOptions(product, categories) : null;
          return sizing?.kind === kind && !sizing.generic && sizing.sizes.includes(size)
            ? { ...item, size }
            : item;
        }),
      );
  };

  const addToCart = () => {
    if (!selected.length) return;
    if (missingSizes.length) {
      setShowMissingSizes(true);
      toast.error(tr("Укажите размер для всех вещей образа"), {
        description: missingSizes.map(({ product }) => product.name).join(", "),
      });
      return;
    }
    const groupId = uid();
    const priced = new Map(
      quote?.items.map((i) => [`${i.productId}:${i.color ?? ""}:${i.size ?? ""}`, i]),
    );
    cartService.addOutfit(
      selected.map(({ selection, product }) => {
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
      }),
    );
    toast.success(
      savings > 0
        ? trf("Образ добавлен в корзину — скидка {sum}", { sum: formatUZS(savings) })
        : tr("Образ добавлен в корзину"),
    );
    void navigate({ to: "/cart" });
  };

  if (status === "loading" && !products.length) {
    return (
      <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        <div className="h-[380px] animate-pulse rounded-3xl bg-muted" />
        <div className="h-[380px] animate-pulse rounded-3xl bg-muted" />
      </div>
    );
  }
  if (status === "error" && !products.length) {
    return (
      <div className="rounded-2xl bg-muted p-10 text-center">
        <p className="font-semibold">{tr("Не удалось загрузить товары")}</p>
        <button
          onClick={() => void refreshCatalog()}
          className="mt-3 rounded-xl bg-primary px-4 py-2 text-primary-foreground"
        >
          {tr("Попробовать снова")}
        </button>
      </div>
    );
  }

  const applyLook = (look: GeneratedLook) => {
    setSelections((current) =>
      look.items.map(({ product, color }) => {
        const previous = current.find((item) => item.productId === product.id);
        // Sizes come from "My sizes" (or the one picked before) when the look is shown.
        return { productId: product.id, color, size: previous?.size };
      }),
    );
    toast.success(tr("Лук перенесён в конструктор"), {
      description: tr("Можно заменить любую вещь или сразу добавить образ в корзину."),
    });
    canvasRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-extrabold sm:text-2xl">
          <WandSparkles className="h-6 w-6 text-primary" />
          {tr("Подбери себе лук")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {tr("Выберите вещи из каждого раздела, проверьте образ и добавьте его в корзину.")}
        </p>
        {tiers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label={tr("Скидки за образ")}>
            {tiers.map((tier) => (
              <span
                key={`${tier.minimumQuantity}-${tier.percent}`}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold",
                  currentPercent === tier.percent && selected.length >= tier.minimumQuantity
                    ? "border-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground",
                )}
              >
                {tier.minimumQuantity} {itemsWord(tier.minimumQuantity)} −{tier.percent}%
              </span>
            ))}
          </div>
        )}
      </div>
      <LookSuggestions
        products={products}
        categories={categories}
        selections={selections}
        preferMine={Boolean(initialProduct)}
        onUse={applyLook}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)]">
        <section
          className="min-w-0 space-y-3 lg:sticky lg:top-36"
          aria-label={tr("Предпросмотр образа")}
        >
          <div
            ref={canvasRef}
            className="relative mx-auto h-[340px] max-w-[340px] overflow-hidden rounded-3xl border bg-muted sm:h-[380px]"
          >
            {selected.length ? (
              <OutfitCanvas
                items={selected.map(({ selection, product }) => ({
                  product,
                  color: selection.color,
                }))}
              />
            ) : (
              <div className="grid h-full place-items-center p-6 text-center text-muted-foreground">
                <div>
                  <Shirt className="mx-auto mb-2 h-10 w-10" />
                  <p className="text-sm font-medium">{tr("Выберите вещи в разделах")}</p>
                  <p className="mt-1 text-xs">{tr("Они появятся здесь")}</p>
                </div>
              </div>
            )}
          </div>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={() => setTryOnOpen(true)}
              className="mx-auto flex w-full max-w-[340px] items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary/10"
            >
              <Sparkles className="h-4 w-4" />
              {tr("Примерить: на себе или на манекене")}
            </button>
          )}
          <TryOnDialog
            open={tryOnOpen}
            onOpenChange={setTryOnOpen}
            pieces={selected.map(({ selection, product }) => ({ product, color: selection.color }))}
            onStarted={() =>
              setTimeout(
                () =>
                  document
                    .getElementById("try-on")
                    ?.scrollIntoView({ behavior: "smooth", block: "center" }),
                150,
              )
            }
          />
          <TryOnResult onRetry={() => setTryOnOpen(true)} />
          <div className="rounded-2xl border p-3">
            <div className="mb-3">
              <MySizesPanel value={mySizes} onChange={setMySize} />
            </div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold">{tr("Выбранные товары")}</h2>
              <span className="text-xs text-muted-foreground">
                {trf("{n} шт.", { n: selected.length })}
              </span>
            </div>
            {selected.length ? (
              <ul className="mb-3 divide-y">
                {selected.map(({ selection, product, sizing }) => (
                  <li key={product.id} className="flex items-center gap-2 py-2">
                    <img
                      src={outfitImage(product, selection.color)}
                      alt=""
                      className="h-10 w-10 rounded-lg bg-muted object-contain"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{product.name}</p>
                      {sizing ? (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                          {selection.color && (
                            <span className="text-[11px] text-muted-foreground">
                              {selection.color}
                            </span>
                          )}
                          <SizeSelect
                            options={sizing}
                            value={selection.size}
                            onChange={(size) => setItemSize(product.id, size)}
                            invalid={showMissingSizes && !selection.size}
                          />
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          {[selection.color, selection.size].filter(Boolean).join(" · ") ||
                            tr("Без варианта")}
                        </p>
                      )}
                    </div>
                    <span className="whitespace-nowrap text-xs font-semibold">
                      {formatUZS(product.price)}
                    </span>
                    <button
                      onClick={() =>
                        setSelections((current) =>
                          current.filter((item) => item.productId !== product.id),
                        )
                      }
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-destructive"
                      aria-label={trf("Убрать {name}", { name: product.name })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mb-3 text-xs text-muted-foreground">{tr("Пока ничего не выбрано.")}</p>
            )}
            <div className="mb-3 border-t pt-3">
              {savings > 0 && (
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {tr("Скидка за образ")}
                    {quote?.discountPercentage ? ` (${quote.discountPercentage}%)` : ""}
                  </span>
                  <span className="font-semibold text-success">−{formatUZS(savings)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="font-bold">{tr("Итого")}</span>
                <span className="text-lg font-extrabold">{formatUZS(total)}</span>
              </div>
              {upcoming && (
                <p className="mt-1 text-xs text-primary">
                  {trf("Добавьте ещё {n} {word} — скидка станет {p}%", {
                    n: upcoming.minimumQuantity - selected.length,
                    word: itemsWord(upcoming.minimumQuantity - selected.length),
                    p: upcoming.percent,
                  })}
                </p>
              )}
              {quoteError && selected.length > 1 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {tr("Не удалось проверить скидку на образ — показана сумма без неё.")}
                </p>
              )}
            </div>
            <button
              onClick={addToCart}
              disabled={!selected.length}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"
            >
              <ShoppingCart className="h-4 w-4" />
              {tr("Добавить образ в корзину")}
            </button>
          </div>
        </section>

        <section className="min-w-0 space-y-6" aria-label={tr("Товары для образа")}>
          {sections.length ? (
            sections.map((section) => (
              <OutfitRail
                key={section.key}
                title={tr(section.title)}
                products={section.products}
                isSelected={(id) => selections.some((item) => item.productId === id)}
                colorOf={(id) => selections.find((item) => item.productId === id)?.color}
                onToggle={toggle}
                onPickColor={pickColor}
              />
            ))
          ) : (
            <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              {tr(
                "Пока нет товаров для конструктора. Включите «Available in Outfit Builder» в карточке товара.",
              )}
            </div>
          )}
        </section>
      </div>
      {/* Phone: what is picked, the total and "add the look" stay in reach while scrolling the rails. */}
      {selected.length > 0 && (
        <>
          <div className="h-16 lg:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-[var(--mobile-nav-h)] z-30 flex items-center gap-2 border-t bg-background/95 px-4 py-2 backdrop-blur md:bottom-0 lg:hidden">
            <button
              type="button"
              onClick={() =>
                canvasRef.current?.scrollIntoView({ behavior: "smooth", block: "center" })
              }
              className="min-w-0 flex-1 text-left"
              aria-label={tr("Посмотреть образ")}
            >
              <div className="truncate text-xs text-muted-foreground">
                {trf("{n} шт.", { n: selected.length })}
                {savings > 0 ? ` · −${formatUZS(savings)}` : ""}
              </div>
              <div className="truncate text-lg font-extrabold leading-tight">
                {formatUZS(total)}
              </div>
            </button>
            <button
              onClick={addToCart}
              className="flex h-11 shrink-0 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-primary-foreground"
            >
              <ShoppingCart className="h-4 w-4" />
              {tr("В корзину")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** One horizontal slider of small product cards for a single section of the look. */
function OutfitRail({
  title,
  products,
  isSelected,
  colorOf,
  onToggle,
  onPickColor,
}: {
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
    if (el)
      el.scrollBy({ left: direction * Math.max(160, el.clientWidth * 0.8), behavior: "smooth" });
  };
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-base font-extrabold">
          {title}{" "}
          <span className="text-xs font-medium text-muted-foreground">{products.length}</span>
        </h2>
        {products.length > 2 && (
          <div className="hidden gap-1 sm:flex">
            <button
              onClick={() => scroll(-1)}
              className="grid h-8 w-8 place-items-center rounded-full border hover:bg-muted"
              aria-label={trf("{title}: назад", { title })}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => scroll(1)}
              className="grid h-8 w-8 place-items-center rounded-full border hover:bg-muted"
              aria-label={trf("{title}: вперёд", { title })}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
      <div
        ref={track}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 scrollbar-none lg:mx-0 lg:px-0"
      >
        {products.map((product) => {
          const chosen = isSelected(product.id);
          const chosenColor = colorOf(product.id);
          return (
            <article
              key={product.id}
              className={cn(
                "w-[140px] shrink-0 snap-start overflow-hidden rounded-xl border bg-card sm:w-[160px]",
                chosen && "border-primary ring-1 ring-primary",
              )}
            >
              <Link to="/product/$slug" params={{ slug: product.slug }} className="block bg-muted">
                <img
                  src={product.images[0]}
                  alt={product.name}
                  loading="lazy"
                  className="aspect-square w-full object-cover"
                />
              </Link>
              <div className="space-y-1.5 p-2">
                <Link
                  to="/product/$slug"
                  params={{ slug: product.slug }}
                  className="line-clamp-2 min-h-8 text-xs font-medium leading-4 hover:text-primary"
                >
                  {product.name}
                </Link>
                <p className="text-sm font-extrabold">{formatUZS(product.price)}</p>
                {outfitColorOptions(product.variants.colors).length > 1 && (
                  <ColorSwatches
                    colors={outfitColorOptions(product.variants.colors)}
                    value={chosen ? chosenColor : undefined}
                    onPick={(color) => onPickColor(product, color)}
                    productName={product.name}
                  />
                )}
                <button
                  disabled={!chosen && product.stock <= 0}
                  onClick={() => onToggle(product)}
                  aria-pressed={chosen}
                  className={cn(
                    "flex h-9 w-full items-center justify-center gap-1 rounded-lg border text-xs font-semibold",
                    chosen ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                    "disabled:cursor-not-allowed disabled:opacity-50",
                  )}
                >
                  {chosen ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {tr(chosen ? "Убрать" : product.stock > 0 ? "Добавить" : "Нет в наличии")}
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
function ColorSwatches({
  colors,
  value,
  onPick,
  productName,
}: {
  colors: string[];
  value?: string;
  onPick: (color: string) => void;
  productName: string;
}) {
  const shown = colors.slice(0, 5);
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      role="radiogroup"
      aria-label={trf("{name}: цвет", { name: productName })}
    >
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
            className={cn(
              "h-6 w-6 rounded-full border border-black/15",
              active && "ring-2 ring-primary ring-offset-1 ring-offset-card",
            )}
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
            className={cn(
              "max-w-[64px] truncate rounded-full border px-1.5 py-0.5 text-[10px]",
              active && "border-primary text-primary",
            )}
          >
            {color}
          </button>
        );
      })}
      {colors.length > shown.length && (
        <span className="text-[10px] text-muted-foreground">+{colors.length - shown.length}</span>
      )}
    </div>
  );
}
