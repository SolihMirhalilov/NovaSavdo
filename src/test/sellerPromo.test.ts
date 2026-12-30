import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

import {
  cartHasShop,
  isMissingFunction,
  isPromoCodeShape,
  normalizePromoCode,
  promoErrorKind,
  promoSaving,
  promoUnitPrice,
} from "@/lib/sellerPromo";

const line = (sellerId: string | undefined, price: number, quantity = 1, unitPrice?: number) => ({
  product: { id: `p-${price}`, price, sellerId },
  quantity,
  unitPrice,
  originalUnitPrice: price,
});

describe("shop promo codes", () => {
  it("normalizes what the buyer types", () => {
    expect(normalizePromoCode(" insta 20 ")).toBe("INSTA20");
    expect(isPromoCodeShape("INSTA20")).toBe(true);
    expect(isPromoCodeShape("AB")).toBe(false);
    expect(isPromoCodeShape("СКИДКА")).toBe(false);
  });

  it("rounds like the server", () => {
    expect(promoUnitPrice(99_999, 15)).toBe(Math.round((99_999 * 85) / 100));
  });

  it("saves only on the shop's lines and never on top of a bigger discount", () => {
    const lines = [line("a", 100_000, 2), line("b", 200_000), line("a", 50_000, 1, 40_000)];
    // 2 × 20 000 on the first line; the third already costs 40 000, less than 45 000 with the code
    expect(promoSaving(lines, { sellerId: "a", percent: 10 })).toBe(20_000);
    expect(promoSaving(lines, { sellerId: "a", percent: 30 })).toBe(2 * 30_000 + 5_000);
    expect(promoSaving(lines, { sellerId: "c", percent: 30 })).toBe(0);
    expect(cartHasShop(lines, "b")).toBe(true);
    expect(cartHasShop(lines, "c")).toBe(false);
  });

  it("tells a missing database function from other errors", () => {
    expect(isMissingFunction({ code: "PGRST202", message: "x" })).toBe(true);
    expect(
      isMissingFunction({ message: "Could not find the function public.place_order_v2" }),
    ).toBe(true);
    expect(isMissingFunction({ message: "out_of_stock:Куртка" })).toBe(false);
    expect(promoErrorKind("promo_not_for_cart")).toBe("not_for_cart");
    expect(promoErrorKind("promo_invalid")).toBe("invalid");
    expect(promoErrorKind("out_of_stock:x")).toBeNull();
  });
});
