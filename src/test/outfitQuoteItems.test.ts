import { describe, expect, it } from "vitest";
import { outfitQuoteItems } from "@/lib/outfit";

const product = (sizes: string[], colors: string[]) => ({ variants: { sizes, colors } });

describe("outfitQuoteItems", () => {
  it("stands in the product's first size while the shopper hasn't picked one", () => {
    const items = outfitQuoteItems([{ selection: { productId: "a", color: "Qora" }, product: product(["S", "M"], ["Qora"]) }]);
    expect(items).toEqual([{ productId: "a", color: "Qora", size: "S", quantity: 1 }]);
  });

  it("keeps the shopper's own size when the product has it", () => {
    const items = outfitQuoteItems([{ selection: { productId: "a", color: "Qora", size: "M" }, product: product(["S", "M"], ["Qora"]) }]);
    expect(items[0]?.size).toBe("M");
  });

  it("keeps a size from the general list for a product without its own sizes", () => {
    const items = outfitQuoteItems([{ selection: { productId: "a", size: "XL" }, product: product([], []) }]);
    expect(items[0]).toEqual({ productId: "a", color: undefined, size: "XL", quantity: 1 });
  });

  it("stands in the first color when none is set", () => {
    const items = outfitQuoteItems([{ selection: { productId: "a" }, product: product([], ["Oq", "Qora"]) }]);
    expect(items[0]?.color).toBe("Oq");
  });
});

describe("guessOutfitCategory", () => {
  it("guesses the look category from a product name, as the builder does", async () => {
    const { guessOutfitCategory } = await import("@/lib/outfit");
    expect(guessOutfitCategory("Утепленные зимние брюки-джоггеры на меху шерпа")).toBe("bottoms");
    expect(guessOutfitCategory("Утепленная зимняя куртка унисекс")).toBe("outerwear");
    expect(guessOutfitCategory("Мужские дышащие кроссовки для спорта")).toBe("shoes");
  });
});
