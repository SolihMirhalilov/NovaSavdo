import type { Product } from "./types";

export interface OutfitSelection {
  productId: string;
  color?: string;
  size?: string;
}

export function outfitImage(product: Product, color?: string): string {
  const images = product.outfit?.images;
  return (color ? images?.[color] : undefined) || images?.[""] || product.images[0] || "/placeholder.svg";
}

/**
 * Where a product's cutout PNG sits in the flat-lay "look" preview by default,
 * and which layer it is drawn on: trousers lowest, then shoes, tops, outerwear,
 * so a jacket covers the waist of the trousers whatever order items were added in.
 * keyed by outfit_category. Anything not listed falls back to "accessory".
 * top/height are percentages of the preview canvas; side is the default
 * horizontal anchor before `defaultPosition` overrides it.
 */
const CATEGORY_BAND: Record<string, { top: number; height: number; side: "left" | "right" | "center"; width: number; layer: number }> = {
  hats: { top: 0, height: 22, side: "center", width: 34, layer: 6 },
  "caps-hats": { top: 0, height: 22, side: "center", width: 34, layer: 6 },
  outerwear: { top: 6, height: 52, side: "center", width: 62, layer: 4 },
  jackets: { top: 6, height: 52, side: "center", width: 62, layer: 4 },
  blazers: { top: 6, height: 52, side: "center", width: 62, layer: 4 },
  coats: { top: 6, height: 52, side: "center", width: 62, layer: 4 },
  tops: { top: 14, height: 46, side: "center", width: 56, layer: 3 },
  shirts: { top: 14, height: 46, side: "center", width: 56, layer: 3 },
  "t-shirts": { top: 14, height: 46, side: "center", width: 56, layer: 3 },
  sweaters: { top: 14, height: 46, side: "center", width: 56, layer: 3 },
  bottoms: { top: 46, height: 48, side: "center", width: 48, layer: 1 },
  pants: { top: 46, height: 48, side: "center", width: 48, layer: 1 },
  jeans: { top: 46, height: 48, side: "center", width: 48, layer: 1 },
  shoes: { top: 78, height: 20, side: "center", width: 36, layer: 2 },
  bags: { top: 36, height: 34, side: "right", width: 28, layer: 5 },
  accessory: { top: 10, height: 26, side: "right", width: 24, layer: 6 },
};

/**
 * Keyword fallback (RU/UZ) used only while a product has no outfit_category set in
 * admin — most existing catalog items predate that field. Matched against the
 * product's own name, longest keyword first so e.g. "спортивная обувь" doesn't
 * get caught by a shorter unrelated word.
 */
const CATEGORY_KEYWORDS: [string, string[]][] = [
  ["outerwear", ["куртк", "пальто", "пуховик", "бушлат", "ветровк", "kurtka", "palto", "plash"]],
  ["shoes", ["кроссов", "ботин", "туфл", "сандал", "кед", "сапог", "krossov", "poyabzal", "oyoq kiyim", "botinka", "tufli", "sandal", "etik"]],
  ["bottoms", ["брюк", "штан", "джинс", "шорт", "легинс", "shim", "jins", "shortiq"]],
  ["bags", ["сумк", "рюкзак", "sumka", "ryukzak"]],
  ["hats", ["шапк", "кепк", "панам", "shapka", "kepka", "bosh kiyim"]],
  ["tops", ["рубашк", "футболк", "свитер", "кофт", "худи", "джемпер", "толстовк", "rubashka", "futbolka", "sviter", "hudi", "kofta"]],
];

export function guessCategory(product: Product): string {
  const text = product.name.toLowerCase();
  for (const [category, words] of CATEGORY_KEYWORDS) {
    if (words.some((w) => text.includes(w))) return category;
  }
  return "accessory";
}

function bandFor(product: Product): (typeof CATEGORY_BAND)[string] {
  const category = product.outfit?.category || guessCategory(product);
  return CATEGORY_BAND[category.toLowerCase()] ?? CATEGORY_BAND.accessory!;
}

export interface OutfitLayoutStyle {
  top: string;
  height: string;
  left?: string;
  right?: string;
  transform?: string;
  zIndex: number;
}

/**
 * Positions one product's cutout image inside the flat-lay preview canvas.
 * The layer comes from the product's layerPriority when the admin set one (above 0),
 * otherwise from its category band; `order` only breaks ties within one layer.
 */
export function outfitLayoutStyle(product: Product, order: number): OutfitLayoutStyle {
  const settings = product.outfit;
  const band = bandFor(product);
  const scale = Math.min(2, Math.max(0.5, settings?.defaultScale ?? 1));
  const height = Math.min(92, band.height * scale);
  const position = settings?.defaultPosition && settings.defaultPosition !== "auto" ? settings.defaultPosition : undefined;

  let top = band.top;
  if (position === "top") top = 0;
  else if (position === "bottom") top = Math.max(0, 100 - height);
  else if (position === "center" || position === undefined) top = band.top;

  const side = position === "left" || position === "right" || position === "center" ? position : band.side;
  const horizontal = side === "center"
    ? { left: "50%", transform: "translateX(-50%)" }
    : side === "left"
      ? { left: "4%" }
      : { right: "4%" };

  return {
    top: `${top}%`,
    height: `${height}%`,
    ...horizontal,
    zIndex: (settings?.layerPriority || band.layer) * 10 + Math.min(order, 9),
  };
}

/** True when the product has its own cut-out PNG for the look preview (not just a catalog photo). */
export function hasOutfitPng(product: Product, color?: string): boolean {
  const images = product.outfit?.images;
  return Boolean((color ? images?.[color] : undefined) || images?.[""]);
}

type FlatSlot = "hat" | "upper" | "bottom" | "shoes" | "side";

function flatSlot(product: Product): FlatSlot {
  const category = (product.outfit?.category || guessCategory(product)).toLowerCase();
  if (category === "hats" || category === "caps-hats") return "hat";
  if (["outerwear", "jackets", "blazers", "coats", "tops", "shirts", "t-shirts", "sweaters"].includes(category)) return "upper";
  if (["bottoms", "pants", "jeans"].includes(category)) return "bottom";
  if (category === "shoes") return "shoes";
  return "side";
}

function isOuterwear(product: Product): boolean {
  const category = (product.outfit?.category || guessCategory(product)).toLowerCase();
  return ["outerwear", "jackets", "blazers", "coats"].includes(category);
}

/** A box in percent of the preview canvas; the image is fitted inside it without cropping. */
export interface OutfitBox {
  left: number;
  top: number;
  width: number;
  height: number;
  zIndex: number;
}

// Three columns, like a flat-lay photo: outer layer on the left, the main outfit
// (cap, top, trousers, shoes) down the middle, bags and accessories on the right.
const COL = {
  left: { left: 1, width: 34 },
  center: { left: 33, width: 34 },
  right: { left: 67, width: 32 },
};
const CENTER_ROWS = {
  hat: { top: 1, height: 15 },
  upper: { top: 16, height: 33 },
  bottom: { top: 49, height: 32 },
  shoes: { top: 82, height: 16 },
};

function stack(count: number, from: number, to: number, maxHeight: number, alignTop = false): { top: number; height: number }[] {
  if (!count) return [];
  const height = Math.min(maxHeight, (to - from) / count);
  const used = height * count;
  const start = alignTop ? from : from + (to - from - used) / 2;
  return Array.from({ length: count }, (_, i) => ({ top: start + i * height, height }));
}

/**
 * Lays the selected items out side by side, without covering each other.
 * One top (say a coat) sits in the middle; when a second top such as a shirt or
 * sweater is added, the coat moves to the left and the shirt takes the middle.
 * Trousers go under the middle top and shoes under the trousers, fully visible.
 * Returns one box per product, in the same order as `products`.
 */
export function outfitFlatLayout(products: Product[]): OutfitBox[] {
  const boxes: OutfitBox[] = new Array(products.length);
  const bySlot = (slot: FlatSlot) => products.map((p, i) => ({ p, i })).filter(({ p }) => flatSlot(p) === slot);
  const leftItems: number[] = [];
  const sideItems: number[] = [];

  const place = (index: number, col: { left: number; width: number }, row: { top: number; height: number }, zIndex: number) => {
    boxes[index] = { left: col.left, top: row.top, width: col.width, height: row.height, zIndex };
  };

  const hats = bySlot("hat");
  if (hats[0]) place(hats[0].i, COL.center, CENTER_ROWS.hat, 3);
  hats.slice(1).forEach(({ i }) => sideItems.push(i));

  const uppers = bySlot("upper");
  if (uppers.length === 1) {
    place(uppers[0]!.i, COL.center, CENTER_ROWS.upper, 2);
  } else if (uppers.length > 1) {
    // The middle goes to the innermost piece (a shirt or sweater, the last one picked);
    // outerwear goes to the left.
    const inner = [...uppers].reverse().find(({ p }) => !isOuterwear(p)) ?? uppers[uppers.length - 1]!;
    place(inner.i, COL.center, CENTER_ROWS.upper, 2);
    uppers.filter((u) => u !== inner).forEach(({ i }) => leftItems.push(i));
  }

  const bottoms = bySlot("bottom");
  if (bottoms[0]) place(bottoms[0].i, COL.center, CENTER_ROWS.bottom, 1);
  bottoms.slice(1).forEach(({ i }) => sideItems.push(i));

  const shoes = bySlot("shoes");
  if (shoes[0]) place(shoes[0].i, COL.center, CENTER_ROWS.shoes, 1);
  shoes.slice(1).forEach(({ i }) => sideItems.push(i));

  bySlot("side").forEach(({ i }) => sideItems.push(i));

  // Outer layers stand on the left, beside the middle top; extras stack under them.
  stack(leftItems.length, CENTER_ROWS.upper.top, 82, 48, true).forEach((row, k) => place(leftItems[k]!, COL.left, row, 1));
  stack(sideItems.length, 12, 92, 30).forEach((row, k) => place(sideItems[k]!, COL.right, row, 1));

  return boxes;
}

export function outfitTotal(selections: OutfitSelection[], products: Product[]): number {
  return selections.reduce((total, selection) => {
    const product = products.find((item) => item.id === selection.productId);
    return total + (product?.price ?? 0);
  }, 0);
}

export function toggleOutfitProduct(
  selections: OutfitSelection[],
  product: Product,
): OutfitSelection[] {
  if (selections.some((item) => item.productId === product.id)) {
    return selections.filter((item) => item.productId !== product.id);
  }
  return [
    ...selections,
    {
      productId: product.id,
      color: product.variants.colors[0],
      size: product.variants.sizes[0],
    },
  ];
}

/**
 * Sections of the "Образ" page, in the order shoppers see them. Each product lands
 * in one section by its outfit_category (or the name-based guess for legacy items).
 */
export type OutfitSectionKey = "outerwear" | "bottoms" | "shoes" | "tops" | "extras";

export const OUTFIT_SECTIONS: { key: OutfitSectionKey; title: string }[] = [
  { key: "outerwear", title: "Верхняя одежда" },
  { key: "bottoms", title: "Брюки и джинсы" },
  { key: "shoes", title: "Обувь" },
  { key: "tops", title: "Рубашки, футболки, свитера" },
  { key: "extras", title: "Дополнительно: кепки, сумки, аксессуары" },
];

const SECTION_BY_CATEGORY: Record<string, OutfitSectionKey> = {
  outerwear: "outerwear", jackets: "outerwear", blazers: "outerwear", coats: "outerwear",
  bottoms: "bottoms", pants: "bottoms", jeans: "bottoms",
  shoes: "shoes",
  tops: "tops", shirts: "tops", "t-shirts": "tops", sweaters: "tops",
};

export function outfitSection(product: Product): OutfitSectionKey {
  const category = (product.outfit?.category || guessCategory(product)).toLowerCase();
  return SECTION_BY_CATEGORY[category] ?? "extras";
}

export function groupOutfitProducts(products: Product[]): { key: OutfitSectionKey; title: string; products: Product[] }[] {
  return OUTFIT_SECTIONS
    .map((section) => ({ ...section, products: products.filter((product) => outfitSection(product) === section.key) }))
    .filter((section) => section.products.length > 0);
}

/** A discount that depends only on how many items are in the look (no category or product conditions). */
export interface OutfitCountTier {
  minimumQuantity: number;
  percent: number;
}

/** Best count-only tier for a look of `count` items, or undefined when none applies. */
export function tierFor(tiers: OutfitCountTier[], count: number): OutfitCountTier | undefined {
  return tiers
    .filter((tier) => tier.minimumQuantity <= count)
    .sort((a, b) => b.percent - a.percent)[0];
}

/** The next tier that would raise the discount if the shopper added more items. */
export function nextTier(tiers: OutfitCountTier[], count: number, currentPercent: number): OutfitCountTier | undefined {
  return tiers
    .filter((tier) => tier.minimumQuantity > count && tier.percent > currentPercent)
    .sort((a, b) => a.minimumQuantity - b.minimumQuantity || b.percent - a.percent)[0];
}
