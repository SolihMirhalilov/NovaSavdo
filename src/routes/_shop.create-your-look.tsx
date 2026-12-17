import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { Check, Plus, Shirt, ShoppingCart, Trash2, WandSparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { quoteOutfit, type OutfitQuote } from "@/lib/db";
import { formatUZS } from "@/lib/format";
import { uid } from "@/lib/format";
import { meta } from "@/lib/meta";
import { outfitImage, outfitLayoutStyle, outfitTotal, toggleOutfitProduct, type OutfitSelection } from "@/lib/outfit";
import { cartService } from "@/lib/services";
import { refreshCatalog, useCatalogStatus, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const outfitSearchSchema = z.object({
  product: z.string().optional(),
  color: z.string().optional(),
  size: z.string().optional(),
});

export const Route = createFileRoute("/_shop/create-your-look")({
  validateSearch: zodValidator(outfitSearchSchema),
  head: () => meta("Подбери себе лук", "Соберите образ из реальных товаров Nova Savdo и добавьте его в корзину."),
  component: OutfitBuilder,
});

function OutfitBuilder() {
  const navigate = useNavigate();
  const { product: initialProduct, color: initialColor, size: initialSize } = Route.useSearch();
  const products = useStore((state) => state.products);
  const categories = useStore((state) => state.categories);
  const status = useCatalogStatus();
  const [selections, setSelections] = useState<OutfitSelection[]>([]);
  const [quote, setQuote] = useState<OutfitQuote | null>(null);
  const [quoteError, setQuoteError] = useState(false);

  useEffect(() => {
    if (!initialProduct) return;
    const product = products.find((item) => item.id === initialProduct);
    if (!product || product.stock <= 0) return;
    setSelections((current) => current.some((item) => item.productId === product.id)
      ? current
      : [...current, {
          productId: product.id,
          color: initialColor ?? product.variants.colors[0],
          size: initialSize ?? product.variants.sizes[0],
        }]);
  }, [initialProduct, initialColor, initialSize, products]);

  const selected = selections.flatMap((selection) => {
    const product = products.find((item) => item.id === selection.productId);
    return product ? [{ selection, product }] : [];
  });
  const available = products.filter((product) => product.outfit?.enabled);
  const groups = categories
    .map((category) => ({
      category,
      products: available.filter((product) => product.categoryId === category.id),
    }))
    .filter((group) => group.products.length > 0);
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
    return <div className="grid gap-6 lg:grid-cols-2"><div className="h-[520px] animate-pulse rounded-3xl bg-muted" /><div className="h-[520px] animate-pulse rounded-3xl bg-muted" /></div>;
  }
  if (status === "error" && !products.length) {
    return <div className="rounded-2xl bg-muted p-10 text-center"><p className="font-semibold">Не удалось загрузить товары</p><button onClick={() => void refreshCatalog()} className="mt-3 rounded-xl bg-primary px-4 py-2 text-primary-foreground">Попробовать снова</button></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold sm:text-3xl"><WandSparkles className="h-7 w-7 text-primary" />Подбери себе лук</h1>
        <p className="mt-1 text-sm text-muted-foreground">Выберите товары, проверьте образ и добавьте его в корзину.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="space-y-4 lg:sticky lg:top-36" aria-label="Предпросмотр образа">
          <div className="relative h-[420px] overflow-hidden rounded-3xl border bg-muted sm:h-[520px]">
            {selected.length ? selected.map(({ selection, product }, index) => {
              const layout = outfitLayoutStyle(product, index);
              return (
                <img
                  key={product.id}
                  src={outfitImage(product, selection.color)}
                  alt={product.name}
                  className="absolute object-contain drop-shadow-md"
                  style={{ top: layout.top, left: layout.left, right: layout.right, height: layout.height, transform: layout.transform, zIndex: layout.zIndex }}
                />
              );
            }) : (
              <div className="grid h-full place-items-center p-8 text-center text-muted-foreground">
                <div><Shirt className="mx-auto mb-3 h-12 w-12" /><p className="font-medium">Выберите товары справа</p><p className="mt-1 text-sm">Они появятся здесь</p></div>
              </div>
            )}
          </div>
          <div className="rounded-2xl border p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-bold">Выбранные товары</h2>
              <span className="text-sm text-muted-foreground">{selected.length} шт.</span>
            </div>
            {selected.length ? (
              <ul className="mb-4 divide-y">
                {selected.map(({ selection, product }) => (
                  <li key={product.id} className="flex items-center gap-3 py-3">
                    <img src={outfitImage(product, selection.color)} alt="" className="h-12 w-12 rounded-lg bg-muted object-contain" />
                    <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{product.name}</p><p className="text-xs text-muted-foreground">{[selection.color, selection.size].filter(Boolean).join(" · ") || "Без варианта"}</p></div>
                    <span className="whitespace-nowrap text-sm font-semibold">{formatUZS(product.price)}</span>
                    <button onClick={() => setSelections((current) => current.filter((item) => item.productId !== product.id))} className="p-2 text-muted-foreground hover:text-destructive" aria-label={`Убрать ${product.name}`}><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="mb-4 text-sm text-muted-foreground">Пока ничего не выбрано.</p>}
            <div className="mb-4 border-t pt-4">
              {savings > 0 && (
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Скидка за образ{quote?.discountPercentage ? ` (${quote.discountPercentage}%)` : ""}</span>
                  <span className="font-semibold text-success">−{formatUZS(savings)}</span>
                </div>
              )}
              <div className="flex items-center justify-between"><span className="font-bold">Итого</span><span className="text-xl font-extrabold">{formatUZS(total)}</span></div>
              {quoteError && selected.length > 1 && <p className="mt-1 text-xs text-muted-foreground">Не удалось проверить скидку на образ — показана сумма без неё.</p>}
            </div>
            <button onClick={addToCart} disabled={!selected.length} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 font-bold text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"><ShoppingCart className="h-5 w-5" />Добавить образ в корзину</button>
          </div>
        </section>

        <section className="min-w-0" aria-label="Товары для образа">
          <h2 className="mb-4 text-xl font-extrabold">Товары</h2>
          {groups.length ? <div className="space-y-7">{groups.map(({ category, products: items }) => (
            <div key={category.id}>
              <h3 className="mb-3 font-bold">{category.name}</h3>
              <div className="grid grid-cols-2 gap-3">
                {items.map((product) => {
                  const isSelected = selections.some((item) => item.productId === product.id);
                  return (
                    <article key={product.id} className={cn("overflow-hidden rounded-2xl border bg-card", isSelected && "border-primary")}>
                      <Link to="/product/$slug" params={{ slug: product.slug }} className="block bg-muted"><img src={product.images[0]} alt={product.name} className="aspect-square w-full object-cover" /></Link>
                      <div className="space-y-2 p-3">
                        <Link to="/product/$slug" params={{ slug: product.slug }} className="line-clamp-2 min-h-10 text-sm font-medium hover:text-primary">{product.name}</Link>
                        <p className="font-extrabold">{formatUZS(product.price)}</p>
                        <button disabled={!isSelected && product.stock <= 0} onClick={() => setSelections((current) => toggleOutfitProduct(current, product))} aria-pressed={isSelected} className={cn("flex w-full items-center justify-center gap-1.5 rounded-lg border py-2 text-sm font-semibold", isSelected ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted", "disabled:cursor-not-allowed disabled:opacity-50")}>
                          {isSelected ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{isSelected ? "Убрать" : product.stock > 0 ? "Добавить" : "Нет в наличии"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}</div> : (
            <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">Пока нет товаров для конструктора. Включите «Available in Outfit Builder» в карточке товара.</div>
          )}
        </section>
      </div>
    </div>
  );
}
