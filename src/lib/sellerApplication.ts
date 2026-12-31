import { supabase } from "@/integrations/supabase/client";
import { normalizePhone } from "./checkout";
import type { Locale } from "./types";

/** Terms for new shops, as decided on 28 December 2026. The /sell page and the admin show these numbers. */
export const SELLER_TERMS = {
  freeShops: 30,
  freeMonths: 3,
  storiesPerMonth: 4,
  postsPerMonth: 1,
  commissionPercent: 15,
  delivery: 25_000,
  freeDeliveryFrom: 700_000,
  dropOffHours: 24,
} as const;

/** What the shop sells. Keys are stored; labels are shown. */
export const SELLER_CATEGORIES = ["women", "men", "kids", "shoes", "accessories", "other"] as const;
export type SellerCategory = (typeof SELLER_CATEGORIES)[number];
export const SELLER_CATEGORY_LABEL: Record<SellerCategory, Record<Locale, string>> = {
  women: { ru: "Женская одежда", uz: "Ayollar kiyimi", en: "Women's clothing" },
  men: { ru: "Мужская одежда", uz: "Erkaklar kiyimi", en: "Men's clothing" },
  kids: { ru: "Детская одежда", uz: "Bolalar kiyimi", en: "Kids' clothing" },
  shoes: { ru: "Обувь", uz: "Poyabzal", en: "Shoes" },
  accessories: {
    ru: "Аксессуары и сумки",
    uz: "Aksessuarlar va sumkalar",
    en: "Accessories and bags",
  },
  other: { ru: "Другое", uz: "Boshqa", en: "Other" },
};

export const ITEMS_RANGES = ["lt20", "20-100", "gt100"] as const;
export type ItemsRange = (typeof ITEMS_RANGES)[number];
export const ITEMS_RANGE_LABEL: Record<ItemsRange, Record<Locale, string>> = {
  lt20: { ru: "До 20", uz: "20 tagacha", en: "Up to 20" },
  "20-100": { ru: "20–100", uz: "20–100", en: "20–100" },
  gt100: { ru: "Больше 100", uz: "100 dan ko'p", en: "More than 100" },
};

export const APPLICATION_STATUSES = ["new", "contacted", "accepted", "rejected"] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  new: "Новая",
  contacted: "Позвонили",
  accepted: "Подключаем",
  rejected: "Отказ",
};

/** "https://www.instagram.com/Shop.Name/?igsh=…", "@shop.name" or "shop.name" -> "shop.name". */
export function instagramHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?(instagram\.com\/)?@?/i, "")
    .replace(/[/?].*$/, "")
    .toLowerCase();
}

/** "https://t.me/shop_tg", "@shop_tg" or "shop_tg" -> "shop_tg". */
export function telegramHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^(https?:\/\/)?(t\.me\/)?@?/i, "")
    .replace(/[/?].*$/, "");
}

export type ApplicationInput = {
  shopName: string;
  contactName: string;
  phone: string;
  instagram: string;
  telegram: string;
  categories: string[];
  itemsRange: string;
  comment: string;
};

export type ApplicationField =
  "shopName" | "contactName" | "phone" | "instagram" | "telegram" | "comment";
export type ApplicationErrors = Partial<Record<ApplicationField, ApplicationField>>;

/** Checks the form the same way the database does. Returns the fields that need fixing (empty when all is fine). */
export function validateApplication(v: ApplicationInput): ApplicationErrors {
  const e: ApplicationErrors = {};
  const shop = v.shopName.trim();
  const name = v.contactName.trim();
  if (shop.length < 2 || shop.length > 60) e.shopName = "shopName";
  if (name.length < 2 || name.length > 60) e.contactName = "contactName";
  if (!/^\+998\d{9}$/.test(normalizePhone(v.phone))) e.phone = "phone";
  if (!/^[a-z0-9._]{1,30}$/.test(instagramHandle(v.instagram))) e.instagram = "instagram";
  const tg = telegramHandle(v.telegram);
  if (tg && !/^[A-Za-z0-9_]{3,32}$/.test(tg)) e.telegram = "telegram";
  if (v.comment.trim().length > 500) e.comment = "comment";
  return e;
}

export type SubmitResult =
  { ok: true } | { ok: false; reason: "too_many" | "busy" | "invalid" | "network" | "already_seller" };

/** Sends the application. The database checks it again and limits repeats. */
export async function submitApplication(
  v: ApplicationInput,
  locale: Locale,
): Promise<SubmitResult> {
  const categories = v.categories.filter((c): c is SellerCategory =>
    (SELLER_CATEGORIES as readonly string[]).includes(c),
  );
  const itemsRange = (ITEMS_RANGES as readonly string[]).includes(v.itemsRange)
    ? v.itemsRange
    : null;
  try {
    const r = await supabase.rpc("submit_seller_application", {
      _shop_name: v.shopName.trim(),
      _contact_name: v.contactName.trim(),
      _phone: normalizePhone(v.phone),
      _instagram: instagramHandle(v.instagram),
      _telegram: telegramHandle(v.telegram),
      _categories: categories,
      _items_range: itemsRange ?? "",
      _comment: v.comment.trim(),
      _locale: locale,
    });
    if (!r.error) return { ok: true };
    const m = r.error.message;
    if (m.includes("already_seller")) return { ok: false, reason: "already_seller" };
    if (m.includes("too_many")) return { ok: false, reason: "too_many" };
    if (m.includes("busy")) return { ok: false, reason: "busy" };
    if (m.includes("invalid_")) return { ok: false, reason: "invalid" };
    return { ok: false, reason: "network" };
  } catch {
    return { ok: false, reason: "network" };
  }
}
