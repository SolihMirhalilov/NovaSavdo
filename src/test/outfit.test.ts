import { describe, expect, it } from "vitest";
import { cleanCutout } from "@/lib/trimImage";
import { addToOutfit, colorSwatch, setOutfitColor, groupOutfitProducts, nextTier, outfitFlatLayout, outfitImage, outfitLayoutStyle, type OutfitBox, outfitSection, outfitTotal, tierFor, toggleOutfitProduct } from "@/lib/outfit";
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

describe("Outfit flat-lay preview", () => {
  const item = (id: string, category: string): Product => ({
    ...product(id, 1000),
    outfit: { enabled: true, category, defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} },
  });
  const overlaps = (a: OutfitBox, b: OutfitBox) =>
    a.left < b.left + b.width - 3 && b.left < a.left + a.width - 3 && a.top < b.top + b.height - 0.01 && b.top < a.top + a.height - 0.01;

  it("puts a single coat in the middle", () => {
    const [coat] = outfitFlatLayout([item("coat", "coats")]);
    expect(coat!.left + coat!.width / 2).toBeCloseTo(50);
  });

  it("moves the coat left when a sweater is added, sweater in the middle", () => {
    const [coat, sweater] = outfitFlatLayout([item("coat", "coats"), item("sweater", "sweaters")]);
    expect(coat!.left).toBeLessThan(sweater!.left);
    expect(sweater!.left + sweater!.width / 2).toBeCloseTo(50);
  });

  it("stacks cap, top, trousers and shoes down the middle with nothing overlapping, shoes fully on screen", () => {
    const products = [
      item("coat", "coats"), item("sweater", "sweaters"), item("pants", "pants"), item("shoes", "shoes"),
      item("cap", "caps-hats"), item("bag", "bags"), item("gloves", "accessory"),
    ];
    const boxes = outfitFlatLayout(products);
    expect(boxes.every(Boolean)).toBe(true);
    for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
      expect(overlaps(boxes[a]!, boxes[b]!), `${products[a]!.id} vs ${products[b]!.id}`).toBe(false);
    }
    const [, sweater, pants, shoes, cap] = boxes;
    expect(cap!.top).toBeLessThan(sweater!.top);
    expect(sweater!.top).toBeLessThan(pants!.top);
    expect(pants!.top).toBeLessThan(shoes!.top);
    expect(shoes!.top + shoes!.height).toBeLessThanOrEqual(100);
  });
});

describe("Outfit flat-lay spacing", () => {
  const item = (id: string, category: string): Product => ({
    ...product(id, 1000),
    outfit: { enabled: true, category, defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} },
  });

  it("keeps the same small gap between top, trousers and shoes, and gives shoes a real size", () => {
    const products = [item("sweater", "sweaters"), item("pants", "pants"), item("shoes", "shoes")];
    const [top, pants, shoes] = outfitFlatLayout(products, [0.95, 0.42, 1.8]);
    expect(pants!.top - (top!.top + top!.height)).toBeCloseTo(2);
    expect(shoes!.top - (pants!.top + pants!.height)).toBeCloseTo(2);
    expect(shoes!.width).toBeGreaterThan(25);
    expect(shoes!.top + shoes!.height).toBeLessThanOrEqual(97.01);
  });

  it("puts the coat right next to the middle top, not far away", () => {
    const [coat, sweater] = outfitFlatLayout([item("coat", "coats"), item("sweater", "sweaters")], [0.6, 0.95]);
    const gap = sweater!.left - (coat!.left + coat!.width);
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThan(8);
  });
});

describe("Outfit limits and colours", () => {
  const item = (id: string, category: string, colors: string[] = []): Product => {
    const base = product(id, 1000);
    return {
      ...base,
      variants: { ...base.variants, colors, sizes: ["M"] },
      outfit: { enabled: true, category, defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} },
    };
  };
  const coat = item("coat", "coats", ["Qora", "Kulrang"]);
  const jacket = item("jacket", "jackets");
  const sweater = item("sweater", "sweaters");
  const shirt = item("shirt", "shirts");
  const pants1 = item("pants1", "pants");
  const pants2 = item("pants2", "pants");
  const cap = item("cap", "caps-hats");
  const bag = item("bag", "bags");
  const all = [coat, jacket, sweater, shirt, pants1, pants2, cap, bag];
  const build = (...items: Product[]) => items.reduce((sel, p) => addToOutfit(sel, p, all).selections, [] as ReturnType<typeof addToOutfit>["selections"]);

  it("allows only one pair of trousers: the second replaces the first", () => {
    const first = build(pants1);
    const result = addToOutfit(first, pants2, all);
    expect(result.selections.map((s) => s.productId)).toEqual(["pants2"]);
    expect(result.replaced.map((p) => p.id)).toEqual(["pants1"]);
  });

  it("allows two upper items and keeps one outerwear and one shirt/sweater", () => {
    expect(build(coat, sweater).map((s) => s.productId)).toEqual(["coat", "sweater"]);
    expect(build(coat, sweater, jacket).map((s) => s.productId)).toEqual(["sweater", "jacket"]);
    expect(build(coat, sweater, shirt).map((s) => s.productId)).toEqual(["coat", "shirt"]);
  });

  it("keeps one of each other slot, but a cap and a bag both fit", () => {
    expect(build(coat, pants1, cap, bag).map((s) => s.productId)).toEqual(["coat", "pants1", "cap", "bag"]);
  });

  it("uses the picked colour, defaults to the first, and changes colour in place", () => {
    expect(build(coat)[0]!.color).toBe("Qora");
    const picked = addToOutfit([], coat, all, "Kulrang").selections;
    expect(picked[0]!.color).toBe("Kulrang");
    expect(setOutfitColor(picked, "coat", "Qora")[0]!.color).toBe("Qora");
  });

  it("turns colour names into swatches", () => {
    expect(colorSwatch("Qora")).toBe("#111111");
    expect(colorSwatch("To'q ko'k")).toBe("#1e2a5a");
    expect(colorSwatch("Sutrang oq (Ivory White)")).toBe("#e9dfc8");
    expect(colorSwatch("Qora / Oq")).toContain("linear-gradient");
    expect(colorSwatch("Something odd")).toBeNull();
  });
});

describe("Outfit colour names from the catalogue", () => {
  it("finds a colour in messy names and drops 'other colours too' notes", async () => {
    const { colorSwatch, outfitColorOptions } = await import("@/lib/outfit");
    for (const name of ["Kulrang (boshqa ranglari ham mavjud: qora", "qizil)", "Xaki (To'q yashil)", "bejeviy", "to‘q jigarrang (kofe)", "Och yashil"]) {
      expect(colorSwatch(name)).not.toBeNull();
    }
    expect(outfitColorOptions(["Qora", "Boshqa ranglarham bor"])).toEqual(["Qora"]);
  });
});

describe("Outfit sets (комплект)", () => {
  const item = (id: string, category: string, name = id): Product => {
    const base = product(id, 1000);
    return { ...base, name, variants: { ...base.variants, colors: [], sizes: ["M"] }, outfit: { enabled: true, category, defaultPosition: "auto", defaultScale: 1, layerPriority: 0, images: {} } };
  };
  const set = item("set", "tops", "Erkaklar sport kostyumi");
  const set2 = item("set2", "tops", "Erkaklar komplekti — Xudi + Jogger shim");
  const coat = item("coat", "outerwear", "Erkaklar klassik paltosi");
  const jacket = item("jacket", "outerwear", "Erkaklar qishki kurtkasi");
  const sweater = item("sweater", "tops", "Sviter");
  const pants = item("pants", "bottoms", "Erkaklar klassik shimi");
  const shoes = item("shoes", "shoes", "Krossovka");
  const hatSet = item("hatset", "hats", "Qishki to‘qima komplekt (Shapka + Sharf)");
  const all = [set, set2, coat, jacket, sweater, pants, shoes, hatSet];
  const build = (...items: Product[]) => items.reduce((sel, p) => addToOutfit(sel, p, all).selections, [] as ReturnType<typeof addToOutfit>["selections"]);

  it("recognises clothing sets by name, not accessory sets", async () => {
    const { isOutfitSet, outfitSection } = await import("@/lib/outfit");
    expect(isOutfitSet(set)).toBe(true);
    expect(isOutfitSet(set2)).toBe(true);
    expect(isOutfitSet(hatSet)).toBe(false);
    expect(isOutfitSet(sweater)).toBe(false);
    expect(outfitSection(set)).toBe("sets");
  });

  it("won't add trousers to a set", () => {
    const result = addToOutfit(build(set), pants, all);
    expect(result.blocked).toBeTruthy();
    expect(result.selections.map((s) => s.productId)).toEqual(["set"]);
  });

  it("a set replaces trousers and the sweater, keeps one coat; shoes still fit", () => {
    expect(build(coat, sweater, pants, shoes, set).map((s) => s.productId)).toEqual(["coat", "shoes", "set"]);
  });

  it("allows only one top next to a set", () => {
    expect(build(set, coat, jacket).map((s) => s.productId)).toEqual(["set", "jacket"]);
    expect(build(set, set2).map((s) => s.productId)).toEqual(["set2"]);
  });

  it("draws the set in the middle, bigger than a single top, with the coat on its left", () => {
    const [setBox, coatBox, shoesBox] = outfitFlatLayout([set, coat, shoes], [0.55, 0.6, 1.8]);
    const [single] = outfitFlatLayout([sweater], [0.55]);
    expect(setBox!.height).toBeGreaterThan(single!.height);
    expect(coatBox!.left + coatBox!.width).toBeLessThan(setBox!.left);
    expect(shoesBox!.top).toBeGreaterThan(setBox!.top + setBox!.height);
  });

  it("makes a wide set (top and trousers side by side) the biggest piece, wider than the other items", () => {
    const backpack = item("bag", "bags", "Ryukzak");
    const [setBox, coatBox, shoesBox, bagBox] = outfitFlatLayout([set, coat, shoes, backpack], [1.3, 0.8, 1.8, 0.9], 1);
    const [single] = outfitFlatLayout([sweater], [1.3], 1);
    expect(setBox!.width).toBeGreaterThan(single!.width);
    expect(setBox!.width * setBox!.height).toBeGreaterThan(coatBox!.width * coatBox!.height);
    expect(setBox!.width * setBox!.height).toBeGreaterThan(bagBox!.width * bagBox!.height);
    expect(shoesBox!.top).toBeGreaterThan(setBox!.top + setBox!.height);
  });

  it("shows a set of bags larger than a single bag", () => {
    const bag = item("bag", "bags", "Ryukzak");
    const bagSet = item("bagset", "bags", "Ryukzak (3-in-1 to'plam)");
    const [, single] = outfitFlatLayout([sweater, bag], [0.9, 0.7], 1);
    const [, many] = outfitFlatLayout([sweater, bagSet], [0.9, 0.7], 1);
    expect(many!.height).toBeGreaterThan(single!.height);
  });
});

describe("cleaning a cut-out", () => {
  const picture = (w: number, h: number, solid: (x: number, y: number) => boolean) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = 40;
        data[i + 3] = solid(x, y) ? 255 : 0;
      }
    return data;
  };
  const alphaAt = (data: Uint8ClampedArray, w: number, x: number, y: number) => data[(y * w + x) * 4 + 3]!;

  it("drops small loose specks and keeps the main piece and other real pieces", () => {
    const w = 100, h = 100;
    // main piece 40x60, a second real piece 20x20 (like a wallet in a bag set), a 2x2 speck
    const data = picture(w, h, (x, y) => (x >= 10 && x < 50 && y >= 10 && y < 70) || (x >= 70 && x < 90 && y >= 10 && y < 30) || (x >= 80 && x < 82 && y >= 80 && y < 82));
    cleanCutout(data, w, h);
    expect(alphaAt(data, w, 30, 40)).toBe(255);
    expect(alphaAt(data, w, 80, 20)).toBe(255);
    expect(alphaAt(data, w, 80, 80)).toBe(0);
  });

  it("shaves the outline and softens it, but leaves the inside alone", () => {
    const w = 40, h = 40;
    const data = picture(w, h, (x, y) => x >= 10 && x < 30 && y >= 10 && y < 30);
    cleanCutout(data, w, h);
    expect(alphaAt(data, w, 10, 20)).toBe(0);
    expect(alphaAt(data, w, 11, 20)).toBeGreaterThan(0);
    expect(alphaAt(data, w, 11, 20)).toBeLessThan(255);
    expect(alphaAt(data, w, 20, 20)).toBe(255);
  });
});
