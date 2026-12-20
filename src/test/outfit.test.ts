import { describe, expect, it } from "vitest";
import { groupOutfitProducts, nextTier, outfitImage, outfitLayoutStyle, outfitSection, outfitTotal, tierFor, toggleOutfitProduct } from "@/lib/outfit";
import type { Product } from "@/lib/types";

const product = (id: string, price: number): Product => ({
  id,
  slug: id,
  name: `Product ${id}`,
  description: "",
  sku: id,
  barcode: "",
  brand: "Nova",
  categoryId: "category",
  price,
  images: ["regular.jpg"],
  stock: 5,
  specs: {},
  variants: { sizes: ["M"], colors: ["Black"] },
  popularity: 0,
  createdAt: "2026-01-01",
  isFeatured: false,
  isActive: true,
});

describe("minimal Outfit Builder", () => {
  it("totals the real product prices", () => {
    const products = [product("a", 120000), product("b", 80000)];
    expect(outfitTotal([{ productId: "a" }, { productId: "b" }], products)).toBe(200000);
  });

  it("uses the outfit PNG when available and the regular image otherwise", () => {
    const item = product("a", 120000);
    item.outfit = {
      enabled: true,
      category: "tops",
      defaultPosition: "auto",
      defaultScale: 1,
      layerPriority: 0,
      images: { "": "generic.png", Black: "black.png" },
    };
    expect(outfitImage(item, "Black")).toBe("black.png");
    expect(outfitImage(item, "White")).toBe("generic.png");
    expect(outfitImage(product("b", 80000), "Black")).toBe("regular.jpg");
  });

  it("adds and removes a product without duplicating it", () => {
    const item = product("a", 120000);
    const added = toggleOutfitProduct([], item);
    expect(added).toEqual([{ productId: "a", color: "Black", size: "M" }]);
    expect(toggleOutfitProduct(added, item)).toEqual([]);
  });

  it("positions items by their outfit category, not just selection order", () => {
    const top = product("top", 100000);
    top.outfit = { enabled: true, category: "tops", defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} };
    const shoes = product("shoes", 50000);
    shoes.outfit = { enabled: true, category: "shoes", defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} };
    // Selected in reverse visual order; the layout should still put shoes below the top.
    const shoesLayout = outfitLayoutStyle(shoes, 0);
    const topLayout = outfitLayoutStyle(top, 1);
    expect(parseFloat(shoesLayout.top)).toBeGreaterThan(parseFloat(topLayout.top));
  });

  it("lets an explicit defaultPosition override the category default", () => {
    const bag = product("bag", 70000);
    bag.outfit = { enabled: true, category: "bags", defaultPosition: "left", defaultScale: 1, layerPriority: 0, images: {} };
    expect(outfitLayoutStyle(bag, 0).left).toBe("4%");
  });

  it("guesses a layout category from the product name when outfit_category wasn't set in admin (legacy catalog items)", () => {
    const jacket = product("jacket", 299000);
    jacket.name = "Qishki issiq kurtka (uniseks)";
    const pants = product("pants", 89000);
    pants.name = "Qalin issiq jogger shim";
    const jacketLayout = outfitLayoutStyle(jacket, 0);
    const pantsLayout = outfitLayoutStyle(pants, 1);
    expect(parseFloat(pantsLayout.top)).toBeGreaterThan(parseFloat(jacketLayout.top));
  });

  it("gives an explicit layerPriority precedence over selection order", () => {
    const back = product("back", 40000);
    back.outfit = { enabled: true, category: "outerwear", defaultPosition: "auto", defaultScale: 1, layerPriority: 1, images: {} };
    const front = product("front", 40000);
    front.outfit = { enabled: true, category: "tops", defaultPosition: "auto", defaultScale: 1, layerPriority: 5, images: {} };
    // "back" was selected after "front" (higher order index) but has the lower layerPriority.
    expect(outfitLayoutStyle(back, 1).zIndex).toBeLessThan(outfitLayoutStyle(front, 0).zIndex);
  });

  it("draws trousers under the jacket even when the trousers were picked last", () => {
    const jacket = product("jacket", 299000);
    jacket.name = "Qishki issiq kurtka";
    const pants = product("pants", 89000);
    pants.name = "Qalin issiq jogger shim";
    const shoes = product("shoes", 199000);
    shoes.name = "Кроссовки белые";
    expect(outfitLayoutStyle(pants, 2).zIndex).toBeLessThan(outfitLayoutStyle(jacket, 0).zIndex);
    expect(outfitLayoutStyle(pants, 2).zIndex).toBeLessThan(outfitLayoutStyle(shoes, 1).zIndex);
    expect(parseFloat(outfitLayoutStyle(shoes, 1).height)).toBeLessThan(16);
  });
});

describe("Outfit page sections and count discounts", () => {
  const named = (id: string, name: string, category = ""): Product => ({
    ...product(id, 1000),
    name,
    outfit: { enabled: true, category, defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} },
  });

  it("puts each item in the right section, using the name when no category is set", () => {
    expect(outfitSection(named("a", "Зимнее пальто"))).toBe("outerwear");
    expect(outfitSection(named("b", "Qalin jogger shim"))).toBe("bottoms");
    expect(outfitSection(named("c", "Кроссовки белые"))).toBe("shoes");
    expect(outfitSection(named("d", "Kepka"))).toBe("extras");
    expect(outfitSection(named("e", "Something", "jackets"))).toBe("outerwear");
    expect(outfitSection(named("f", "Something"))).toBe("extras");
  });

  it("orders sections coat, trousers, shoes, tops, extras and drops empty ones", () => {
    const groups = groupOutfitProducts([named("1", "Kepka"), named("2", "Кроссовки"), named("3", "Куртка"), named("4", "Брюки")]);
    expect(groups.map((g) => g.key)).toEqual(["outerwear", "bottoms", "shoes", "extras"]);
  });

  it("picks the best tier and the next one to reach", () => {
    const tiers = [{ minimumQuantity: 2, percent: 5 }, { minimumQuantity: 3, percent: 8 }, { minimumQuantity: 5, percent: 13 }];
    expect(tierFor(tiers, 1)).toBeUndefined();
    expect(tierFor(tiers, 4)?.percent).toBe(8);
    expect(nextTier(tiers, 1, 0)).toEqual({ minimumQuantity: 2, percent: 5 });
    expect(nextTier(tiers, 3, 8)).toEqual({ minimumQuantity: 5, percent: 13 });
    expect(nextTier(tiers, 5, 13)).toBeUndefined();
  });
});
