import { guessOutfitCategory } from "@/lib/outfit";
import { Upload, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Area, Btn, Field, Modal, Select, errMsg } from "@/components/admin/ui";
import { slugify, uploadImage, uploadOutfitImage } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  BADGES,
  BADGE_KEY,
  CARD_BADGE_LIMIT,
  parseBadges,
  withBadges,
  type BadgeId,
} from "@/lib/badges";
import {
  LOOK_GENDER_KEY,
  LOOK_SEASON_KEY,
  LOOK_STYLE_KEY,
  guessSeasonsFromName,
  guessStylesFromName,
  parseSeasons,
  parseStyles,
  type LookSeason,
  type LookStyle,
} from "@/lib/lookGenerator";
import { nextSellerSku, sellerError, type Seller } from "@/lib/sellers";
import { tr } from "@/lib/tr";

export type ProductRow = {
  id: string;
  slug: string;
  sku: string;
  barcode: string | null;
  name_ru: string;
  name_uz: string | null;
  name_en: string | null;
  description_ru: string;
  description_uz: string | null;
  description_en: string | null;
  price: number;
  old_price: number | null;
  category_id: string;
  brand_id: string | null;
  seller_id: string | null;
  is_active: boolean;
  is_featured: boolean;
  outfit_enabled: boolean;
  outfit_category: string | null;
  outfit_default_position: string | null;
  outfit_default_scale: number | null;
  outfit_layer_priority: number | null;
  specs: Json | null;
  sizes: string[];
  colors: string[];
  brands: { name: string } | null;
  product_images: { id: string; url: string; sort_order: number }[];
  product_outfit_images: { id: string; color: string; image_url: string }[];
  inventory: { quantity: number } | { quantity: number }[] | null;
};

/** Must match outfit_category_matches() in drizzle/migrations/0004_add_outfit_builder.sql and the discount rules' required_categories/additional_categories. */
const OUTFIT_CATEGORIES = [
  { value: "", label: "— tanlanmagan —" },
  { value: "outerwear", label: "Tashqi kiyim (куртка, пальто)" },
  { value: "tops", label: "Yuqori kiyim (футболка, свитер)" },
  { value: "bottoms", label: "Quyi kiyim (брюки, джинсы)" },
  { value: "shoes", label: "Oyoq kiyim" },
  { value: "hats", label: "Bosh kiyim" },
  { value: "bags", label: "Sumka" },
  { value: "accessory", label: "Aksessuar" },
];
const OUTFIT_POSITIONS = [
  { value: "auto", label: "Avtomatik (kategoriya bo'yicha)" },
  { value: "center", label: "Markazda" },
  { value: "left", label: "Chapda" },
  { value: "right", label: "O'ngda" },
  { value: "top", label: "Yuqorida" },
  { value: "bottom", label: "Pastda" },
];
export type Cat = { id: string; name_ru: string; parent_id: string | null };
/** Saved in products.specs as look_style / look_gender; the "Готовые луки" block on /create-your-look reads them. */
const LOOK_STYLE_OPTIONS: { value: LookStyle; label: string }[] = [
  { value: "classic", label: "Klassik" },
  { value: "casual", label: "Kundalik (casual)" },
  { value: "sport", label: "Sport" },
];
const LOOK_SEASON_OPTIONS: { value: LookSeason; label: string }[] = [
  { value: "spring-summer", label: "Bahor–yoz" },
  { value: "autumn-winter", label: "Kuz–qish" },
];
const LOOK_GENDER_OPTIONS = [
  { value: "", label: "Avto (nomi va bo'limi bo'yicha)" },
  { value: "men", label: "Erkaklar" },
  { value: "women", label: "Ayollar" },
  { value: "unisex", label: "Uniseks" },
  { value: "kids", label: "Bolalar" },
];
const specObject = (specs: ProductRow["specs"]): { [key: string]: Json | undefined } =>
  specs && typeof specs === "object" && !Array.isArray(specs) ? specs : {};
const specText = (specs: ProductRow["specs"], key: string) => {
  const v = specObject(specs)[key];
  return typeof v === "string" ? v : "";
};
export const qty = (r: ProductRow) =>
  (Array.isArray(r.inventory) ? r.inventory[0]?.quantity : r.inventory?.quantity) ?? 0;

/**
 * Product form shared by the admin panel and the seller cabinet.
 * With `seller` it works for that shop only: no brand or "featured" fields, photos go to the shop's own folder,
 * the article starts with the shop prefix and stock is set through seller_set_stock().
 * Without it (admin) a shop can be picked from `sellers`.
 */
export function ProductEditor({
  row,
  cats,
  onClose,
  onSaved,
  seller,
  sellers = [],
}: {
  row: ProductRow | null;
  cats: Cat[];
  onClose: () => void;
  onSaved: () => void;
  seller?: Seller;
  sellers?: Seller[];
}) {
  const [images, setImages] = useState<string[]>(
    row
      ? [...row.product_images].sort((a, b) => a.sort_order - b.sort_order).map((i) => i.url)
      : [],
  );
  // Outfit cutout PNGs keyed by color ("" = generic/no-color fallback, used when the product has no color variants).
  const [outfitImages, setOutfitImages] = useState<Record<string, string>>(
    Object.fromEntries((row?.product_outfit_images ?? []).map((i) => [i.color, i.image_url])),
  );
  // A product already in the look builder without a look category gets the site's name-based guess filled in, for the admin to check.
  const suggestedCategory =
    row?.outfit_enabled && !row.outfit_category ? guessOutfitCategory(row.name_ru) : "";
  const [outfitCategory, setOutfitCategory] = useState(row?.outfit_category || suggestedCategory);
  const [outfitPosition, setOutfitPosition] = useState(row?.outfit_default_position ?? "auto");
  const [outfitScale, setOutfitScale] = useState(row?.outfit_default_scale ?? 1);
  const [outfitLayer, setOutfitLayer] = useState(row?.outfit_layer_priority ?? 0);
  const [colorsText, setColorsText] = useState(row?.colors.join(", ") ?? "");
  const [lookStyles, setLookStyles] = useState<LookStyle[]>(
    parseStyles(specText(row?.specs ?? null, LOOK_STYLE_KEY)),
  );
  const [lookGender, setLookGender] = useState(specText(row?.specs ?? null, LOOK_GENDER_KEY));
  const [badges, setBadges] = useState<BadgeId[]>(
    parseBadges(specText(row?.specs ?? null, BADGE_KEY)),
  );
  const [lookSeasons, setLookSeasons] = useState<LookSeason[]>(
    parseSeasons(specText(row?.specs ?? null, LOOK_SEASON_KEY)),
  );
  const [nameForGuess, setNameForGuess] = useState(
    [row?.name_ru, row?.name_uz, row?.name_en].filter(Boolean).join(" | "),
  );
  const [sku, setSku] = useState(row?.sku ?? "");
  const [sellerId, setSellerId] = useState(
    row?.seller_id ?? seller?.id ?? sellers.find((s) => s.is_default)?.id ?? "",
  );
  useEffect(() => {
    if (!row && seller) void nextSellerSku(seller).then((v) => setSku((cur) => cur || v));
  }, [row, seller]);
  const folder = seller ? `seller/${seller.id}/` : "";
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [outfitUploading, setOutfitUploading] = useState<string | null>(null);
  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    setUploading(true);
    try {
      for (const f of Array.from(files)) {
        const url = await uploadImage(f, `${folder}products`);
        setImages((x) => [...x, url]);
      }
    } catch (e) {
      toast.error(errMsg(e));
    }
    setUploading(false);
  };
  const onOutfitFile = async (color: string, file: File | undefined) => {
    if (!file) return;
    setOutfitUploading(color);
    try {
      const url = await uploadOutfitImage(file, `${folder}outfits`);
      setOutfitImages((x) => ({ ...x, [color]: url }));
    } catch (e) {
      toast.error(errMsg(e));
    }
    setOutfitUploading(null);
  };
  // Distinct colors declared for this product; quote_outfit() requires an exact-color
  // product_outfit_images row whenever the product has colors, so each one needs its own cutout.
  const outfitColorSlots = colorsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!outfitColorSlots.length) outfitColorSlots.push("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    const price = Number(g("price")),
      old = g("old_price") ? Number(g("old_price")) : null,
      stock = Math.max(0, Math.floor(Number(g("stock") || 0)));
    if (!(price > 0)) {
      toast.error("Narx noto'g'ri");
      return;
    }
    // Without a look category the server can't count the item toward a look discount, though the site still shows it in the builder.
    if (f.get("outfit_enabled") === "on" && !outfitCategory) {
      toast.error("Obraz kategoriyasini tanlang: busiz obraz chegirmasi ishlamaydi");
      return;
    }
    setBusy(true);
    try {
      let brand_id: string | null = seller ? (row?.brand_id ?? null) : null;
      const brand = seller ? "" : g("brand");
      if (brand) {
        const ex = await supabase.from("brands").select("id").ilike("name", brand).maybeSingle();
        brand_id = ex.data?.id ?? null;
        if (!brand_id) {
          const ins = await supabase
            .from("brands")
            .insert({ name: brand, slug: slugify(brand) + "-" + Date.now().toString(36) })
            .select("id")
            .single();
          if (ins.error) throw ins.error;
          brand_id = ins.data.id;
        }
      }
      const list = (k: string) =>
        g(k)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      const payload = {
        name_ru: g("name_ru"),
        name_uz: g("name_uz") || null,
        name_en: g("name_en") || null,
        sku: g("sku"),
        barcode: g("barcode") || null,
        description_ru: g("description_ru"),
        description_uz: g("description_uz") || null,
        description_en: g("description_en") || null,
        price,
        old_price: old && old > price ? old : null,
        category_id: g("category_id"),
        brand_id,
        sizes: list("sizes"),
        colors: list("colors"),
        is_active: f.get("is_active") === "on",
        is_featured: seller ? (row?.is_featured ?? false) : f.get("is_featured") === "on",
        outfit_enabled: f.get("outfit_enabled") === "on",
        outfit_category: outfitCategory || null,
        outfit_default_position: outfitPosition,
        outfit_default_scale: outfitScale,
        outfit_layer_priority: outfitLayer,
        specs: withBadges(
          lookSpecs(row?.specs ?? null, lookStyles, lookGender, lookSeasons),
          badges,
        ),
      };
      const owner = seller ? seller.id : sellerId || null;
      let id = row?.id;
      if (id) {
        const r = await supabase
          .from("products")
          .update(seller ? payload : { ...payload, seller_id: owner })
          .eq("id", id);
        if (r.error) throw r.error;
      } else {
        const r = await supabase
          .from("products")
          .insert({
            ...payload,
            seller_id: owner,
            slug: `${slugify(payload.name_ru)}-${Date.now().toString(36)}`,
          })
          .select("id")
          .single();
        if (r.error) throw r.error;
        id = r.data.id;
      }
      const d = await supabase.from("product_images").delete().eq("product_id", id);
      if (d.error) throw d.error;
      if (images.length) {
        const r = await supabase
          .from("product_images")
          .insert(images.map((url, i) => ({ product_id: id!, url, sort_order: i })));
        if (r.error) throw r.error;
      }
      const removeOutfit = await supabase
        .from("product_outfit_images")
        .delete()
        .eq("product_id", id);
      if (removeOutfit.error) throw removeOutfit.error;
      const outfitRows = Object.entries(outfitImages).filter(([, url]) => url);
      if (outfitRows.length) {
        const savedOutfit = await supabase
          .from("product_outfit_images")
          .insert(outfitRows.map(([color, image_url]) => ({ product_id: id!, color, image_url })));
        if (savedOutfit.error) throw savedOutfit.error;
      }
      const cur = row ? qty(row) : 0;
      if (!row || stock !== cur) {
        const r = seller
          ? await supabase.rpc("seller_set_stock", { _product: id, _quantity: stock })
          : await supabase.rpc("adjust_stock", {
              _product: id,
              _delta: stock - cur,
              _reason: "adjustment",
              _note: "Admin",
            });
        if (r.error) throw r.error;
      }
      toast.success("Saqlandi");
      onSaved();
    } catch (e) {
      const m = errMsg(e);
      toast.error(
        m.includes("duplicate") ? "Bu SKU allaqachon mavjud" : seller ? tr(sellerError(m)) : m,
      );
    }
    setBusy(false);
  };
  return (
    <Modal open onClose={onClose} title={row ? "Mahsulotni tahrirlash" : "Yangi mahsulot"}>
      <form
        onSubmit={submit}
        onInput={(e) => {
          const t = e.target as HTMLInputElement;
          if (/^name_(ru|uz|en)$/.test(t.name)) {
            const fd = new FormData(e.currentTarget);
            setNameForGuess(
              ["name_ru", "name_uz", "name_en"]
                .map((k) => String(fd.get(k) ?? "").trim())
                .filter(Boolean)
                .join(" | "),
            );
          }
        }}
        className="grid gap-3 sm:grid-cols-2"
      >
        <Field label="Nomi (RU) *" name="name_ru" required defaultValue={row?.name_ru} />
        <Field label="Nomi (UZ)" name="name_uz" defaultValue={row?.name_uz ?? ""} />
        <Field label="Nomi (EN)" name="name_en" defaultValue={row?.name_en ?? ""} />
        <Field
          label="SKU / artikul *"
          name="sku"
          required
          value={sku}
          onChange={(e) => setSku(e.target.value)}
        />
        <Field label="Shtrix-kod" name="barcode" defaultValue={row?.barcode ?? ""} />
        {!seller && <Field label="Brend" name="brand" defaultValue={row?.brands?.name ?? ""} />}
        {!seller && sellers.length > 0 && (
          <Select label="Продавец" value={sellerId} onChange={(e) => setSellerId(e.target.value)}>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.status === "paused" ? " (приостановлен)" : ""}
              </option>
            ))}
          </Select>
        )}
        <Field
          label="Narx (so'm) *"
          name="price"
          type="number"
          min={1}
          required
          defaultValue={row?.price}
        />
        <Field
          label="Eski narx (chegirma uchun)"
          name="old_price"
          type="number"
          min={0}
          defaultValue={row?.old_price ?? ""}
        />
        <Select
          label="Kategoriya *"
          name="category_id"
          required
          defaultValue={row?.category_id ?? ""}
        >
          <option value="" disabled>
            Tanlang…
          </option>
          {cats
            .filter((c) => !c.parent_id)
            .map((c) => [
              <option key={c.id} value={c.id}>
                {c.name_ru}
              </option>,
              ...cats
                .filter((s) => s.parent_id === c.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    — {s.name_ru}
                  </option>
                )),
            ])}
        </Select>
        <Field
          label="Ombordagi soni"
          name="stock"
          type="number"
          min={0}
          defaultValue={row ? qty(row) : 0}
        />
        <Field
          label="O'lchamlar (vergul bilan)"
          name="sizes"
          defaultValue={row?.sizes.join(", ")}
        />
        <Field
          label="Ranglar (vergul bilan)"
          name="colors"
          value={colorsText}
          onChange={(e) => setColorsText(e.target.value)}
        />
        <div className="sm:col-span-2">
          <Area label="Tavsif (RU)" name="description_ru" defaultValue={row?.description_ru} />
        </div>
        <Area label="Tavsif (UZ)" name="description_uz" defaultValue={row?.description_uz ?? ""} />
        <Area label="Tavsif (EN)" name="description_en" defaultValue={row?.description_en ?? ""} />
        <div className="space-y-2 sm:col-span-2">
          <span className="text-xs font-semibold text-muted-foreground">Rasmlar</span>
          <div className="flex flex-wrap gap-2">
            {images.map((u, i) => (
              <div key={u} className="relative">
                <img src={u} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <button
                  type="button"
                  onClick={() => setImages(images.filter((_, j) => j !== i))}
                  className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5 text-destructive-foreground"
                  aria-label="Olib tashlash"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            <label className="grid h-20 w-20 cursor-pointer place-items-center rounded-lg border border-dashed text-muted-foreground hover:bg-muted">
              {uploading ? "…" : <Upload className="h-5 w-5" />}
              <input
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => onFiles(e.target.files)}
              />
            </label>
          </div>
        </div>
        <div className="space-y-3 rounded-xl border p-4 sm:col-span-2">
          <div>
            <h3 className="font-semibold">Obraz (Outfit Builder)</h3>
            <p className="text-xs text-muted-foreground">
              Shaffof PNG kesmalar. Har bir rang uchun alohida rasm kerak — aks holda mijoz o'sha
              rangni tanlasa, "образ" tasdiqlanmaydi.
            </p>
          </div>
          <div className="space-y-2">
            {outfitColorSlots.map((color) => (
              <div
                key={color || "__generic"}
                className="flex flex-wrap items-center gap-3 rounded-lg bg-muted/40 p-2"
              >
                <span className="w-24 shrink-0 text-xs font-semibold text-muted-foreground">
                  {color || "Rangsiz"}
                </span>
                {outfitImages[color] && (
                  <div className="relative rounded-lg border bg-background p-1">
                    <img src={outfitImages[color]} alt="" className="h-16 w-16 object-contain" />
                    <button
                      type="button"
                      onClick={() =>
                        setOutfitImages((x) => {
                          const n = { ...x };
                          delete n[color];
                          return n;
                        })
                      }
                      className="absolute -right-1 -top-1 rounded-full bg-destructive p-0.5 text-destructive-foreground"
                      aria-label="Olib tashlash"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  {outfitUploading === color
                    ? "Yuklanmoqda…"
                    : outfitImages[color]
                      ? "Almashtirish"
                      : "PNG yuklash"}
                  <input
                    type="file"
                    accept="image/png,.png"
                    hidden
                    onChange={(e) => void onOutfitFile(color, e.target.files?.[0])}
                  />
                </label>
              </div>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="outfit_enabled"
              defaultChecked={row?.outfit_enabled ?? false}
            />
            Available in Outfit Builder
          </label>
          <div className="space-y-2 rounded-lg border bg-background p-3">
            <p className="text-sm font-medium">Tayyor obrazlar uchun uslub</p>
            <div className="flex flex-wrap gap-3">
              {LOOK_STYLE_OPTIONS.map((o) => (
                <label key={o.value} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={lookStyles.includes(o.value)}
                    onChange={(e) =>
                      setLookStyles((x) =>
                        e.target.checked ? [...x, o.value] : x.filter((v) => v !== o.value),
                      )
                    }
                  />
                  {o.label}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {lookStyles.length
                ? "Birinchi belgilangani asosiy uslub."
                : `Belgilanmasa, nomidan aniqlanadi: ${guessStylesFromName(nameForGuess)
                    .map((v) => LOOK_STYLE_OPTIONS.find((o) => o.value === v)?.label)
                    .join(", ")}.`}
            </p>
            <p className="text-sm font-medium">Mavsum</p>
            <div className="flex flex-wrap gap-3">
              {LOOK_SEASON_OPTIONS.map((o) => (
                <label key={o.value} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={lookSeasons.includes(o.value)}
                    onChange={(e) =>
                      setLookSeasons((x) =>
                        e.target.checked ? [...x, o.value] : x.filter((v) => v !== o.value),
                      )
                    }
                  />
                  {o.label}
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {lookSeasons.length
                ? "Tayyor obrazlarda faqat shu mavsumlarda chiqadi."
                : `Belgilanmasa, nomidan aniqlanadi: ${guessSeasonsFromName(nameForGuess)
                    .map((v) => LOOK_SEASON_OPTIONS.find((o) => o.value === v)?.label)
                    .join(", ")}.`}
            </p>
            <Select
              label="Kim uchun"
              value={lookGender}
              onChange={(e) => setLookGender(e.target.value)}
            >
              {LOOK_GENDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Select
                label="Obraz kategoriyasi"
                value={outfitCategory}
                onChange={(e) => setOutfitCategory(e.target.value)}
              >
                {OUTFIT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
              {suggestedCategory && outfitCategory === suggestedCategory && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Nomiga qarab taklif qilindi, tekshirib saqlang
                </p>
              )}
            </div>
            <Select
              label="Joylashuvi"
              value={outfitPosition}
              onChange={(e) => setOutfitPosition(e.target.value)}
            >
              {OUTFIT_POSITIONS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
            <Field
              label="O'lcham (0.5–2)"
              type="number"
              min={0.5}
              max={2}
              step={0.1}
              value={outfitScale}
              onChange={(e) => setOutfitScale(Number(e.target.value))}
            />
            <Field
              label="Qatlam tartibi (layer)"
              type="number"
              step={1}
              value={outfitLayer}
              onChange={(e) => setOutfitLayer(Number(e.target.value))}
            />
          </div>
        </div>
        <div className="space-y-2 rounded-xl border p-4 sm:col-span-2">
          <div>
            <h3 className="font-semibold">Belgilar</h3>
            <p className="text-xs text-muted-foreground">
              Kartochkada eng ko'pi {CARD_BADGE_LIMIT} ta belgi chiqadi, shu tartibda. Sale eski
              narx bo'lsa, Yangi esa yangi tovarda o'zi qo'yiladi.
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {BADGES.map((b) => (
              <label
                key={b.id}
                className="flex items-start gap-2 rounded-lg bg-muted/40 p-2 text-sm"
              >
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={badges.includes(b.id)}
                  onChange={(e) =>
                    setBadges((x) =>
                      e.target.checked ? [...x, b.id] : x.filter((v) => v !== b.id),
                    )
                  }
                />
                <span>
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${b.className}`}
                  >
                    {b.adminLabel}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{b.adminHint}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" defaultChecked={row?.is_active ?? true} />
          Saytda ko'rsatish
        </label>
        {!seller && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_featured" defaultChecked={row?.is_featured} />
            Tavsiya etilgan
          </label>
        )}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Btn type="button" variant="outline" onClick={onClose}>
            Bekor
          </Btn>
          <Btn type="submit" disabled={busy || uploading || !!outfitUploading}>
            {busy ? "Saqlanmoqda…" : "Saqlash"}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}

/** Keeps the other specs and writes look_style / look_gender / look_season, removing them when left on auto. */
function lookSpecs(
  current: ProductRow["specs"],
  styles: LookStyle[],
  gender: string,
  seasons: LookSeason[],
): { [key: string]: Json | undefined } {
  const next = { ...specObject(current) };
  const ordered = [...new Set(styles)];
  if (ordered.length) next[LOOK_STYLE_KEY] = ordered.join(",");
  else delete next[LOOK_STYLE_KEY];
  if (gender) next[LOOK_GENDER_KEY] = gender;
  else delete next[LOOK_GENDER_KEY];
  const seasonList = LOOK_SEASON_OPTIONS.map((o) => o.value).filter((v) => seasons.includes(v));
  if (seasonList.length) next[LOOK_SEASON_KEY] = seasonList.join(",");
  else delete next[LOOK_SEASON_KEY];
  return next;
}
