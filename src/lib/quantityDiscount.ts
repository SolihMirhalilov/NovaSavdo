import type { CartLine } from "./cart";

/** "From N items in one order, X% off the whole order." Edited at /admin/quantity-discounts. */
export interface QuantityTier {
  minimumQuantity: number;
  percent: number;
}

export interface QuantityPricedLine extends CartLine {
  /** Set when the quantity discount gave this line its price (it then replaces any look discount). */
  quantityDiscountPercent?: number;
}

export interface QuantityDiscountSummary {
  /** All items in the cart, looks included. */
  count: number;
  /** Percent the order gets now; 0 when no tier applies. */
  percent: number;
  /** Money the quantity discount saves on top of the other prices. */
  savings: number;
  /** The next tier the shopper can reach by adding items. */
  next?: QuantityTier & { missing: number };
  /** Active tiers, smallest first, for the hint line. */
  tiers: QuantityTier[];
}

/** Clean, sorted list: whole numbers, 2+ items, 1–90%. Same limits as the database. */
export function normalizeTiers(tiers: QuantityTier[]): QuantityTier[] {
  return tiers
    .map((t) => ({
      minimumQuantity: Math.floor(Number(t.minimumQuantity)),
      percent: Math.floor(Number(t.percent)),
    }))
    .filter((t) => t.minimumQuantity >= 2 && t.percent >= 1 && t.percent <= 90)
    .sort((a, b) => a.minimumQuantity - b.minimumQuantity || a.percent - b.percent);
}

/** Biggest percent among tiers the order reaches; 0 when none. Same rule as quantity_discount_for() in SQL. */
export function quantityPercentFor(tiers: QuantityTier[], count: number): number {
  return normalizeTiers(tiers).reduce(
    (best, t) => (t.minimumQuantity <= count && t.percent > best ? t.percent : best),
    0,
  );
}

/** Smallest tier above the current count that gives more than the current percent. */
export function nextQuantityTier(
  tiers: QuantityTier[],
  count: number,
): (QuantityTier & { missing: number }) | undefined {
  const current = quantityPercentFor(tiers, count);
  const next = normalizeTiers(tiers).find((t) => t.minimumQuantity > count && t.percent > current);
  return next ? { ...next, missing: next.minimumQuantity - count } : undefined;
}

/** Unit price after X% off, rounded to whole sum like round(price * (100 - X) / 100.0) in place_order. */
export function quantityUnitPrice(price: number, percent: number): number {
  return Math.round((price * (100 - percent)) / 100);
}

/**
 * Applies the quantity discount to cart lines. Every item in the cart counts, looks included.
 * Each line gets the cheaper of its own price (look discount) and the quantity price; they never add up.
 * This is only what the shopper sees: place_order on the server does the same and its total wins.
 */
export function applyQuantityDiscount(
  lines: CartLine[],
  tiers: QuantityTier[],
): { lines: QuantityPricedLine[]; summary: QuantityDiscountSummary } {
  const clean = normalizeTiers(tiers);
  const count = lines.reduce((s, l) => s + l.quantity, 0);
  const percent = quantityPercentFor(clean, count);
  let savings = 0;
  const priced = lines.map((l): QuantityPricedLine => {
    if (!percent) return l;
    const current = l.unitPrice ?? l.product.price;
    const unit = quantityUnitPrice(l.product.price, percent);
    if (unit >= current) return l;
    savings += (current - unit) * l.quantity;
    return {
      ...l,
      unitPrice: unit,
      lineTotal: unit * l.quantity,
      outfitDiscountPercent: undefined,
      outfitRuleId: undefined,
      quantityDiscountPercent: percent,
    };
  });
  return {
    lines: priced,
    summary: { count, percent, savings, next: nextQuantityTier(clean, count), tiers: clean },
  };
}
