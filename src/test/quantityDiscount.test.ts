import { describe, expect, it } from "vitest";
import type { CartLine } from "@/lib/cart";
import { cartTotals } from "@/lib/cart";
import {
  applyQuantityDiscount,
  nextQuantityTier,
  normalizeTiers,
  quantityPercentFor,
  quantityUnitPrice,
} from "@/lib/quantityDiscount";
import type { Product } from "@/lib/types";

const tiers = [
  { minimumQuantity: 5, percent: 8 },
  { minimumQuantity: 3, percent: 5 },
  { minimumQuantity: 8, percent: 12 },
];
const product = (id: string, price: number, oldPrice?: number) =>
  ({ id, price, oldPrice }) as unknown as Product;
const line = (p: Product, quantity: number, extra: Partial<CartLine> = {}): CartLine => ({
  productId: p.id,
  quantity,
  product: p,
  lineTotal: (extra.unitPrice ?? p.price) * quantity,
  ...extra,
});

describe("quantity tiers", () => {
  it("picks the biggest tier the order reaches", () => {
    expect(quantityPercentFor(tiers, 2)).toBe(0);
    expect(quantityPercentFor(tiers, 3)).toBe(5);
    expect(quantityPercentFor(tiers, 7)).toBe(8);
    expect(quantityPercentFor(tiers, 20)).toBe(12);
  });
  it("names the next tier and how many items are missing", () => {
    expect(nextQuantityTier(tiers, 1)).toEqual({ minimumQuantity: 3, percent: 5, missing: 2 });
    expect(nextQuantityTier(tiers, 6)).toEqual({ minimumQuantity: 8, percent: 12, missing: 2 });
    expect(nextQuantityTier(tiers, 8)).toBeUndefined();
  });
  it("drops tiers the database would refuse and sorts the rest", () => {
    expect(
      normalizeTiers([
        { minimumQuantity: 1, percent: 5 },
        { minimumQuantity: 4, percent: 95 },
        ...tiers,
      ]).map((t) => t.minimumQuantity),
    ).toEqual([3, 5, 8]);
  });
  it("rounds like place_order", () => {
    expect(quantityUnitPrice(150005, 8)).toBe(138005);
    expect(quantityUnitPrice(20000, 12)).toBe(17600);
  });
});

describe("applyQuantityDiscount", () => {
  const sock = product("sock", 20000);
  const tee = product("tee", 150005, 200000);
  const coat = product("coat", 1000000);

  it("gives nothing below the first tier", () => {
    const r = applyQuantityDiscount([line(sock, 2)], tiers);
    expect(r.summary).toMatchObject({
      count: 2,
      percent: 0,
      savings: 0,
      next: { missing: 1, percent: 5 },
    });
    expect(r.lines[0]!.lineTotal).toBe(40000);
  });

  it("counts every item and discounts the whole cart", () => {
    const r = applyQuantityDiscount([line(sock, 4), line(tee, 1)], tiers);
    expect(r.summary.percent).toBe(8);
    expect(r.lines.map((l) => l.lineTotal)).toEqual([4 * 18400, 138005]);
    expect(r.summary.savings).toBe(4 * 1600 + 12000);
    const totals = cartTotals(r.lines);
    // the old struck price of the tee still counts in the subtotal, so "Скидка" shows the rest
    expect(totals.subtotal).toBe(4 * 20000 + 200000);
    expect(totals.total).toBe(4 * 18400 + 138005);
  });

  it("keeps a bigger look discount and never adds the two up", () => {
    const look = line(coat, 1, {
      unitPrice: 900000,
      originalUnitPrice: 1000000,
      outfitGroupId: "g",
      outfitDiscountPercent: 10,
    });
    const r = applyQuantityDiscount([look, line(sock, 4)], tiers);
    expect(r.summary.percent).toBe(8);
    expect(r.lines[0]).toMatchObject({ unitPrice: 900000, outfitDiscountPercent: 10 });
    expect(r.lines[0]!.quantityDiscountPercent).toBeUndefined();
    expect(r.lines[1]).toMatchObject({ unitPrice: 18400, quantityDiscountPercent: 8 });
  });

  it("replaces a smaller look discount", () => {
    const look = line(coat, 1, {
      unitPrice: 900000,
      originalUnitPrice: 1000000,
      outfitGroupId: "g",
      outfitDiscountPercent: 10,
    });
    const r = applyQuantityDiscount([look, line(sock, 8)], tiers);
    expect(r.lines[0]).toMatchObject({
      unitPrice: 880000,
      lineTotal: 880000,
      quantityDiscountPercent: 12,
      outfitDiscountPercent: undefined,
      outfitGroupId: "g",
    });
    expect(r.summary.savings).toBe(20000 + 8 * 2400);
  });

  it("does nothing when no tiers are set", () => {
    const lines = [line(sock, 10)];
    expect(applyQuantityDiscount(lines, []).lines).toEqual(lines);
  });
});
