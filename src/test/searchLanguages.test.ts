import { describe, expect, it } from "vitest";
import { latinKey, searchProducts } from "@/lib/search";
import type { Product } from "@/lib/types";

const base = { description: "", sku: "X-1", barcode: "", brand: "", categoryId: "c", price: 1, images: [], stock: 1, specs: {}, variants: { sizes: [], colors: [] }, popularity: 0, createdAt: "", isFeatured: false, isActive: true } as unknown as Product;
const jacket = { ...base, id: "1", slug: "j", name: "Qishki kurtka", allNames: "Зимняя куртка | Qishki kurtka" } as Product;
const hoodie = { ...base, id: "2", slug: "h", name: "Худи оверсайз", allNames: "Худи оверсайз | Xudi oversayz" } as Product;

describe("search in any language", () => {
  it("finds an Uzbek-named item by its Russian name", () => {
    expect(searchProducts([jacket, hoodie], [], { q: "куртка" }).map((p) => p.id)).toEqual(["1"]);
  });
  it("finds a Russian-named item typed in Latin letters", () => {
    expect(searchProducts([jacket, hoodie], [], { q: "hudi" }).map((p) => p.id)).toEqual(["2"]);
    expect(searchProducts([jacket, hoodie], [], { q: "kurtka" }).map((p) => p.id)).toEqual(["1"]);
  });
  it("brings Cyrillic and Latin to one spelling", () => {
    expect(latinKey("Қишки куртка")).toBe(latinKey("Qishki kurtka"));
    expect(latinKey("Xudi")).toBe(latinKey("Худи"));
  });
  it("still finds nothing for nonsense", () => {
    expect(searchProducts([jacket, hoodie], [], { q: "zzqq" })).toEqual([]);
  });
});
