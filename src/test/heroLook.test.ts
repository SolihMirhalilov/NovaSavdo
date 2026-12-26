import { describe, expect, it } from "vitest";
import { heroLook } from "@/components/shop/HeroLookBuilder";
import { liveCategories, liveOutfitProducts } from "./fixtures/liveOutfitCatalog";

describe("hero look builder", () => {
  it("picks one look from the live catalogue for the hero", () => {
    const look = heroLook(liveOutfitProducts, liveCategories, new Date("2026-12-24T12:00:00Z"));
    expect(look).not.toBeNull();
    expect(look!.items.length).toBeGreaterThanOrEqual(2);
  });

  it("gives nothing when the catalogue has no outfit products, so the old photos stay", () => {
    expect(heroLook([], liveCategories)).toBeNull();
  });

  it("is the same look on every render, so the server and the browser agree", () => {
    const d = new Date("2026-12-24T12:00:00Z");
    expect(heroLook(liveOutfitProducts, liveCategories, d)?.key).toBe(heroLook(liveOutfitProducts, liveCategories, d)?.key);
  });
});
