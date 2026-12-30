import { describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({
  rpc: vi.fn(() => ({
    then: (_ok: unknown, fail: (e: unknown) => unknown) => fail(new Error("offline")),
  })),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc, from: vi.fn() } }));
import { isShopSlug, logShopVisit, shopUrl } from "@/lib/shopPage";

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};

describe("shop link", () => {
  it("accepts the slugs the database allows", () => {
    expect(isShopSlug("xway")).toBe(true);
    expect(isShopSlug("emeralds-2")).toBe(true);
    expect(isShopSlug("X")).toBe(false);
    expect(isShopSlug("../admin")).toBe(false);
  });
  it("builds the link a shop posts", () => {
    expect(shopUrl("xway", "https://example.test")).toBe("https://example.test/shop/xway");
  });
  it("counts a shop's visit once per tab session and source", () => {
    const s = memory();
    expect(logShopVisit("XWAY", "page", s)).toBe(true);
    expect(logShopVisit("xway", "page", s)).toBe(false);
    expect(logShopVisit("xway", "ref", s)).toBe(true);
    expect(logShopVisit("emeralds", "page", s)).toBe(true);
    expect(rpc).toHaveBeenCalledTimes(3);
  });
  it("ignores bad slugs and works without storage", () => {
    expect(logShopVisit("<script>", "ref", memory())).toBe(false);
    expect(logShopVisit("xway", "page", null)).toBe(false);
  });
});
