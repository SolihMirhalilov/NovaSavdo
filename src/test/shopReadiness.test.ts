import { describe, expect, it } from "vitest";
import { readinessItems, readinessScore, type Readiness } from "@/lib/shopReadiness";

const base: Readiness = {
  seller_id: "s",
  products: 0,
  active_products: 0,
  with_photo: 0,
  in_stock: 0,
  has_logo: false,
  has_description: false,
  has_phone: true,
  telegram_linked: false,
};

describe("shop readiness", () => {
  it("counts only required items", () => {
    expect(readinessScore(base)).toEqual({ done: 1, total: 4, ready: false });
  });
  it("needs an item that has a photo and is in stock", () => {
    const r = { ...base, has_logo: true, has_description: true, with_photo: 2, in_stock: 0 };
    expect(readinessScore(r).ready).toBe(false);
    expect(readinessScore({ ...r, in_stock: 1 }).ready).toBe(true);
  });
  it("keeps Telegram optional", () => {
    const tg = readinessItems(base).find((i) => i.label.includes("Telegram"));
    expect(tg?.optional).toBe(true);
  });
});

describe("store settings in the visitor's language", () => {
  it("translates a known address typed in Uzbek", async () => {
    const { trSetting } = await import("@/lib/tr");
    expect(["Toshkent, O'zbekiston", "Ташкент, Узбекистан", "Tashkent, Uzbekistan"]).toContain(
      trSetting("Toshkent, O'zbekiston"),
    );
    expect(trSetting("Chilonzor 5")).toBe("Chilonzor 5");
  });
});
