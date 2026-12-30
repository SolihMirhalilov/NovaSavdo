import { supabase } from "@/integrations/supabase/client";
import type { Product } from "./types";

/** One item of a ready look: a product and, when the admin chose one, its colour. */
export interface WeeklyLookItem {
  productId: string;
  color?: string;
}

/** «Образ недели»: a ready look the admin picked for the home page (db/weekly-looks.sql). */
export interface WeeklyLook {
  id: string;
  title: { ru: string; uz?: string; en?: string };
  items: WeeklyLookItem[];
  sortOrder: number;
  isActive: boolean;
}

export const WEEKLY_LOOK_MAX_ITEMS = 8;
/** A look with fewer pieces on sale than this is not a look any more, so it is hidden. */
export const WEEKLY_LOOK_MIN_ITEMS = 2;

/** Product ids: uuids in the database, shorter hex ids in older seed data. Anything else is dropped. */
const PRODUCT_ID = /^[0-9a-f][0-9a-f-]{7,35}$/i;

/** Reads the items column, dropping anything that is not {productId, color?}; repeats count once. */
export function parseLookItems(raw: unknown): WeeklyLookItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: WeeklyLookItem[] = [];
  for (const it of raw) {
    if (!it || typeof it !== "object") continue;
    const productId = (it as { productId?: unknown }).productId;
    const color = (it as { color?: unknown }).color;
    if (typeof productId !== "string" || !PRODUCT_ID.test(productId) || seen.has(productId))
      continue;
    seen.add(productId);
    out.push({
      productId,
      color: typeof color === "string" && color.trim() ? color.trim().slice(0, 30) : undefined,
    });
    if (out.length >= WEEKLY_LOOK_MAX_ITEMS) break;
  }
  return out;
}

export interface WeeklyLookRow {
  id: string;
  title_ru: string;
  title_uz: string | null;
  title_en: string | null;
  items: unknown;
  sort_order: number;
  is_active: boolean;
}

export function mapWeeklyLook(r: WeeklyLookRow): WeeklyLook {
  return {
    id: r.id,
    title: { ru: r.title_ru, uz: r.title_uz ?? undefined, en: r.title_en ?? undefined },
    items: parseLookItems(r.items),
    sortOrder: r.sort_order,
    isActive: r.is_active,
  };
}

export function lookTitle(look: WeeklyLook, locale: "ru" | "uz" | "en"): string {
  return (locale === "ru" ? look.title.ru : look.title[locale]) || look.title.ru;
}

/** The look's pieces that can be bought now, in the admin's order. */
export function availableLookItems(
  look: WeeklyLook,
  products: Product[],
): { product: Product; color?: string }[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  return look.items.flatMap((it) => {
    const product = byId.get(it.productId);
    if (!product || !product.isActive || product.stock <= 0) return [];
    const color = it.color && product.variants.colors.includes(it.color) ? it.color : undefined;
    return [{ product, color }];
  });
}

/** Looks for the shop: active, with enough pieces on sale, in the admin's order. */
export function shownWeeklyLooks(looks: WeeklyLook[], products: Product[]) {
  return looks
    .filter((l) => l.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((look) => ({ look, items: availableLookItems(look, products) }))
    .filter((l) => l.items.length >= WEEKLY_LOOK_MIN_ITEMS);
}

/** The builder's `items` search value: "id~colour,id". Colours lose the separators they can't carry. */
export function lookItemsParam(items: { product: Product; color?: string }[]): string {
  return items
    .map(({ product, color }) =>
      color ? `${product.id}~${color.replace(/[~,]/g, " ")}` : product.id,
    )
    .join(",");
}

/** Reads the builder's `items` search value back; anything malformed is skipped. */
export function parseLookItemsParam(value: string | undefined): WeeklyLookItem[] {
  if (!value) return [];
  return parseLookItems(
    value.split(",").map((part) => {
      const [productId, ...rest] = part.split("~");
      return { productId: productId?.trim(), color: rest.join("~") || undefined };
    }),
  );
}

/** Active looks from the database; [] when the table is not there yet (db/weekly-looks.sql not run). */
export async function fetchWeeklyLooks(): Promise<WeeklyLook[]> {
  const { data, error } = await supabase
    .from("weekly_looks")
    .select("id, title_ru, title_uz, title_en, items, sort_order, is_active")
    .eq("is_active", true)
    .order("sort_order")
    .limit(30);
  if (error) return [];
  return (data ?? []).map((r) => mapWeeklyLook(r as WeeklyLookRow));
}
