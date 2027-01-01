import type { ItemStageRow } from "./orderStages";
import { supabase } from "@/integrations/supabase/client";
import { isMissingFunction } from "@/lib/sellerPromo";
import { storePhone } from "./contacts";
import type { OutfitCountTier } from "./outfit";
import { normalizeTiers, type QuantityTier } from "./quantityDiscount";
import type { Category, HomeWidget, Product, ProductOutfitSettings, StoreSettings, Locale } from "./types";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const PRODUCT_SELECT = "*, brands(name), product_images(url, sort_order), product_outfit_images(color, image_url), inventory(quantity)";
const picker = (locale: Locale) => (r: Record<string, unknown>, base: string) =>
  (r[`${base}_${locale}`] as string | null) || (r[`${base}_ru`] as string | null) || (r[`${base}_uz`] as string | null) || "";

function mapProduct(p: Row, pick: ReturnType<typeof picker>): Product {
  const imgs = [...(p.product_images ?? [])].sort((a: Row, b: Row) => a.sort_order - b.sort_order).map((i: Row) => i.url as string);
  const inv = Array.isArray(p.inventory) ? p.inventory[0] : p.inventory;
  return {
    id: p.id, slug: p.slug, name: pick(p, "name"), allNames: [p.name_ru, p.name_uz, p.name_en].filter(Boolean).join(" | "), description: pick(p, "description"), sku: p.sku, barcode: p.barcode ?? "",
    brand: p.brands?.name ?? "", categoryId: p.category_id, price: Number(p.price), oldPrice: p.old_price ? Number(p.old_price) : undefined,
    images: imgs.length ? imgs : ["/placeholder.svg"], stock: inv?.quantity ?? 0, specs: (p.specs ?? {}) as Record<string, string>,
    variants: { sizes: p.sizes, colors: p.colors }, popularity: p.popularity, createdAt: p.created_at, isFeatured: p.is_featured, isActive: p.is_active, sellerId: p.seller_id ?? undefined,
    outfit: {
      enabled: p.outfit_enabled, category: p.outfit_category ?? "", defaultPosition: p.outfit_default_position as ProductOutfitSettings["defaultPosition"],
      defaultScale: Number(p.outfit_default_scale), layerPriority: p.outfit_layer_priority,
      images: Object.fromEntries((p.product_outfit_images ?? []).map((image: Row) => [image.color, image.image_url])),
    },
  };
}

/** One shop's items for its preview page: the owner and the admin can read them before the shop is published. */
export async function fetchSellerProducts(sellerId: string, locale: Locale): Promise<Product[]> {
  const { data, error } = await supabase.from("products").select(PRODUCT_SELECT).eq("is_active", true).eq("seller_id", sellerId);
  if (error) throw new Error(error.message);
  const pick = picker(locale);
  return (data ?? []).map((p) => mapProduct(p as Row, pick));
}

/** Loads the public catalog from the database and maps rows to the app's types. */
export async function fetchCatalog(locale: Locale) {
  const pick = picker(locale);
  const [cats, prods, widgets, settings, shops] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("products").select(PRODUCT_SELECT).eq("is_active", true),
    supabase.from("home_widgets").select("*").eq("is_published", true).order("sort_order"),
    supabase.from("store_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("sellers").select("id").eq("status", "active"),
  ]);
  const err = cats.error || prods.error || widgets.error || settings.error;
  if (err) throw new Error(err.message);
  // A shop's owner and the admin can read items of a shop that isn't published; the catalog leaves them out.
  const visible = shops.error ? null : new Set((shops.data ?? []).map((s) => s.id));

  const categories: Category[] = (cats.data ?? []).map((c) => ({
    id: c.id, slug: c.slug, name: pick(c, "name"), parentId: c.parent_id, icon: c.icon, image: c.image ?? undefined,
    sortOrder: c.sort_order, isActive: c.is_active,
  }));
  const products: Product[] = (prods.data ?? [])
    .filter((p) => !visible || !p.seller_id || visible.has(p.seller_id))
    .map((p) => mapProduct(p as Row, pick));
  const now = Date.now();
  const homeWidgets: HomeWidget[] = (widgets.data ?? [])
    .filter((w) => !w.starts_at || new Date(w.starts_at).getTime() <= now)
    .map((w) => ({
      id: w.id, type: w.type as HomeWidget["type"], title: pick(w, "title"), subtitle: pick(w, "subtitle") || undefined,
      image: w.image ?? undefined, link: w.link ?? undefined, endsAt: w.ends_at ?? undefined, productIds: w.product_ids,
      limit: w.item_limit, isEnabled: w.is_enabled, sortOrder: w.sort_order,
    }));
  const s = settings.data;
  const storeSettings: StoreSettings | null = s ? { storeName: s.store_name, phone: storePhone(s.phone), address: s.address, workingHours: s.working_hours, defaultLocale: s.default_locale as Locale } : null;
  return { categories, products, widgets: homeWidgets, settings: storeSettings };
}

export interface OutfitQuoteItem { productId: string; color?: string; size?: string; quantity: number }
export interface OutfitQuoteResultItem { productId: string; color?: string; size?: string; quantity: number; originalPrice: number; unitPrice: number }
export interface OutfitQuote {
  items: OutfitQuoteResultItem[];
  originalTotal: number;
  total: number;
  savings: number;
  ruleId: string | null;
  discountPercentage: number;
}

/** Server-side priced quote for a "look" (outfit) selection, including any category-combination discount. */
export async function quoteOutfit(items: OutfitQuoteItem[]): Promise<OutfitQuote> {
  const { data, error } = await supabase.rpc("quote_outfit", {
    _items: items.map((i) => ({ productId: i.productId, color: i.color ?? "", size: i.size ?? "", quantity: i.quantity })),
  });
  if (error) throw new Error(error.message);
  const d = data as { items: { productId: string; color: string; size: string; quantity: string; originalPrice: string; unitPrice: string }[]; originalTotal: number; total: number; savings: number; ruleId: string | null; discountPercentage: number };
  return {
    items: d.items.map((i) => ({
      productId: i.productId, color: i.color || undefined, size: i.size || undefined,
      quantity: Number(i.quantity), originalPrice: Number(i.originalPrice), unitPrice: Number(i.unitPrice),
    })),
    originalTotal: Number(d.originalTotal), total: Number(d.total), savings: Number(d.savings),
    ruleId: d.ruleId, discountPercentage: Number(d.discountPercentage),
  };
}

/**
 * Active "count only" look discounts (no category or product conditions), e.g. 2 items −5%, 3 items −8%.
 * Read-only hint for the shopper; the real price always comes from quote_outfit on the server.
 */
export async function fetchOutfitCountTiers(): Promise<OutfitCountTier[]> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("outfit_discount_rules")
    .select("minimum_quantity, discount_percentage, required_categories, additional_categories, required_product_ids, discount_scope")
    .eq("is_active", true)
    .lte("starts_at", today)
    .gte("ends_at", today);
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((r) => r.discount_scope === "entire" && !r.required_categories.length && !r.additional_categories.length && !r.required_product_ids.length)
    .map((r) => ({ minimumQuantity: r.minimum_quantity, percent: r.discount_percentage }))
    .sort((a, b) => a.minimumQuantity - b.minimumQuantity);
}

/**
 * Biggest active look ("Образ") discount in percent, for the home banner's "up to N%" line.
 * Only a hint: the real price always comes from quote_outfit on the server. 0 when no rule is active.
 */
export async function fetchOutfitMaxDiscount(): Promise<number> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("outfit_discount_rules")
    .select("discount_percentage")
    .eq("is_active", true)
    .lte("starts_at", today)
    .gte("ends_at", today);
  if (error) throw new Error(error.message);
  return maxOutfitPercent((data ?? []).map((r) => r.discount_percentage));
}

/** Largest whole percent between 1 and 99 from a list of rule percentages; 0 when none. */
export function maxOutfitPercent(values: (number | null | undefined)[]): number {
  let best = 0;
  for (const v of values) {
    const n = Math.floor(Number(v));
    if (Number.isFinite(n) && n > 0 && n < 100 && n > best) best = n;
  }
  return best;
}

/**
 * Active "more items, bigger discount" tiers for the whole order. A hint for the cart only;
 * place_order counts the items and applies the tier on the server. [] when the table is not there yet.
 */
export async function fetchQuantityTiers(): Promise<QuantityTier[]> {
  const today = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("quantity_discount_tiers")
    .select("minimum_quantity, discount_percentage")
    .eq("is_active", true)
    .lte("starts_at", today)
    .gte("ends_at", today);
  if (error) return [];
  return normalizeTiers((data ?? []).map((r) => ({ minimumQuantity: r.minimum_quantity, percent: r.discount_percentage })));
}

type PlacedOrder = { id: string; number: number; total: number; quantityDiscountPercent?: number; itemCount?: number; promoApplied?: boolean };

export async function placeOrder(input: { customerName: string; phone: string; address?: string; comment?: string; promo?: string; items: { productId: string; quantity: number; size?: string; color?: string; outfitGroupId?: string }[] }) {
  const args = { _name: input.customerName, _phone: input.phone, _address: input.address ?? "", _comment: input.comment ?? "", _items: input.items };
  // place_order_v2 adds shop look discounts and promo codes (db/seller-promo.sql). Until that file is run,
  // orders without a code go through place_order as before; a code can't be used yet.
  const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
  const v2 = await rpc("place_order_v2", { ...args, _promo: input.promo || null });
  if (!v2.error) return v2.data as PlacedOrder;
  if (!isMissingFunction(v2.error)) throw new Error(v2.error.message);
  if (input.promo) throw new Error("promo_unavailable");
  const { data, error } = await supabase.rpc("place_order", args);
  if (error) throw new Error(error.message);
  return data as PlacedOrder;
}

/** Buyer cancels their own order; the server checks the phone and that it is not yet being prepared. */
export async function cancelMyOrder(orderId: string, phone: string) {
  const { error } = await supabase.rpc("cancel_my_order", { _order: orderId, _phone: phone });
  if (error) throw new Error(error.message);
}

/** Where each item of this device's orders is. [] when db/order-stages.sql has not run yet. */
export async function fetchMyOrderItemStages(ids: string[], phone: string): Promise<ItemStageRow[]> {
  const { data, error } = await (supabase.rpc.bind(supabase) as unknown as (fn: string, args: Record<string, unknown>) => Promise<{ data: ItemStageRow[] | null; error: { message: string } | null }>)("my_order_item_stages", { _ids: ids, _phone: phone });
  if (error) return [];
  return data ?? [];
}

/** Current status of orders saved on this device. */
export async function fetchMyOrderStatuses(ids: string[], phone: string) {
  const { data, error } = await supabase.rpc("my_order_statuses", { _ids: ids, _phone: phone });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function logSearch(q: string) {
  void supabase.rpc("log_search", { _q: q });
}
