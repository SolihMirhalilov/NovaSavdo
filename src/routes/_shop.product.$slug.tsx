import { Link, createFileRoute } from "@tanstack/react-router";
import { Heart, Minus, Plus, ShieldCheck, Truck, WandSparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { trackProductView } from "@/lib/track";
import { toast } from "sonner";
import { ProductRail } from "@/components/shop/ProductCard";
import { ProductBadges } from "@/components/shop/ProductBadges";
import { ShopLine } from "@/components/shop/ShopLine";
import { isBadgeSpecKey } from "@/lib/badges";
import { DELIVERY_DAYS, DELIVERY_FEE, FREE_DELIVERY_FROM } from "@/lib/delivery";
import { formatUZS } from "@/lib/format";
import { useT } from "@/lib/i18n";
import { isLookSpecKey } from "@/lib/lookGenerator";
import { seedProducts } from "@/lib/seed";
import { cartService, favoritesService, sizeService } from "@/lib/services";
import { pickSize, rememberable, sizeOptions } from "@/lib/sizes";
import { SizeChips } from "@/components/shop/SizePicker";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { tr, trf } from "@/lib/tr";

/** Why the price is lower than the crossed-out one, under the price on the product page. */
const DISCOUNT_NOTE = "Почему дешевле: мы не берём товар через третьи и четвёртые руки, работаем без перекупщиков и посредников и везём его под заказ, без склада.";

export const Route = createFileRoute("/_shop/product/$slug")({
  head: ({ params }) => {
    const p = seedProducts.find((x) => x.slug === params.slug);
    const title = p ? `${p.name} — Nuqta` : "Товар — Nuqta";
    const desc = p ? `${p.name}, ${p.brand}. Цена ${formatUZS(p.price)}. Заказ с доставкой по Узбекистану.` : "Товар в Nuqta";
    return { meta: [
      { title }, { name: "description", content: desc }, { property: "og:title", content: title }, { property: "og:description", content: desc },
      { property: "og:type", content: "product" }, { name: "twitter:card", content: "summary_large_image" },
      ...(p ? [{ property: "og:image", content: p.images[0] }, { name: "twitter:image", content: p.images[0] }] : []),
    ] };
  },
  component: ProductPage,
});

function ProductPage() {
  const { slug } = Route.useParams();
  // Keyed by slug: moving from one product to another starts with fresh state (photo 1, the shopper's own size, first color).
  return <ProductView key={slug} slug={slug} />;
}

function ProductView({ slug }: { slug: string }) {
  const t = useT();
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const favorites = useStore((s) => s.favorites);
  const p = products.find((x) => x.slug === slug);
  useEffect(() => {
    if (p?.id) trackProductView(p.id);
  }, [p?.id]);
  const [img, setImg] = useState(0);
  const [qty, setQty] = useState(1);
  const mySizes = useStore((s) => s.mySizes);
  const sizing = p ? sizeOptions(p, categories) : null;
  const [size, setSize] = useState<string | undefined>(() => pickSize(sizing, mySizes));
  const [sizeError, setSizeError] = useState(false);
  const [color, setColor] = useState<string | undefined>(p?.variants.colors[0]);
  const chooseSize = (value: string) => {
    setSize(value);
    setSizeError(false);
    if (sizing && rememberable(sizing, value)) sizeService.setMine(sizing.kind, value);
  };
  const addToCart = () => {
    if (!p) return;
    if (sizing && !size) {
      setSizeError(true);
      toast.error(tr("Выберите размер"));
      document.getElementById("size-picker")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    cartService.add({ productId: p.id, quantity: qty, size, color });
    toast.success(tr("Товар добавлен в корзину"));
  };
  if (!p) return <div className="py-20 text-center"><h1 className="text-2xl font-bold">{tr("Товар не найден")}</h1><Link to="/catalog" className="mt-4 inline-block text-primary">{tr("В каталог")}</Link></div>;
  const specRows = Object.entries(p.specs ?? {}).filter(([k, v]) => !isLookSpecKey(k) && !isBadgeSpecKey(k) && v !== null && v !== undefined && String(v).trim() !== "");
  const cat = categories.find((c) => c.id === p.categoryId);
  // Never point the main photo at a missing index (e.g. after the photo list changes).
  const activeImg = img < p.images.length ? img : 0;
  const mainSrc = p.images[activeImg];
  const fav = favorites.includes(p.id);
  const similar = products.filter((x) => x.id !== p.id && (x.categoryId === p.categoryId || x.categoryId === cat?.parentId || categories.find((c) => c.id === x.categoryId)?.parentId === (cat?.parentId ?? cat?.id))).slice(0, 10);

  return (
    <div className="space-y-12">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col-reverse gap-3 self-start sm:flex-row sm:items-start">
          <div className="flex gap-2 sm:flex-col">
            {p.images.map((src, i) => <button key={i} onClick={() => setImg(i)} className={cn("h-16 w-16 overflow-hidden rounded-lg border-2", i === activeImg ? "border-primary" : "border-transparent")}><img src={src} alt="" className="h-full w-full object-cover" /></button>)}
          </div>
          <div className="relative aspect-square w-full flex-1 overflow-hidden rounded-3xl bg-muted">
            {mainSrc && <img src={mainSrc} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />}
            {mainSrc && <img key={mainSrc} src={mainSrc} alt={p.name} decoding="async" className="relative h-full w-full object-contain" />}
            <ProductBadges product={p} size="lg" className="absolute left-4 top-4" />
          </div>
        </div>
        <div className="space-y-5">
          <div>
            {cat && <Link to="/category/$slug" params={{ slug: cat.slug }} className="text-sm text-primary">{cat.name}</Link>}
            <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">{p.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{tr("Бренд:")} <b className="text-foreground">{p.brand}</b> · Арт. {p.sku} · Штрихкод {p.barcode}</p>
            <ShopLine sellerId={p.sellerId} />
          </div>
          <div className="flex items-baseline gap-3"><span className="text-3xl font-extrabold">{formatUZS(p.price)}</span>{p.oldPrice && <span className="text-lg text-muted-foreground line-through">{formatUZS(p.oldPrice)}</span>}</div>
          {p.oldPrice && p.oldPrice > p.price && <p className="-mt-3 text-xs leading-snug text-muted-foreground">{tr(DISCOUNT_NOTE)}</p>}
          {p.variants.colors.length > 0 && <Opt title={`${tr("Цвет")}: ${color ?? ""}`} values={p.variants.colors} value={color} onChange={setColor} />}
          {sizing && <SizeChips options={sizing} value={size} onChange={chooseSize} invalid={sizeError} />}
          <p className={cn("text-sm font-semibold", p.stock > 0 ? "text-teal" : "text-sale")}>{p.stock > 0 ? tr("Под заказ") : t("outOfStock")}</p>
          {p.stock > 0 && <p className="-mt-2 text-lg font-extrabold" data-testid="delivery-days">{trf("Доставка за {min}–{max} дней", DELIVERY_DAYS)}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl border">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3" aria-label={tr("Меньше")}><Minus className="h-4 w-4" /></button>
              <span className="w-10 text-center font-bold tabular-nums">{qty}</span>
              <button onClick={() => setQty((q) => Math.min(p.stock, q + 1))} className="p-3" aria-label={tr("Больше")}><Plus className="h-4 w-4" /></button>
            </div>
            <button disabled={p.stock <= 0} onClick={addToCart} className="flex-1 rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground">{t("addToCart")}</button>
            <button onClick={() => favoritesService.toggle(p.id)} className="rounded-xl border p-3" aria-label={tr("Избранное")}><Heart className={cn("h-5 w-5", fav && "fill-sale text-sale")} /></button>
          </div>
          <div className="grid gap-2 rounded-2xl bg-muted p-4 text-sm">
            <span className="flex items-center gap-2"><Truck className="h-4 w-4 text-primary" />{trf("Доставка по Ташкенту {fee}, от {free} бесплатно", { fee: formatUZS(DELIVERY_FEE), free: formatUZS(FREE_DELIVERY_FROM) })}</span>
            <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" />{tr("Оплата при получении — менеджер позвонит для подтверждения")}</span>
          </div>
          <div><h2 className="mb-2 font-bold">{tr("Описание")}</h2><p className="text-sm leading-relaxed text-muted-foreground">{p.description}</p></div>
          {specRows.length > 0 && <div><h2 className="mb-2 font-bold">{tr("Характеристики")}</h2><dl className="divide-y rounded-xl border text-sm">{specRows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 px-4 py-2"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{String(v)}</dd></div>)}</dl></div>}
          <section className="rounded-2xl border bg-primary/5 p-5">
            <div className="flex items-start gap-3"><WandSparkles className="mt-1 h-6 w-6 shrink-0 text-primary" /><div><h2 className="font-extrabold">Подбери себе лук</h2><p className="mt-1 text-sm text-muted-foreground">Соберите образ из товаров магазина и добавьте его в корзину.</p></div></div>
            <Link to="/create-your-look" search={{ product: p.id, color, size }} className="mt-4 block rounded-xl bg-primary py-3 text-center font-bold text-primary-foreground hover:bg-primary/90">Подбери себе лук</Link>
          </section>
        </div>
      </div>
      <ProductRail title={t("similar")} products={similar} />
    </div>
  );
}

function Opt({ title, values, value, onChange }: { title: string; values: string[]; value?: string; onChange: (v: string) => void }) {
  return <div><p className="mb-2 text-sm font-semibold">{title}</p><div className="flex flex-wrap gap-2">{values.map((v) => <button key={v} onClick={() => onChange(v)} className={cn("rounded-lg border-2 px-3 py-1.5 text-sm", v === value ? "border-primary text-primary" : "hover:border-primary/40")}>{v}</button>)}</div></div>;
}
