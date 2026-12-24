import { discountPercent } from "./format";
import type { Product } from "./types";

/**
 * Product badges shown on cards and on the product page.
 * Saved in products.specs.badge as a comma-separated list, e.g. "premium,hit".
 * To add a badge, add one entry to BADGES (the order is the display priority) and its label to tr.ts.
 */
export const BADGE_KEY = "badge";

export type BadgeId = "sale" | "new" | "hit" | "premium";

export interface BadgeDef {
  id: BadgeId;
  /** Russian label; tr() translates it. */
  label: string;
  /** Label in the admin panel (Uzbek, like the rest of the admin). */
  adminLabel: string;
  adminHint: string;
  /** Tailwind classes for the pill. Fixed colours so it reads the same on photos in light and dark mode. */
  className: string;
}

/** In display priority: when a product has more badges than fit, the first ones win. */
export const BADGES: BadgeDef[] = [
  {
    id: "sale",
    label: "Sale",
    adminLabel: "Sale (chegirma)",
    adminHint: "Chegirmadagi yoki arzon kiyim. Eski narx bo'lsa, o'zi chiqadi",
    className: "bg-sale text-sale-foreground",
  },
  {
    id: "new",
    label: "Новинка",
    adminLabel: "Yangi",
    adminHint: "Yangi qo'shilgan tovarlarda 14 kun o'zi chiqadi",
    className: "bg-[#2340A8] text-white",
  },
  {
    id: "hit",
    label: "Хит",
    adminLabel: "Xit",
    adminHint: "Eng ko'p sotiladigan tovarlar",
    className: "bg-[#E3B04B] text-[#13194A]",
  },
  {
    id: "premium",
    label: "Premium",
    adminLabel: "Premium",
    adminHint: "Qimmat va premium kiyimlar. Chegirma bo'lsa ko'rsatilmaydi",
    className: "border border-[#E3B04B]/70 bg-[#13194A] text-[#E3B04B]",
  },
];

/** How long a newly added product gets the New badge by itself. */
export const NEW_DAYS = 14;
/**
 * Products added before this moment (the first catalogue import, Dec 19–24, 2026) don't get New by
 * themselves, otherwise the whole catalogue would be "new". They can still get it in the admin.
 */
export const AUTO_NEW_SINCE = "2026-12-25T00:00:00+05:00";
/** Cards show at most this many badges; the product page shows them all. */
export const CARD_BADGE_LIMIT = 2;

const KNOWN = new Set<string>(BADGES.map((b) => b.id));
const DAY = 24 * 60 * 60 * 1000;

/** Badges chosen in the admin, in the order of BADGES; unknown words are ignored. */
export function parseBadges(raw: unknown): BadgeId[] {
  const set = new Set(
    String(raw ?? "")
      .toLowerCase()
      .split(/[\s,;]+/)
      .filter((w) => KNOWN.has(w)),
  );
  return BADGES.map((b) => b.id).filter((id) => set.has(id));
}

/** Writes the badge list into a copy of specs, removing the key when the list is empty. */
export function withBadges<T>(
  specs: Record<string, T | undefined>,
  badges: BadgeId[],
): Record<string, T | string | undefined> {
  const next: Record<string, T | string | undefined> = { ...specs };
  const list = parseBadges(badges.join(","));
  if (list.length) next[BADGE_KEY] = list.join(",");
  else delete next[BADGE_KEY];
  return next;
}

/** Hidden from the product page's "Характеристики". */
export const isBadgeSpecKey = (key: string) => key === BADGE_KEY;

/** True when the product was added after AUTO_NEW_SINCE and less than NEW_DAYS ago. */
export function isAutoNew(createdAt: string | undefined, now = Date.now()): boolean {
  const t = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(t) || t < Date.parse(AUTO_NEW_SINCE)) return false;
  return now - t >= -DAY && now - t < NEW_DAYS * DAY;
}

export interface ShownBadge {
  def: BadgeDef;
  /** Discount percent for the Sale badge when the product has an old price. */
  percent?: number;
}

type BadgeProduct = Pick<Product, "price" | "oldPrice" | "specs"> & { createdAt?: string };

/**
 * Badges for a product, in priority order: the ones chosen in the admin, plus Sale when there is an
 * old price and New for recently added products. Premium is dropped when Sale is on, since the two
 * contradict each other. Pass `limit` to cut the list (cards use CARD_BADGE_LIMIT).
 */
export function productBadges(
  p: BadgeProduct,
  opts: { limit?: number; now?: number } = {},
): ShownBadge[] {
  const on = new Set<BadgeId>(parseBadges(p.specs?.[BADGE_KEY]));
  const d = discountPercent(p.price, p.oldPrice);
  if (d > 0) on.add("sale");
  if (isAutoNew(p.createdAt, opts.now)) on.add("new");
  if (on.has("sale")) on.delete("premium");
  const list = BADGES.filter((b) => on.has(b.id)).map((def) =>
    def.id === "sale" && d > 0 ? { def, percent: d } : { def },
  );
  return opts.limit ? list.slice(0, opts.limit) : list;
}
