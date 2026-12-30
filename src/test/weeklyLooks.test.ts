import { describe, expect, it } from "vitest";
import {
  availableLookItems,
  lookItemsParam,
  mapWeeklyLook,
  parseLookItems,
  parseLookItemsParam,
  shownWeeklyLooks,
  type WeeklyLook,
} from "@/lib/weeklyLooks";
import { liveOutfitProducts } from "./fixtures/liveOutfitCatalog";

const onSale = liveOutfitProducts.filter((p) => p.isActive && p.stock > 0);
const [a, b, c] = onSale;
const look = (items: WeeklyLook["items"], extra: Partial<WeeklyLook> = {}): WeeklyLook => ({
  id: "11111111-1111-1111-1111-111111111111",
  title: { ru: "Осень" },
  items,
  sortOrder: 0,
  isActive: true,
  ...extra,
});

describe("weekly looks", () => {
  it("has enough products in the fixture", () => {
    expect(onSale.length).toBeGreaterThanOrEqual(3);
  });

  it("reads only well-formed items, once each, at most 8", () => {
    const id = a!.id;
    expect(
      parseLookItems([
        { productId: id, color: " Чёрный " },
        { productId: id },
        { productId: "nope" },
        5,
        null,
      ]),
    ).toEqual([{ productId: id, color: "Чёрный" }]);
    expect(parseLookItems("x")).toEqual([]);
    const many = Array.from({ length: 12 }, (_, i) => ({
      productId: `00000000-0000-0000-0000-${String(i).padStart(12, "0")}`,
    }));
    expect(parseLookItems(many)).toHaveLength(8);
  });

  it("maps a database row and falls back to the Russian title", () => {
    const l = mapWeeklyLook({
      id: "x",
      title_ru: "Осень",
      title_uz: null,
      title_en: "Autumn",
      items: [{ productId: a!.id }],
      sort_order: 2,
      is_active: true,
    });
    expect(l.title).toEqual({ ru: "Осень", uz: undefined, en: "Autumn" });
    expect(l.items).toEqual([{ productId: a!.id, color: undefined }]);
    expect(l.sortOrder).toBe(2);
  });

  it("drops pieces that are hidden or sold out, and colours the product does not have", () => {
    const soldOut = { ...b!, stock: 0 };
    const items = availableLookItems(
      look([{ productId: a!.id, color: "нет такого" }, { productId: b!.id }]),
      [a!, soldOut],
    );
    expect(items).toEqual([{ product: a, color: undefined }]);
  });

  it("hides a look with fewer than two pieces on sale and an inactive look, and keeps the admin's order", () => {
    const two = look([{ productId: a!.id }, { productId: b!.id }], { id: "two", sortOrder: 2 });
    const first = look([{ productId: b!.id }, { productId: c!.id }], { id: "first", sortOrder: 1 });
    const one = look([{ productId: a!.id }], { id: "one" });
    const off = look([{ productId: a!.id }, { productId: c!.id }], { id: "off", isActive: false });
    expect(shownWeeklyLooks([two, one, off, first], onSale).map((l) => l.look.id)).toEqual([
      "first",
      "two",
    ]);
  });

  it("passes a look to the builder and back through the link", () => {
    const color = a!.variants.colors[0];
    const param = lookItemsParam([{ product: a!, color }, { product: b! }]);
    expect(parseLookItemsParam(param)).toEqual([
      { productId: a!.id, color },
      { productId: b!.id, color: undefined },
    ]);
    expect(parseLookItemsParam(undefined)).toEqual([]);
    expect(parseLookItemsParam("garbage,,~")).toEqual([]);
  });
});
