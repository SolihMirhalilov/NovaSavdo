import { describe, expect, it } from "vitest";
import {
  colorFamilies,
  colorPairScore,
  colorTable,
  currentSeason,
  defaultWithOuterwear,
  displayColor,
  generateLooks,
  guessSeasonsFromName,
  guessStylesFromName,
  lookColorChoices,
  fitsStyle,
  itemPart,
  lookPart,
  lookStyleLabel,
  LOOK_OCCASIONS,
  parseSeasons,
  parseStyles,
  productSeasons,
  seasonWantsOuterwear,
  productGender,
  productStyles,
  removeLookItem,
  replaceLookItem,
  swapOptions,
  type LookRequest,
} from "@/lib/lookGenerator";
import { addToOutfit, isLayer, outfitFlatLayout, type OutfitSelection } from "@/lib/outfit";
import type { Category, Product } from "@/lib/types";
import { liveCategories, liveOutfitProducts } from "./fixtures/liveOutfitCatalog";

const categories: Category[] = [
  { id: "men", slug: "men", name: "Men", parentId: null, icon: "", sortOrder: 0, isActive: true },
  {
    id: "women",
    slug: "women",
    name: "Women",
    parentId: null,
    icon: "",
    sortOrder: 1,
    isActive: true,
  },
  {
    id: "kids",
    slug: "kids",
    name: "Kids",
    parentId: null,
    icon: "",
    sortOrder: 2,
    isActive: true,
  },
  {
    id: "men-shoes",
    slug: "men-shoes",
    name: "Shoes",
    parentId: "men",
    icon: "",
    sortOrder: 3,
    isActive: true,
  },
];

let seq = 0;
function product(
  name: string,
  outfitCategory: string,
  price: number,
  colors: string[] = [],
  extra: Partial<Product> = {},
): Product {
  const id = `p${++seq}`;
  return {
    id,
    slug: id,
    name,
    description: "",
    sku: id,
    barcode: "",
    brand: "",
    categoryId: "men",
    price,
    images: [`${id}.jpg`],
    stock: 5,
    specs: {},
    variants: { sizes: ["M", "L"], colors },
    popularity: 0,
    createdAt: "2026-12-01",
    isFeatured: false,
    isActive: true,
    outfit: {
      enabled: true,
      category: outfitCategory,
      defaultPosition: "auto",
      defaultScale: 1,
      layerPriority: 0,
      images: Object.fromEntries([...colors, ""].map((c) => [c, `${id}-${c}.png`])),
    },
    ...extra,
  };
}

function request(products: Product[], extra: Partial<LookRequest> = {}): LookRequest {
  return {
    products,
    categories,
    gender: "men",
    occasion: "everyday",
    budget: null,
    withOuterwear: false,
    ...extra,
  };
}

/** Puts a look into the builder the same way the shopper's taps do; nothing may be replaced. */
function fitsBuilder(items: { product: Product; color?: string }[], all: Product[]): boolean {
  let selections: OutfitSelection[] = [];
  for (const item of items) {
    const result = addToOutfit(selections, item.product, all, item.color);
    if (result.blocked || result.replaced.length) return false;
    selections = result.selections;
  }
  return selections.length === items.length;
}

describe("colour rules", () => {
  it("reads Uzbek, Russian and English colour names", () => {
    expect(colorFamilies("Qora")).toEqual(["black"]);
    expect(colorFamilies("Sutrang oq (Ivory White)")).toEqual(["white"]);
    expect(colorFamilies("To'q ko'k")).toEqual(["navy"]);
    expect(colorFamilies("Och jigarrang")).toEqual(["beige"]);
    expect(colorFamilies("Тёмно-синий")).toEqual(["navy"]);
    expect(colorFamilies("Oq-qora").sort()).toEqual(["black", "white"]);
    expect(colorFamilies("Boshqa ranglar ham bor")).toEqual([]);
  });

  it("pairs neutrals with anything and keeps two bright colours apart", () => {
    expect(colorPairScore("black", "red")).toBe(2);
    expect(colorPairScore("beige", "white")).toBe(2);
    expect(colorPairScore("red", "green")).toBe(0);
    expect(colorPairScore("navy", "purple")).toBe(0);
    expect(colorPairScore("red", "red")).toBe(2);
    expect(colorPairScore("black", "navy")).toBe(colorPairScore("navy", "black"));
  });

  it("builds a table that covers every colour family", () => {
    const table = colorTable();
    expect(table.length).toBe(14);
    for (const row of table) expect(row.good.length + row.ok.length + row.bad.length).toBe(13);
  });

  it("only offers colours that the order check accepts", () => {
    const p = product("Shim", "bottoms", 100000, [
      "Qora",
      "Och kulrang (shuningdek Xaki va To'q ko'k ranglari bor)",
      "Boshqa ranglari bor",
    ]);
    expect(lookColorChoices(p)).toEqual(["Qora"]);
    expect(lookColorChoices(product("Shim", "bottoms", 100000))).toEqual([undefined]);
  });

  it("cleans colour names for display", () => {
    expect(displayColor("qizil)")).toBe("qizil");
    expect(displayColor("Qora (Black)")).toBe("Qora (Black)");
  });
});

describe("style and gender", () => {
  it("guesses the style from the name", () => {
    expect(guessStylesFromName("Erkaklar klassik shimi")[0]).toBe("classic");
    expect(guessStylesFromName("Sport kostyumi — Football Training Set")).toEqual(["sport"]);
    expect(guessStylesFromName("Erkaklar krossovkasi")[0]).toBe("casual");
    expect(guessStylesFromName("Something unknown")).toEqual(["casual"]);
  });

  it("lets the admin's look_style win over the guess", () => {
    const p = product("Erkaklar krossovkasi", "shoes", 100000, [], {
      specs: { look_style: "sport, classic" },
    });
    expect(productStyles(p)).toEqual(["sport", "classic"]);
    expect(parseStyles("nonsense, casual")).toEqual(["casual"]);
    expect(
      productStyles(
        product("Erkaklar krossovkasi", "shoes", 1, [], { specs: { look_style: "wrong" } }),
      )[0],
    ).toBe("casual");
  });

  it("reads the style from every language of the name", () => {
    const p = product("Brand X", "bottoms", 1, [], { allNames: "Brand X | Классические брюки" });
    expect(productStyles(p)[0]).toBe("classic");
  });

  it("decides who a product is for", () => {
    expect(productGender(product("Uniseks xudi", "tops", 1), categories)).toBe("unisex");
    expect(productGender(product("Ayollar sumkasi", "bags", 1), categories)).toBe("women");
    expect(
      productGender(product("Krossovka", "shoes", 1, [], { categoryId: "men-shoes" }), categories),
    ).toBe("men");
    expect(
      productGender(product("Krossovka", "shoes", 1, [], { categoryId: "kids" }), categories),
    ).toBe("kids");
    expect(
      productGender(product("Krossovka", "shoes", 1, [], { categoryId: "unknown" }), categories),
    ).toBe("unisex");
    expect(
      productGender(
        product("Ayollar sumkasi", "bags", 1, [], { specs: { look_gender: "unisex" } }),
        categories,
      ),
    ).toBe("unisex");
  });

  it("starts with outerwear in the cold months", () => {
    expect(defaultWithOuterwear(new Date(2026, 11, 22))).toBe(true);
    expect(defaultWithOuterwear(new Date(2026, 6, 1))).toBe(false);
  });
});

describe("generateLooks", () => {
  const shirt = product("Erkaklar vodolazkasi", "tops", 99000, ["Oq", "Qora"]);
  const redTee = product("Futbolka", "tops", 59000, ["Qizil"]);
  const trousers = product("Erkaklar klassik shimi", "bottoms", 120000, ["Qora", "Yashil"]);
  const jogger = product("Jogger shim", "bottoms", 90000, ["Kulrang"]);
  const shoes = product("Erkaklar tuflisi", "shoes", 250000, ["Qora"]);
  const sneakers = product("Erkaklar krossovkasi", "shoes", 99000, ["Oq"]);
  const coat = product("Erkaklar kurtkasi", "outerwear", 400000, ["Jigarrang"]);
  const set = product("Sport kostyumi (2-in-1)", "tops", 139000, ["Qora"]);
  const cap = product("Kepka", "hats", 39000, ["Qora"]);
  const womensBag = product("Ayollar sumkasi", "bags", 150000, ["Qora"]);
  const catalog = [shirt, redTee, trousers, jogger, shoes, sneakers, coat, set, cap, womensBag];

  it("makes complete looks: a top with trousers or a set, plus shoes", () => {
    const { looks } = generateLooks(request(catalog));
    expect(looks.length).toBeGreaterThan(0);
    for (const look of looks) {
      const parts = look.items.map((i) => lookPart(i.product));
      expect(parts.includes("set") || (parts.includes("top") && parts.includes("bottom"))).toBe(
        true,
      );
      expect(parts).toContain("shoes");
      expect(look.total).toBe(look.items.reduce((sum, i) => sum + i.product.price, 0));
      expect(new Set(look.items.map((i) => i.product.id)).size).toBe(look.items.length);
    }
  });

  it("never puts two bright colours or a clashing pair together", () => {
    const { looks } = generateLooks(request(catalog, { limit: 100 }));
    for (const look of looks) {
      const families = look.items.flatMap((i) => (i.color ? colorFamilies(i.color) : []));
      const bright = new Set(
        families.filter((f) =>
          ["blue", "red", "green", "pink", "yellow", "purple", "gold"].includes(f),
        ),
      );
      expect(bright.size).toBeLessThanOrEqual(1);
    }
    expect(
      looks.some(
        (l) =>
          l.items.some((i) => i.product.id === redTee.id) &&
          l.items.some((i) => i.color === "Yashil"),
      ),
    ).toBe(false);
  });

  it("keeps every look in the budget and says when nothing fits", () => {
    const cheap = generateLooks(request(catalog, { budget: 300000 }));
    for (const look of cheap.looks) expect(look.total).toBeLessThanOrEqual(300000);
    const none = generateLooks(request(catalog, { budget: 100000 }));
    expect(none.looks).toEqual([]);
    expect(none.cheapest).toBeGreaterThan(100000);
  });

  it("adds outerwear when asked and drops it when the budget is too small", () => {
    const withCoat = generateLooks(request(catalog, { withOuterwear: true }));
    expect(withCoat.droppedOuterwear).toBe(false);
    for (const look of withCoat.looks)
      expect(look.items.some((i) => lookPart(i.product) === "outer")).toBe(true);
    const tight = generateLooks(request(catalog, { withOuterwear: true, budget: 350000 }));
    expect(tight.droppedOuterwear).toBe(true);
    expect(tight.looks.length).toBeGreaterThan(0);
  });

  it("uses the occasion's style", () => {
    const work = generateLooks(request(catalog, { occasion: "work" }));
    expect(work.looks.length).toBeGreaterThan(0);
    for (const look of work.looks) expect(look.style).toBe("classic");
    const sport = generateLooks(request(catalog, { occasion: "sport" }));
    for (const look of sport.looks)
      expect(look.items.some((i) => i.product.id === shoes.id)).toBe(false);
  });

  it("keeps office looks free of sporty things and everyday looks free of sportswear", () => {
    const blazer = product("Erkaklar klassik paltosi", "outerwear", 500000, ["Qora"]);
    const hoodie = product("Xudi — Oversize Hoodie", "tops", 120000, ["Qora"]);
    const all = [...catalog, blazer, hoodie];
    const sporty = new Set([jogger.id, sneakers.id, set.id, cap.id, hoodie.id, coat.id]);
    for (const occasion of ["work", "toy"] as const) {
      const { looks } = generateLooks(request(all, { occasion, withOuterwear: true, limit: 200 }));
      expect(looks.length).toBeGreaterThan(0);
      for (const look of looks) {
        expect(look.style).toBe("classic");
        for (const item of look.items) expect(sporty.has(item.product.id)).toBe(false);
      }
    }
    const everyday = generateLooks(request(all, { limit: 200 }));
    for (const look of everyday.looks)
      expect(look.items.some((i) => i.product.id === set.id)).toBe(false);
    expect(fitsStyle(set, "sport")).toBe(true);
    expect(fitsStyle(set, "casual")).toBe(false);
    expect(fitsStyle(sneakers, "classic")).toBe(false);
    expect(fitsStyle(shoes, "classic")).toBe(true);
    // The admin's own choice wins over the name.
    const tagged = product("Krossovka", "shoes", 1, [], { specs: { look_style: "classic" } });
    expect(fitsStyle(tagged, "classic")).toBe(true);
  });

  it("gives every fitting product a look", () => {
    const extraShoes = [1, 2, 3, 4, 5].map((n) =>
      product(`Erkaklar krossovkasi ${n}`, "shoes", 90000 + n, ["Oq"]),
    );
    const all = [...catalog, ...extraShoes];
    const { looks } = generateLooks(request(all, { limit: 2 }));
    const used = new Set(looks.flatMap((l) => l.items.map((i) => i.product.id)));
    for (const p of [sneakers, ...extraShoes]) expect(used.has(p.id)).toBe(true);
  });

  it("keeps the shopper's picked items in every look", () => {
    const { looks } = generateLooks(
      request(catalog, { anchors: [{ productId: trousers.id, color: "Qora" }] }),
    );
    expect(looks.length).toBeGreaterThan(0);
    for (const look of looks)
      expect(look.items).toContainEqual({ product: trousers, color: "Qora" });
  });

  it("leaves out other genders, kids, hidden, sold-out and non-builder products", () => {
    const kidsTee = product("Bolalar futbolkasi", "tops", 10000, ["Qora"]);
    const soldOut = product("Futbolka qora", "tops", 10000, ["Qora"], { stock: 0 });
    const hidden = product("Futbolka oq", "tops", 10000, ["Oq"], { isActive: false });
    const off = product("Futbolka kulrang", "tops", 10000, ["Kulrang"]);
    off.outfit!.enabled = false;
    const { looks } = generateLooks(
      request([...catalog, kidsTee, soldOut, hidden, off], { limit: 200 }),
    );
    const used = new Set(looks.flatMap((l) => l.items.map((i) => i.product.id)));
    for (const p of [womensBag, kidsTee, soldOut, hidden, off]) expect(used.has(p.id)).toBe(false);
  });

  it("says which parts are missing when the catalogue can't make a look", () => {
    const result = generateLooks(request(catalog, { gender: "women" }));
    expect(result.looks).toEqual([]);
    expect(result.missing.length).toBeGreaterThan(0);
    expect(generateLooks(request([])).missing.sort()).toEqual(["bottom", "shoes"]);
  });

  it("works with products that have no colours", () => {
    const plain = [
      product("Futbolka", "tops", 50000),
      product("Jogger shim", "bottoms", 60000),
      product("Krossovka", "shoes", 70000),
    ];
    const { looks } = generateLooks(request(plain));
    expect(looks).toHaveLength(1);
    expect(looks[0]!.items.every((i) => i.color === undefined)).toBe(true);
  });

  it("gives looks that the builder accepts as they are", () => {
    for (const withOuterwear of [true, false]) {
      const { looks } = generateLooks(request(catalog, { withOuterwear, limit: 100 }));
      for (const look of looks) expect(fitsBuilder(look.items, catalog)).toBe(true);
    }
  });
});

describe("generateLooks on the real catalogue", () => {
  const all = (fn: (r: ReturnType<typeof generateLooks>, label: string) => void) => {
    for (const occasion of LOOK_OCCASIONS.map((o) => o.value)) {
      for (const budget of [null, 300000, 500000]) {
        for (const withOuterwear of [true, false]) {
          const r = generateLooks({
            products: liveOutfitProducts,
            categories: liveCategories,
            gender: "men",
            occasion,
            budget,
            withOuterwear,
          });
          fn(r, `${occasion} ${budget} ${withOuterwear}`);
        }
      }
    }
  };

  it("has looks for every men's occasion without a budget", () => {
    all((r, label) => {
      if (label.includes(" null ")) expect(r.looks.length, label).toBeGreaterThan(0);
    });
  });

  it("always gives looks or a reason", () => {
    all((r, label) => {
      expect(r.looks.length > 0 || r.cheapest !== undefined || r.missing.length > 0, label).toBe(
        true,
      );
    });
  });

  it("only uses colours the order check accepts and fits the builder", () => {
    all((r, label) => {
      for (const look of r.looks) {
        for (const item of look.items) {
          if (item.color !== undefined) {
            expect(item.product.variants.colors, label).toContain(item.color);
            expect(item.color.length, label).toBeLessThanOrEqual(30);
          }
          expect(item.product.outfit?.enabled, label).toBe(true);
        }
        expect(fitsBuilder(look.items, liveOutfitProducts), label).toBe(true);
      }
    });
  });

  it("is quick enough to run on every tap", () => {
    const start = performance.now();
    generateLooks({
      products: liveOutfitProducts,
      categories: liveCategories,
      gender: "men",
      occasion: "date",
      budget: null,
      withOuterwear: true,
    });
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("explains that women's looks need more products for now", () => {
    const r = generateLooks({
      products: liveOutfitProducts,
      categories: liveCategories,
      gender: "women",
      occasion: "everyday",
      budget: null,
      withOuterwear: true,
    });
    expect(r.looks).toEqual([]);
    expect(r.missing).toContain("bottom");
  });
});

describe("one style per look on the real catalogue", () => {
  const FORMAL = /klassik|palto|tufli/i;
  const SPORTY = /jogger|джоггер|krossov|keda|xudi|hoodie|svitshot|sport|ryukzak|kepka/i;
  const all = (occasion: LookRequest["occasion"]) =>
    generateLooks({
      products: liveOutfitProducts,
      categories: liveCategories,
      gender: "men",
      occasion,
      season: "autumn-winter",
      budget: null,
      withOuterwear: true,
    }).looks;

  it("never puts classic trousers or a coat with sneakers, joggers, a hoodie or a backpack", () => {
    for (const occasion of ["everyday", "date", "work", "toy"] as const)
      for (const look of all(occasion)) {
        const names = look.items.map((i) => i.product.allNames || i.product.name);
        if (names.some((n) => FORMAL.test(n) && !SPORTY.test(n)))
          expect(
            names.filter((n) => SPORTY.test(n)),
            occasion,
          ).toEqual([]);
      }
  });

  it("puts coats into everyday looks too", () => {
    expect(all("everyday").some((l) => l.items.some((i) => /palto/i.test(i.product.name)))).toBe(
      true,
    );
  });

  it("shows many different products in the first looks, not the same few", () => {
    for (const occasion of ["everyday", "date", "work"] as const) {
      const first = all(occasion).slice(0, 4);
      const distinct = new Set(first.flatMap((l) => l.items.map((i) => i.product.id)));
      expect(distinct.size, occasion).toBeGreaterThanOrEqual(13);
    }
  });

  it("keeps most sport wear out of the first everyday looks", () => {
    const items = all("everyday")
      .slice(0, 4)
      .flatMap((l) => l.items);
    const sporty = items.filter((i) =>
      /sport|xudi|hoodie|svitshot|jogger|джоггер/i.test(i.product.name),
    );
    expect(sporty.length / items.length).toBeLessThanOrEqual(0.4);
  });

  it("changes the jacket or coat from look to look in the first looks", () => {
    for (const occasion of ["everyday", "date", "sport"] as const) {
      const outers = all(occasion)
        .slice(0, 12)
        .flatMap((l) => l.items.filter((i) => lookPart(i.product) === "outer"))
        .map((i) => i.product.id);
      expect(new Set(outers).size, occasion).toBeGreaterThanOrEqual(Math.min(6, outers.length));
    }
  });

  it("gives a tracksuit look a warm jacket, never a knit cardigan or a vest", () => {
    const outers = all("sport").flatMap((l) =>
      l.items.filter((i) => lookPart(i.product) === "outer").map((i) => i.product.name),
    );
    expect(new Set(outers).size).toBeGreaterThan(3);
    expect(outers.filter((n) => /kardigan|jiletka|palto/i.test(n))).toEqual([]);
  });

  it("labels each look by what is in it, not only by the tab", () => {
    const labels = new Set(all("everyday").map((l) => lookStyleLabel(l)));
    expect(labels.size).toBeGreaterThan(1);
    expect(all("sport").every((l) => lookStyleLabel(l) === "Спорт")).toBe(true);
  });
});

describe("editing a look on the real catalogue", () => {
  const request: LookRequest = {
    products: liveOutfitProducts,
    categories: liveCategories,
    gender: "men",
    occasion: "everyday",
    budget: null,
    withOuterwear: true,
  };
  const look = generateLooks(request).looks[0]!;
  const base = { ...request, look };

  it("offers swaps of the same part that keep the look's colours valid", () => {
    look.items.forEach((item, index) => {
      const part = itemPart(item);
      const options = swapOptions({ ...base, index });
      const ids = new Set(look.items.map((i) => i.product.id));
      for (const option of options) {
        expect(option.part ?? lookPart(option.product)).toBe(part);
        expect(ids.has(option.product.id)).toBe(false);
        expect(option.product.stock).toBeGreaterThan(0);
        if (option.color) {
          expect(option.product.variants.colors).toContain(option.color);
          expect(option.color.length).toBeLessThanOrEqual(30);
        }
      }
      expect(new Set(options.map((o) => o.product.id)).size).toBe(options.length);
    });
    expect(look.items.some((_, index) => swapOptions({ ...base, index }).length > 0)).toBe(true);
  });

  it("keeps swaps inside the budget", () => {
    const budget = look.total + 20000;
    look.items.forEach((_, index) => {
      for (const option of swapOptions({ ...base, budget, index }))
        expect(option.total).toBeLessThanOrEqual(budget);
    });
  });

  it("replaces an item and recounts the total, and the builder still accepts the look", () => {
    const index = look.items.findIndex((_, i) => swapOptions({ ...base, index: i }).length > 0);
    const option = swapOptions({ ...base, index })[0]!;
    const next = replaceLookItem(look, index, option);
    expect(next.items).toHaveLength(look.items.length);
    expect(next.items.some((i) => i.product.id === option.product.id)).toBe(true);
    expect(next.total).toBe(next.items.reduce((sum, i) => sum + i.product.price, 0));
    let selections: OutfitSelection[] = [];
    for (const item of next.items)
      selections = addToOutfit(selections, item.product, liveOutfitProducts, item.color).selections;
    expect(selections.map((s) => s.productId).sort()).toEqual(
      next.items.map((i) => i.product.id).sort(),
    );
  });

  it("removes only outerwear or accessories, and can add them back", () => {
    const outerIndex = look.items.findIndex((i) => lookPart(i.product) === "outer");
    expect(outerIndex).toBeGreaterThanOrEqual(0);
    const without = removeLookItem(look, outerIndex);
    expect(without.items.some((i) => lookPart(i.product) === "outer")).toBe(false);
    const shoesIndex = look.items.findIndex((i) => lookPart(i.product) === "shoes");
    expect(removeLookItem(look, shoesIndex)).toBe(look);
    const add = swapOptions({ ...base, look: without, index: null, part: "outer" });
    expect(add.length).toBeGreaterThan(0);
    const back = replaceLookItem(without, null, add[0]!);
    expect(lookPart(back.items[0]!.product)).toBe("outer");
  });
});

describe("seasons", () => {
  it("picks the season from the date: March to August spring-summer, the rest autumn-winter", () => {
    expect(currentSeason(new Date(2026, 11, 23))).toBe("autumn-winter");
    expect(currentSeason(new Date(2027, 1, 28))).toBe("autumn-winter");
    expect(currentSeason(new Date(2027, 2, 1))).toBe("spring-summer");
    expect(currentSeason(new Date(2027, 7, 31))).toBe("spring-summer");
    expect(currentSeason(new Date(2027, 8, 1))).toBe("autumn-winter");
    expect(seasonWantsOuterwear("autumn-winter")).toBe(true);
    expect(seasonWantsOuterwear("spring-summer")).toBe(false);
  });

  it("guesses the season from the name", () => {
    expect(guessSeasonsFromName("Erkaklar qishki qalin kurtkasi (Puxovik)")).toEqual([
      "autumn-winter",
    ]);
    expect(guessSeasonsFromName("Erkaklar vodolazkasi (Kuz-qish)")).toEqual(["autumn-winter"]);
    expect(guessSeasonsFromName("Shapka")).toEqual(["autumn-winter"]);
    expect(guessSeasonsFromName("Erkaklar uchun yozgi futbolka")).toEqual(["spring-summer"]);
    expect(guessSeasonsFromName("Kuzgi-bahorgi uzun kurtka (Vetrovka)")).toEqual([
      "spring-summer",
      "autumn-winter",
    ]);
    expect(guessSeasonsFromName("Erkaklar kundalik krossovkasi")).toEqual([
      "spring-summer",
      "autumn-winter",
    ]);
  });

  it("lets the admin's look_season win, and reads single seasons as their half of the year", () => {
    expect(parseSeasons("winter")).toEqual(["autumn-winter"]);
    expect(parseSeasons("spring-summer, autumn-winter")).toEqual([
      "spring-summer",
      "autumn-winter",
    ]);
    expect(parseSeasons("all")).toEqual(["spring-summer", "autumn-winter"]);
    expect(parseSeasons("")).toEqual([]);
    const tee = product("Futbolka", "tops", 100000, [], {
      specs: { look_season: "autumn-winter" },
    });
    expect(productSeasons(tee)).toEqual(["autumn-winter"]);
  });

  it("builds looks only from products worn in the chosen season", () => {
    const items = [
      product("Erkaklar uchun yozgi futbolka", "tops", 100000, ["Oq"]),
      product("Erkaklar vodolazkasi (Kuz-qish)", "tops", 150000, ["Qora"]),
      product("Erkaklar jogger shimi", "bottoms", 200000, ["Qora"]),
      product("Erkaklar krossovkasi", "shoes", 300000, ["Qora"]),
      product("Erkaklar qishki kurtkasi", "outerwear", 500000, ["Qora"]),
      product("Shapka", "hats", 50000, ["Qora"]),
    ];
    const summer = generateLooks(request(items, { season: "spring-summer", withOuterwear: false }));
    const winter = generateLooks(request(items, { season: "autumn-winter", withOuterwear: true }));
    const names = (r: ReturnType<typeof generateLooks>) =>
      r.looks.flatMap((l) => l.items.map((i) => i.product.name));
    expect(summer.looks.length).toBeGreaterThan(0);
    expect(winter.looks.length).toBeGreaterThan(0);
    expect(names(summer)).not.toContain("Erkaklar vodolazkasi (Kuz-qish)");
    expect(names(summer)).not.toContain("Erkaklar qishki kurtkasi");
    expect(names(winter)).not.toContain("Erkaklar uchun yozgi futbolka");
    expect(names(winter)).toContain("Erkaklar qishki kurtkasi");
  });

  it("has autumn-winter looks for every men's occasion on the real catalogue", () => {
    for (const occasion of LOOK_OCCASIONS.map((o) => o.value)) {
      const r = generateLooks({
        products: liveOutfitProducts,
        categories: liveCategories,
        gender: "men",
        occasion,
        budget: null,
        withOuterwear: true,
        season: "autumn-winter",
      });
      expect(r.looks.length, occasion).toBeGreaterThan(0);
    }
  });
});

describe("season guesses on tricky names", () => {
  it("doesn't take a sweatshirt for a t-shirt, and keeps a light bomber for both halves of the year", () => {
    expect(guessSeasonsFromName("Uniseks svitshot — Half-Zip Stand Collar Sweatshirt")).toEqual([
      "spring-summer",
      "autumn-winter",
    ]);
    expect(guessSeasonsFromName("Futbolka — Minimal Print T-Shirt")).toEqual(["spring-summer"]);
    expect(guessSeasonsFromName("Erkaklar bomber kurtkasi — Street Print Bomber")).toEqual([
      "spring-summer",
      "autumn-winter",
    ]);
    expect(
      guessSeasonsFromName("Erkaklar trenddagi qalinlashtirilgan zamonaviy kurtka-bomberi"),
    ).toEqual(["autumn-winter"]);
    expect(guessSeasonsFromName("Erkaklar uchun yengil kurtka (kuz-bahor)")).toEqual([
      "spring-summer",
      "autumn-winter",
    ]);
  });
});

describe("a second top worn as outerwear", () => {
  const sweater = product("Erkaklar sviteri", "sweaters", 99000, ["Qora"]);
  const halfZip = product("Sviter / Half-zip (Erkaklar uchun)", "sweaters", 109000, ["Qora"]);
  const tee = product("Futbolka", "tops", 59000, ["Oq"]);
  const cardigan = product("Erkaklar to'qilgan kardigani", "sweaters", 225000, ["Kulrang"]);
  const zipHoodie = product("Zamokli xudi — Zip Hoodie", "tops", 150000, ["Qora"]);
  const trousers = product("Jogger shim", "bottoms", 99000, ["Qora"]);
  const sneakers = product("Erkaklar krossovkasi", "shoes", 99000, ["Oq"]);
  const set = product("Sport kostyumi (2-in-1)", "tops", 139000, ["Qora"]);
  const catalog = [sweater, halfZip, tee, cardigan, zipHoodie, trousers, sneakers, set];

  it("knows which tops open and go over another one", () => {
    expect(isLayer(cardigan)).toBe(true);
    expect(isLayer(zipHoodie)).toBe(true);
    expect(isLayer(product("Jiletka (Erkaklar uchun)", "tops", 1))).toBe(true);
    expect(
      isLayer(product("Erkaklar trikotaj kardigani — Stand Collar Knit Jacket", "tops", 1)),
    ).toBe(true);
    expect(isLayer(sweater)).toBe(false);
    expect(isLayer(halfZip)).toBe(false);
    expect(isLayer(product("Uniseks svitshot — Half-Zip Stand Collar Sweatshirt", "tops", 1))).toBe(
      false,
    );
    expect(isLayer(tee)).toBe(false);
    expect(isLayer(product("Erkaklar vodolazkasi", "tops", 1))).toBe(false);
  });

  it("with outerwear on, wears a cardigan or zip hoodie over a plain top, never two sweaters", () => {
    const { looks } = generateLooks(request(catalog, { withOuterwear: true, limit: 100 }));
    expect(looks.length).toBeGreaterThan(0);
    expect(
      looks.some((l) =>
        l.items.some((i) => i.product.id === cardigan.id && itemPart(i) === "outer"),
      ),
    ).toBe(true);
    for (const look of looks) {
      const outer = look.items.filter((i) => itemPart(i) === "outer");
      expect(outer.length).toBe(1);
      expect(isLayer(outer[0]!.product)).toBe(true);
      const under = look.items.find((i) => itemPart(i) === "top" || itemPart(i) === "set")!;
      expect(itemPart(under)).toBe("top");
      expect(isLayer(under.product)).toBe(false);
      expect(new Set(look.items.map((i) => i.product.id)).size).toBe(look.items.length);
      expect(fitsBuilder(look.items, catalog)).toBe(true);
    }
  });

  it("a cardigan worn as outerwear can be removed, swapped for outerwear, and shows on the left", () => {
    const { looks } = generateLooks(request(catalog, { withOuterwear: true, limit: 100 }));
    const look = looks.find((l) =>
      l.items.some((i) => i.product.id === cardigan.id && itemPart(i) === "outer"),
    )!;
    const index = look.items.findIndex((i) => i.product.id === cardigan.id);
    expect(removeLookItem(look, index).items.some((i) => i.product.id === cardigan.id)).toBe(false);
    const options = swapOptions({
      products: catalog,
      categories,
      gender: "men",
      occasion: "everyday",
      budget: null,
      look,
      index,
    });
    expect(options.map((o) => o.product.id)).toContain(zipHoodie.id);
    expect(options.every((o) => isLayer(o.product))).toBe(true);
    const swapped = replaceLookItem(look, index, options[0]!);
    expect(itemPart(swapped.items.find((i) => i.product.id === options[0]!.product.id)!)).toBe(
      "outer",
    );
    // The top under the cardigan may only be swapped for another plain top.
    const topIndex = look.items.findIndex((i) => itemPart(i) === "top");
    const tops = swapOptions({
      products: catalog,
      categories,
      gender: "men",
      occasion: "everyday",
      budget: null,
      look,
      index: topIndex,
    });
    expect(tops.every((o) => !isLayer(o.product))).toBe(true);
    // In the picture the cardigan stands left of the plain top.
    const products = look.items.map((i) => i.product);
    const layout = outfitFlatLayout(products);
    const left = (p: Product) => layout[products.indexOf(p)]!.left;
    const top = look.items.find((i) => itemPart(i) === "top")!.product;
    expect(left(cardigan)).toBeLessThan(left(top));
  });

  it("a shopper's cardigan and sweater: the cardigan goes over the sweater whatever the order", () => {
    for (const anchors of [
      [cardigan, sweater],
      [sweater, cardigan],
    ]) {
      const { looks } = generateLooks(
        request(catalog, {
          anchors: anchors.map((p) => ({ productId: p.id, color: p.variants.colors[0] })),
        }),
      );
      expect(looks.length).toBeGreaterThan(0);
      for (const look of looks) {
        expect(itemPart(look.items.find((i) => i.product.id === cardigan.id)!)).toBe("outer");
        expect(itemPart(look.items.find((i) => i.product.id === sweater.id)!)).toBe("top");
      }
    }
  });

  it("the real catalogue: autumn-winter looks use cardigans and zip hoodies as outerwear too", () => {
    const seen = new Set<string>();
    for (const occasion of LOOK_OCCASIONS.map((o) => o.value)) {
      const { looks } = generateLooks({
        products: liveOutfitProducts,
        categories: liveCategories,
        gender: "men",
        occasion,
        budget: null,
        withOuterwear: true,
        limit: 200,
      });
      for (const look of looks) {
        const outer = look.items.filter((i) => itemPart(i) === "outer");
        expect(outer.length).toBe(1);
        expect(isLayer(outer[0]!.product), outer[0]!.product.name).toBe(true);
        if (lookPart(outer[0]!.product) === "top") seen.add(outer[0]!.product.name);
        const under = look.items.find((i) => itemPart(i) === "top");
        if (under && lookPart(outer[0]!.product) === "top")
          expect(isLayer(under.product), under.product.name).toBe(false);
      }
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});

describe("hats, classic items set by the admin, and colours", () => {
  const classic = { specs: { look_style: "classic" } };
  const catalogue = () => [
    product("Erkaklar sviteri", "tops", 100000, ["Qora"]),
    product("Брюки на резинке со стрелками", "bottoms", 129000, ["Kulrang"], classic),
    product("Erkaklar jogger shim", "bottoms", 89000, ["Kulrang"]),
    product("Erkaklar botinkasi", "shoes", 200000, ["Qora"]),
    product("Erkaklar krossovkasi", "shoes", 109000, ["Qora"]),
    product("Shapka", "hats", 28000, ["Qora"]),
    product("Erkaklar barsetkasi", "bags", 94000, ["Qora"]),
  ];

  it("never puts a hat into a look by itself", () => {
    const looks = generateLooks(request(catalogue(), { occasion: "everyday" })).looks;
    expect(looks.length).toBeGreaterThan(0);
    for (const look of looks)
      expect(look.items.some((i) => /shapka/i.test(i.product.name))).toBe(false);
  });

  it("still offers a hat when the shopper adds an accessory", () => {
    const products = catalogue();
    const look = generateLooks(request(products, { occasion: "everyday" })).looks[0]!;
    const withoutExtra = look.items.filter((i) => itemPart(i) !== "extra");
    const options = swapOptions({
      products,
      categories,
      gender: "men",
      occasion: "everyday",
      budget: null,
      look: { ...look, items: withoutExtra },
      index: null,
      part: "extra",
    });
    expect(options.some((o) => /shapka/i.test(o.product.name))).toBe(true);
  });

  it("puts trousers the admin marked classic into everyday looks, never with sneakers", () => {
    const looks = generateLooks(request(catalogue(), { occasion: "everyday" })).looks;
    const withClassic = looks.filter((l) => l.items.some((i) => /стрелками/.test(i.product.name)));
    expect(withClassic.length).toBeGreaterThan(0);
    for (const look of withClassic)
      expect(look.items.some((i) => /krossov/i.test(i.product.name))).toBe(false);
    for (const look of withClassic) expect(lookStyleLabel(look)).toBe("Смарт-кэжуал");
  });

  it("does not build a look from more than three colours besides black, white and grey", () => {
    const products = [
      product("Erkaklar sviteri", "tops", 100000, ["Bej"]),
      product("Erkaklar shimi", "bottoms", 100000, ["To'q ko'k"]),
      product("Erkaklar botinkasi", "shoes", 100000, ["Jigarrang"]),
      product("Erkaklar kurtkasi", "outerwear", 100000, ["Xaki"]),
    ];
    const looks = generateLooks(
      request(products, { occasion: "everyday", withOuterwear: true }),
    ).looks;
    expect(looks.filter((l) => l.items.length === 4)).toEqual([]);
  });
});
