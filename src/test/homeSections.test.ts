import { describe, expect, it } from "vitest";
import { buildHomeSections } from "@/components/shop/HomeWidgets";
import type { Category, HomeWidget, Product } from "@/lib/types";

const cat = (id: string, parentId: string | null, sortOrder = 1): Category => ({
  id,
  slug: id,
  name: id,
  parentId,
  icon: "Box",
  sortOrder,
  isActive: true,
});
const prod = (id: string, categoryId: string, day: number): Product => ({
  id,
  slug: id,
  name: id,
  description: "",
  sku: id,
  barcode: "",
  brand: "",
  categoryId,
  price: 100,
  images: [],
  stock: 1,
  specs: {},
  variants: { sizes: [], colors: [] },
  popularity: 0,
  createdAt: `2026-12-${String(day).padStart(2, "0")}T00:00:00Z`,
  isFeatured: false,
  isActive: true,
});
const widget = (id: string, type: HomeWidget["type"], sortOrder: number): HomeWidget => ({
  id,
  type,
  title: id,
  isEnabled: true,
  sortOrder,
});

const categories = [
  cat("men", null, 1),
  cat("shirts", "men"),
  cat("kids", null, 2),
  cat("toys", null, 3),
];
const products = [
  ...Array.from({ length: 5 }, (_, i) => prod(`m${i}`, i % 2 ? "shirts" : "men", i + 1)),
  ...Array.from({ length: 4 }, (_, i) => prod(`k${i}`, "kids", i + 10)),
  ...Array.from({ length: 2 }, (_, i) => prod(`t${i}`, "toys", i + 20)),
];
const widgets = [
  widget("hero", "hero_banner", 1),
  widget("grid", "category_grid", 2),
  widget("sale", "flash_sale", 3),
  widget("promo", "promo_banner", 4),
];

describe("home page sections", () => {
  const keys = buildHomeSections(widgets, products, categories, { newArrivals: "New" }).map(
    (s) => s.key,
  );

  it("puts new arrivals right after the first product shelf and category shelves at the end", () => {
    expect(keys).toEqual([
      "hero",
      "grid",
      "sale",
      "auto-new",
      "promo",
      "auto-cat-men",
      "auto-cat-kids",
    ]);
  });
  it("counts products of subcategories under the main category, newest first", () => {
    const men = buildHomeSections(widgets, products, categories, { newArrivals: "New" }).find(
      (s) => s.key === "auto-cat-men",
    );
    expect(men?.kind === "rail" && men.products.map((p) => p.id)).toEqual([
      "m4",
      "m3",
      "m2",
      "m1",
      "m0",
    ]);
  });
  it("skips a category with too few products and the automatic new arrivals when the admin has one", () => {
    expect(keys).not.toContain("auto-cat-toys");
    const withNew = buildHomeSections(
      [...widgets, widget("new", "new_arrivals", 5)],
      products,
      categories,
      { newArrivals: "New" },
    );
    expect(withNew.map((s) => s.key)).not.toContain("auto-new");
  });
  it("mixes main categories on the new arrivals shelf", () => {
    const fresh = buildHomeSections(widgets, products, categories, {
      newArrivals: "New",
    }).find((s) => s.key === "auto-new");
    expect(fresh?.kind === "rail" && fresh.products.slice(0, 3).map((p) => p.id)).toEqual([
      "m4",
      "k3",
      "t1",
    ]);
  });
});
