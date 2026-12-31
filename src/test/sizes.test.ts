import { describe, expect, it } from "vitest";
import { changeSize } from "@/lib/cart";
import { addToOutfit } from "@/lib/outfit";
import {
  KIDS_HEIGHTS,
  LETTER_SIZES,
  SHOE_SIZES,
  linesWithoutSize,
  pickSize,
  quoteColor,
  quoteSize,
  rememberable,
  resolveSize,
  sameSize,
  sizeKind,
  sizeOptions,
} from "@/lib/sizes";
import type { CartItem, Category, Product } from "@/lib/types";

const categories: Category[] = [
  { id: "men", slug: "men", name: "Men", parentId: null, icon: "", sortOrder: 1, isActive: true },
  {
    id: "men-shoes",
    slug: "men-shoes",
    name: "Men shoes",
    parentId: "men",
    icon: "",
    sortOrder: 2,
    isActive: true,
  },
  {
    id: "women",
    slug: "women",
    name: "Women",
    parentId: null,
    icon: "",
    sortOrder: 3,
    isActive: true,
  },
  {
    id: "kids",
    slug: "kids",
    name: "Kids",
    parentId: null,
    icon: "",
    sortOrder: 4,
    isActive: true,
  },
  {
    id: "home",
    slug: "home",
    name: "Home",
    parentId: null,
    icon: "",
    sortOrder: 5,
    isActive: true,
  },
];

const product = (
  name: string,
  categoryId: string,
  outfitCategory?: string,
  sizes: string[] = [],
): Product => ({
  id: name,
  slug: name,
  name,
  description: "",
  sku: name,
  barcode: "",
  brand: "Nuqta",
  categoryId,
  price: 100000,
  images: ["a.jpg"],
  stock: 5,
  specs: {},
  variants: { sizes, colors: ["Qora"] },
  popularity: 0,
  createdAt: "2026-12-01",
  isFeatured: false,
  isActive: true,
  ...(outfitCategory
    ? {
        outfit: {
          enabled: true,
          category: outfitCategory,
          defaultPosition: "auto",
          defaultScale: 1,
          layerPriority: 0,
          images: {},
        },
      }
    : {}),
});

describe("which products need a size", () => {
  it("asks for a size on clothes, sets and shoes, not on bags, caps or home goods", () => {
    expect(sizeKind(product("Erkaklar bomber kurtkasi", "men", "outerwear"), categories)).toBe(
      "top",
    );
    expect(sizeKind(product("Sportivniy to'plami", "men", "tops"), categories)).toBe("top");
    expect(sizeKind(product("Klassik shim", "men", "bottoms"), categories)).toBe("bottom");
    expect(sizeKind(product("Erkaklar krossovkasi", "men-shoes", "shoes"), categories)).toBe(
      "shoes",
    );
    expect(sizeKind(product("Ryukzak (3-in-1 to'plam)", "men", "bags"), categories)).toBeNull();
    expect(sizeKind(product("Kepka", "men", "hats"), categories)).toBeNull();
  });

  it("trusts a guess from the name only in clothing sections", () => {
    expect(sizeKind(product("Erkaklar futbolka", "men"), categories)).toBe("top");
    expect(sizeKind(product("Shim ilgich to'plami", "home"), categories)).toBeNull();
  });
});

describe("size lists", () => {
  it("uses the product's own sizes first", () => {
    const o = sizeOptions(product("Jinsi shim", "men", "bottoms", ["30", "32", "34"]), categories)!;
    expect(o).toMatchObject({ kind: "bottom", sizes: ["30", "32", "34"], fromShop: true });
  });

  it("falls back to standard lists by who the product is for", () => {
    expect(sizeOptions(product("Erkaklar kurtkasi", "men", "outerwear"), categories)).toMatchObject(
      { sizes: LETTER_SIZES, fromShop: false },
    );
    expect(
      sizeOptions(product("Erkaklar krossovkasi", "men-shoes", "shoes"), categories)?.sizes,
    ).toEqual(SHOE_SIZES.men);
    expect(sizeOptions(product("Ayollar tuflisi", "women", "shoes"), categories)?.sizes).toEqual(
      SHOE_SIZES.women,
    );
    expect(sizeOptions(product("Bolalar kurtkasi", "kids", "outerwear"), categories)).toMatchObject(
      { sizes: KIDS_HEIGHTS, byHeight: true },
    );
  });

  it("gives a non-clothing product with its own sizes a list, but not my sizes", () => {
    const belt = sizeOptions(
      product("Charm kamar", "home", undefined, ["S", "M", "L"]),
      categories,
    )!;
    expect(belt.generic).toBe(true);
    expect(pickSize(belt, { top: "M" })).toBeUndefined();
    expect(sizeOptions(product("Termos", "home"), categories)).toBeNull();
  });
});

describe("my sizes", () => {
  const jacket = sizeOptions(product("Erkaklar kurtkasi", "men", "outerwear"), categories);
  const shoes = sizeOptions(product("Erkaklar krossovkasi", "men-shoes", "shoes"), categories);

  it("fills in my size when the product has it", () => {
    expect(pickSize(jacket, { top: "L" })).toBe("L");
    expect(pickSize(shoes, { shoes: "42" })).toBe("42");
    expect(pickSize(shoes, { shoes: "36" })).toBeUndefined(); // no 36 in men's shoes
    expect(pickSize(jacket, {})).toBeUndefined();
  });

  it("keeps a size picked by hand and drops one that isn't on the list", () => {
    expect(resolveSize(jacket, "S", { top: "L" })).toBe("S");
    expect(resolveSize(jacket, "52", { top: "L" })).toBe("L");
  });

  it("picks the only size there is", () => {
    expect(
      pickSize(sizeOptions(product("Kurtka", "men", "outerwear", ["One size"]), categories), {}),
    ).toBe("One size");
  });

  it("remembers adult sizes only", () => {
    expect(rememberable(jacket, "L")).toBe(true);
    expect(
      rememberable(
        sizeOptions(product("Bolalar kurtkasi", "kids", "outerwear"), categories),
        "110",
      ),
    ).toBe(false);
  });
});

describe("cart and look", () => {
  it("changes a cart line's size and joins it with a line of the same size", () => {
    const cart: CartItem[] = [
      { productId: "a", quantity: 1, color: "Qora" },
      { productId: "a", quantity: 2, color: "Qora", size: "L" },
    ];
    expect(changeSize(cart, cart[0]!, "M", 10)).toEqual([
      { productId: "a", quantity: 1, color: "Qora", size: "M" },
      cart[1],
    ]);
    expect(changeSize(cart, cart[0]!, "L", 10)).toEqual([
      { productId: "a", quantity: 3, color: "Qora", size: "L" },
    ]);
  });

  it("lists cart lines that still need a size", () => {
    const jacket = product("Erkaklar kurtkasi", "men", "outerwear");
    const bag = product("Ryukzak", "men", "bags");
    const lines = [{ product: jacket }, { product: jacket, size: "M" }, { product: bag }];
    expect(linesWithoutSize(lines, categories)).toEqual([lines[0]]);
  });

  it("doesn't pick the first of several sizes when a product goes into the look", () => {
    const jeans = product("Jinsi shim", "men", "bottoms", ["30", "32"]);
    expect(addToOutfit([], jeans, [jeans]).selections[0]?.size).toBeUndefined();
  });
  it("treats 2XL and XXL as the same size", () => {
    expect(sameSize("2XL", "XXL")).toBe(true);
    expect(sameSize("xxxl", "3XL")).toBe(true);
    expect(sameSize("XL", "XXL")).toBe(false);
    const set = product("Sport kostyum", "men", "outerwear", ["S", "M", "L", "XL", "XXL"]);
    expect(pickSize(sizeOptions(set, categories), { top: "2XL" })).toBe("XXL");
  });
});

describe("the size sent for the look's discount check", () => {
  it("sends the product's own spelling of the picked size", () => {
    expect(quoteSize(product("Futbolka", "men", "tops", ["S", "XXL"]), "2XL")).toBe("XXL");
  });
  it("sends one of the product's sizes before the shopper picks one", () => {
    expect(quoteSize(product("Futbolka", "men", "tops", ["M", "L"]), undefined)).toBe("M");
    expect(quoteSize(product("Futbolka", "men", "tops", ["M", "L"]), "XS")).toBe("M");
  });
  it("leaves the size alone when the product has no size list of its own", () => {
    expect(quoteSize(product("Sumka", "men", "bags"), undefined)).toBeUndefined();
    expect(quoteSize(product("Futbolka", "men", "tops"), "L")).toBe("L");
  });
});

describe("the colour sent for the look's discount check", () => {
  it("keeps a colour the product has and replaces one it doesn't", () => {
    const shirt = product("Futbolka", "men", "tops");
    expect(quoteColor(shirt, "Qora")).toBe("Qora");
    expect(quoteColor(shirt, "Oq")).toBe("Qora");
    expect(quoteColor(shirt, undefined)).toBe("Qora");
  });
});
