import { describe, expect, it } from "vitest";
import { outfitImage, outfitTotal, toggleOutfitProduct } from "@/lib/outfit";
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
});
