import { describe, expect, it } from "vitest";
import { outfitImage, outfitLayoutStyle, outfitTotal, toggleOutfitProduct } from "@/lib/outfit";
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
});
