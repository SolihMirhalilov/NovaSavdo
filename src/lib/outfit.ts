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
  return guessOutfitCategory(product.name);
}

/** The name-based guess on its own, so the admin form can suggest a look category for a product that has none. */
export function guessOutfitCategory(name: string): string {
  const text = name.toLowerCase();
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

export type FlatSlot = "hat" | "upper" | "set" | "bottom" | "shoes" | "side";

const BAG_SET_WORDS = /to['‘’ʻ`]?plam|комплект|набор|\d\s*-?\s*in\s*-?\s*1|\d\s*в\s*1/i;
const SET_WORDS = /kostyum|komplekt|to['‘’ʻ`]?plam|dvoyka|двойк|костюм|комплект|\bset\b|2-in-1|2 in 1/i;

/**
 * A set (комплект): top and trousers sold as one product, shown as one picture.
 * Recognised by its name, among clothes only, so a hat-and-scarf set or a bag
 * set stays an accessory.
 */
export function isOutfitSet(product: Product): boolean {
  const category = (product.outfit?.category || guessCategory(product)).toLowerCase();
  const clothes = ["outerwear", "jackets", "blazers", "coats", "tops", "shirts", "t-shirts", "sweaters", "bottoms", "pants", "jeans", "sets"].includes(category);
  return category === "sets" || (clothes && SET_WORDS.test(product.name));
}

export function flatSlot(product: Product): FlatSlot {
  if (isOutfitSet(product)) return "set";
  const category = (product.outfit?.category || guessCategory(product)).toLowerCase();
  if (category === "hats" || category === "caps-hats") return "hat";
  if (["outerwear", "jackets", "blazers", "coats", "tops", "shirts", "t-shirts", "sweaters"].includes(category)) return "upper";
  if (["bottoms", "pants", "jeans"].includes(category)) return "bottom";
  if (category === "shoes") return "shoes";
  return "side";
}

/** A bag or backpack: worn in the AI try-on, carried in the hand or on the shoulder. */
export function isBag(product: Product): boolean {
  return (product.outfit?.category || guessCategory(product)).toLowerCase() === "bags";
}

export function isOuterwear(product: Product): boolean {
  const category = (product.outfit?.category || guessCategory(product)).toLowerCase();
  return ["outerwear", "jackets", "blazers", "coats"].includes(category);
}

// A top that opens down the front and is worn over another top: it can be the outer layer.
const LAYER_WORDS =
  /kardigan|кардиган|cardigan|jiletk|жилет|\bvest\b|bomber|бомбер|kurtk|куртк|jacket|palto|пальто|\bcoat\b|vetrovk|ветровк|blazer|pidjak|пиджак|zip[-\s]?(xudi|hoodie|худи|up)|zamokli|на молни|full[-\s]?zip/i;
// A half-zip or quarter-zip is pulled over the head, like a sweater.
const NOT_LAYER_WORDS = /half[-\s]?zip|quarter[-\s]?zip|1\/4[-\s]?zip|полузамок|полумолни/i;

/**
 * Outerwear, or a top worn open over another top (cardigan, zip hoodie, bomber, vest).
 * Sweaters, half-zips and T-shirts are never a layer, so two sweaters never go on top of each other.
 */
export function isLayer(product: Product): boolean {
  if (isOuterwear(product)) return true;
  if (flatSlot(product) !== "upper") return false;
  return LAYER_WORDS.test(product.name) && !NOT_LAYER_WORDS.test(product.name);
}

/** Of several tops, the one worn underneath: a top that is not a layer, else one that is not a coat, else the last. */
function innermost(tops: Product[], indexes: number[]): number {
  for (let k = tops.length - 1; k >= 0; k--) if (!isLayer(tops[k]!)) return indexes[k]!;
  for (let k = tops.length - 1; k >= 0; k--) if (!isOuterwear(tops[k]!)) return indexes[k]!;
  return indexes[indexes.length - 1]!;
}

/** A box in percent of the preview canvas; the image is fitted inside it without cropping. */
export interface OutfitBox {
  left: number;
  top: number;
  width: number;
  height: number;
  zIndex: number;
  /** Where the fitted image sits inside its box (CSS object-position), so pieces lean towards each other. */
  align: string;
}

// Three columns, like a flat-lay photo: outer layer on the left, the main outfit
// (cap, top, trousers, shoes) down the middle, bags and accessories on the right.
// Each box is cut to the picture's own shape, so the gap between two pieces is
// exactly GAP: they never touch and never drift apart.
const COL = {
  left: { left: 2, width: 30 },
  center: { left: 34, width: 32 },
  right: { left: 68, width: 30 },
};
// With a set (top and trousers in one picture) the middle column is wider, so the set
// is the biggest piece of the look and the side columns give way to it.
const SET_COL = {
  left: { left: 1, width: 24 },
  center: { left: 26, width: 48 },
  right: { left: 75, width: 24 },
};
const MAX_HEIGHT: Record<FlatSlot, number> = { hat: 16, upper: 40, set: 66, bottom: 42, shoes: 22, side: 26 };
// Width ÷ height used until the real picture has loaded.
const DEFAULT_ASPECT: Record<FlatSlot, number> = { hat: 1.3, upper: 0.9, set: 0.6, bottom: 0.45, shoes: 1.7, side: 1 };
const GAP = 2;
const TOP = 3;
const BOTTOM = 97;

/** Height (in % of the canvas) of a picture fitted to `width` % of the canvas, capped at `maxHeight`. */
function fitted(width: number, aspect: number, canvasAspect: number, maxHeight: number): { width: number; height: number } {
  const height = (width * canvasAspect) / aspect;
  if (height <= maxHeight) return { width, height };
  return { width: (maxHeight * aspect) / canvasAspect, height: maxHeight };
}

/** Stacks sized pieces down a column with GAP between them, centred on `middle`, shrunk to fit if needed. */
function column(sizes: { width: number; height: number }[], middle = (TOP + BOTTOM) / 2): { width: number; height: number; top: number }[] {
  if (!sizes.length) return [];
  const gaps = GAP * (sizes.length - 1);
  const total = sizes.reduce((sum, s) => sum + s.height, 0);
  const scale = Math.min(1, (BOTTOM - TOP - gaps) / total);
  const used = total * scale + gaps;
  let top = Math.min(Math.max(TOP, middle - used / 2), BOTTOM - used);
  return sizes.map((s) => {
    const row = { width: s.width * scale, height: s.height * scale, top };
    top += row.height + GAP;
    return row;
  });
}

/**
 * Lays the selected items out side by side, without covering each other.
 * One top (say a coat) sits in the middle; when a second top such as a shirt or
 * sweater is added, the coat moves to the left and the shirt takes the middle.
 * Trousers go under the middle top and shoes under the trousers, fully visible.
 * `aspects` holds each picture's width ÷ height once known; `canvasAspect` is the
 * preview's width ÷ height. Returns one box per product, in the same order as `products`.
 */
export function outfitFlatLayout(products: Product[], aspects: (number | undefined)[] = [], canvasAspect = 0.9): OutfitBox[] {
  const boxes: OutfitBox[] = new Array(products.length);
  const slots = products.map(flatSlot);
  const aspectOf = (i: number) => (aspects[i] && aspects[i]! > 0 ? aspects[i]! : DEFAULT_ASPECT[slots[i]!]);
  const indexes = (slot: FlatSlot) => slots.map((s, i) => (s === slot ? i : -1)).filter((i) => i >= 0);
  const leftItems: number[] = [];
  const sideItems: number[] = [];
  const center: { i: number; z: number }[] = [];

  const hats = indexes("hat");
  if (hats.length) center.push({ i: hats[0]!, z: 3 });
  sideItems.push(...hats.slice(1));

  const sets = indexes("set");
  const uppers = indexes("upper");
  const cols = sets.length ? SET_COL : COL;
  let upperIndex = -1;
  if (sets.length) {
    // A set is top and trousers in one picture: it takes the middle, a bit larger,
    // and any other top stands beside it on the left.
    upperIndex = sets[0]!;
    center.push({ i: sets[0]!, z: 2 });
    sideItems.push(...sets.slice(1));
    leftItems.push(...uppers);
  } else if (uppers.length) {
    // The middle goes to the innermost piece (a shirt or sweater, the last one picked);
    // outerwear goes to the left.
    const inner = uppers.length === 1 ? uppers[0]! : innermost(uppers.map((i) => products[i]!), uppers);
    upperIndex = inner;
    center.push({ i: inner, z: 2 });
    leftItems.push(...uppers.filter((i) => i !== inner));
  }

  const bottoms = indexes("bottom");
  if (bottoms.length && !sets.length) center.push({ i: bottoms[0]!, z: 1 });
  sideItems.push(...(sets.length ? bottoms : bottoms.slice(1)));

  const shoes = indexes("shoes");
  if (shoes.length) center.push({ i: shoes[0]!, z: 1 });
  sideItems.push(...shoes.slice(1));

  sideItems.push(...indexes("side"));

  const place = (i: number, col: { left: number; width: number }, row: { width: number; height: number; top: number }, zIndex: number, lean: "left" | "center" | "right") => {
    const left = lean === "right" ? col.left + col.width - row.width : lean === "left" ? col.left : col.left + (col.width - row.width) / 2;
    boxes[i] = { left, top: row.top, width: row.width, height: row.height, zIndex, align: "center" };
  };

  const centerRows = column(center.map(({ i }) => fitted(cols.center.width, aspectOf(i), canvasAspect, MAX_HEIGHT[slots[i]!])));
  center.forEach(({ i, z }, k) => place(i, cols.center, centerRows[k]!, z, "center"));

  // Outer layers stand on the left, level with the middle top, leaning towards it.
  const upperBox = upperIndex >= 0 ? boxes[upperIndex] : undefined;
  const leftMiddle = upperBox ? upperBox.top + upperBox.height / 2 : (TOP + BOTTOM) / 2;
  const leftRows = column(leftItems.map((i) => fitted(cols.left.width, aspectOf(i), canvasAspect, MAX_HEIGHT.upper)), leftMiddle);
  leftItems.forEach((i, k) => place(i, cols.left, leftRows[k]!, 1, "right"));

  // Bags and accessories on the right, leaning towards the middle.
  // A set of bags (a backpack with a pouch and a wallet, say) is shown larger than a single bag.
  const sideMax = (i: number) => (BAG_SET_WORDS.test(products[i]!.name) ? MAX_HEIGHT.side + 12 : MAX_HEIGHT.side);
  const sideRows = column(sideItems.map((i) => fitted(cols.right.width, aspectOf(i), canvasAspect, sideMax(i))));
  sideItems.forEach((i, k) => place(i, cols.right, sideRows[k]!, 1, "left"));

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
      size: onlySize(product),
    },
  ];
}

/** A size is filled in by itself only when the product comes in one size; otherwise the shopper picks it. */
function onlySize(product: Product): string | undefined {
  return product.variants.sizes.length === 1 ? product.variants.sizes[0] : undefined;
}

/** How many items of one kind a look may hold: two pieces on top (say a coat and a sweater), one of everything else. */
export const OUTFIT_UPPER_LIMIT = 2;

function limitGroup(product: Product): string {
  const slot = flatSlot(product);
  if (slot !== "side") return slot;
  return `side:${(product.outfit?.category || guessCategory(product)).toLowerCase()}`;
}

/**
 * Adds a product to the look, keeping the limits: at most two tops (outerwear plus
 * a shirt or sweater) and one of every other kind (trousers, shoes, cap, bag...).
 * Instead of refusing, the new pick replaces the one it would clash with, so the
 * layout never breaks. Returns the new selection and the products that were replaced.
 */
export function addToOutfit(
  selections: OutfitSelection[],
  product: Product,
  products: Product[],
  color?: string,
): { selections: OutfitSelection[]; replaced: Product[]; blocked?: string } {
  const next: OutfitSelection = {
    productId: product.id,
    color: color ?? product.variants.colors[0],
    size: onlySize(product),
  };
  if (selections.some((item) => item.productId === product.id)) {
    return { selections: selections.map((item) => (item.productId === product.id ? { ...item, color: next.color } : item)), replaced: [] };
  }
  const byId = new Map(products.map((item) => [item.id, item]));
  const slotOf = (item: OutfitSelection) => { const other = byId.get(item.productId); return other ? flatSlot(other) : "side"; };
  const hasSet = selections.some((item) => slotOf(item) === "set");
  const newSlot = flatSlot(product);

  // A set already has its trousers, so no other trousers go with it.
  if (newSlot === "bottom" && hasSet) {
    return { selections, replaced: [], blocked: "В комплекте уже есть брюки. Чтобы выбрать другие, сначала уберите комплект." };
  }
  // A new set replaces any set, trousers and shirt or sweater; one outer layer may stay.
  if (newSlot === "set") {
    const outer = selections.filter((item) => slotOf(item) === "upper" && isLayer(byId.get(item.productId)!));
    const keepOuter = outer[outer.length - 1];
    const drop = selections.filter((item) => {
      const slot = slotOf(item);
      return slot === "set" || slot === "bottom" || (slot === "upper" && item !== keepOuter);
    });
    return { selections: [...selections.filter((item) => !drop.includes(item)), next], replaced: drop.map((item) => byId.get(item.productId)!) };
  }
  // With a set, only one more top fits.
  if (newSlot === "upper" && hasSet) {
    const drop = selections.filter((item) => slotOf(item) === "upper");
    return { selections: [...selections.filter((item) => !drop.includes(item)), next], replaced: drop.map((item) => byId.get(item.productId)!) };
  }
  const group = limitGroup(product);
  const sameGroup = selections.filter((item) => {
    const other = byId.get(item.productId);
    return other ? limitGroup(other) === group : false;
  });
  const limit = group === "upper" ? OUTFIT_UPPER_LIMIT : 1;
  let drop: OutfitSelection | undefined;
  if (sameGroup.length >= limit) {
    // For tops, swap a coat for a coat and a shirt for a shirt; otherwise the oldest pick goes.
    drop = group === "upper"
      ? sameGroup.find((item) => isLayer(byId.get(item.productId)!) === isLayer(product)) ?? sameGroup[0]
      : sameGroup[0];
  }
  const kept = drop ? selections.filter((item) => item !== drop) : selections;
  return { selections: [...kept, next], replaced: drop ? [byId.get(drop.productId)!] : [] };
}

export function setOutfitColor(selections: OutfitSelection[], productId: string, color: string): OutfitSelection[] {
  return selections.map((item) => (item.productId === productId ? { ...item, color } : item));
}

// Colour names in the catalog are free text in Uzbek, Russian or English ("Qora", "To'q ko'k",
// "Sutrang oq (Ivory White)"). Longest/most specific words first.
const SWATCH_WORDS: [string[], string][] = [
  [["to'q ko'k", "тёмно-син", "темно-син", "navy"], "#1e2a5a"],
  [["to'q kulrang", "тёмно-сер", "темно-сер", "dark gray", "dark grey", "grafit"], "#4b5563"],
  [["och kulrang", "светло-сер", "light gray", "light grey"], "#d1d5db"],
  [["to'q yashil", "тёмно-зел", "темно-зел", "dark green"], "#1f4d2b"],
  [["och yashil", "светло-зел", "light green"], "#8fc38f"],
  [["to'q jigarrang", "kofe", "тёмно-корич", "темно-корич", "dark brown", "coffee"], "#4a2c1a"],
  [["och jigarrang", "светло-корич", "light brown", "camel"], "#b08a62"],
  [["xaki", "хаки", "khaki"], "#8a7f4f"],
  [["bej", "беж", "beige", "qaymoq", "krem", "крем", "cream", "sutrang", "ivory", "молоч"], "#e9dfc8"],
  [["jigarrang", "корич", "brown"], "#7b4a2a"],
  [["kulrang", "сер", "gray", "grey"], "#9ca3af"],
  [["qora", "черн", "чёрн", "black"], "#111111"],
  [["oq", "бел", "white"], "#f7f7f5"],
  [["ko'k", "син", "голуб", "blue", "havorang"], "#2f5fd0"],
  [["qizil", "красн", "red", "bordo", "бордо"], "#b3262d"],
  [["yashil", "зелен", "зелён", "green"], "#2f7d32"],
  [["pushti", "розов", "pink"], "#f2a7bf"],
  [["sariq", "жёлт", "желт", "yellow"], "#e7c22b"],
  [["oltin", "золот", "gold"], "#c9a227"],
  [["binafsha", "фиолет", "purple"], "#6b3fa0"],
];

/**
 * The colours a customer can pick on the outfit page. Entries that only say "other
 * colours too" ("Boshqa ranglarham bor") are notes, not colours, so they're left out.
 */
export function outfitColorOptions(colors: string[]): string[] {
  return colors.filter((color) => colorSwatch(color) || !/boshqa|другие|other|va boshqalar/i.test(color));
}

function normalizeColor(name: string): string {
  return name.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'");
}

function swatchFor(part: string): string | null {
  const text = normalizeColor(part);
  for (const [words, hex] of SWATCH_WORDS) {
    if (words.some((word) => (word === "oq" ? /(^|[^a-z'])oq([^a-z']|$)/.test(text) : text.includes(word)))) return hex;
  }
  return null;
}

/**
 * CSS background for a colour swatch, or null when the name isn't recognised (show the name instead).
 * Two-tone names such as "oq/qora" get a half-and-half swatch.
 */
export function colorSwatch(name: string): string | null {
  // "Kulrang (boshqa ranglari ham mavjud: qora" → "Kulrang": notes in brackets aren't the colour itself.
  const main = name.replace(/\(.*$/, "").replace(/[()]/g, "").trim() || name.replace(/[()]/g, "");
  const parts = main.split(/\/| va | и | and |(?<!о)-/i).map((part) => part.trim()).filter(Boolean);
  const colors = parts.map(swatchFor).filter((hex): hex is string => Boolean(hex));
  if (!colors.length) return null;
  if (colors.length === 1) return colors[0]!;
  return `linear-gradient(135deg, ${colors[0]} 50%, ${colors[1]} 50%)`;
}

/**
 * Sections of the "Образ" page, in the order shoppers see them. Each product lands
 * in one section by its outfit_category (or the name-based guess for legacy items).
 */
export type OutfitSectionKey = "outerwear" | "bottoms" | "sets" | "shoes" | "tops" | "extras";

export const OUTFIT_SECTIONS: { key: OutfitSectionKey; title: string }[] = [
  { key: "outerwear", title: "Верхняя одежда" },
  { key: "bottoms", title: "Брюки и джинсы" },
  { key: "sets", title: "Комплекты: верх и брюки" },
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
  if (isOutfitSet(product)) return "sets";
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

/**
 * Items for the look price check (quote_outfit). The price doesn't depend on the size, but the server refuses an item
 * of a product with its own size list until a size from that list is given. So while the shopper hasn't picked one yet,
 * the check uses the product's first size, and the first color when none is set, to show the real look discount early.
 * The cart still takes the shopper's own picks.
 */
export function outfitQuoteItems(
  selected: { selection: { productId: string; color?: string; size?: string }; product: { variants: { sizes: string[]; colors: string[] } } }[],
): { productId: string; color?: string; size?: string; quantity: number }[] {
  return selected.map(({ selection, product }) => {
    const ownSizes = product.variants.sizes.map((s) => s.trim()).filter(Boolean);
    const size = selection.size && (!ownSizes.length || ownSizes.includes(selection.size)) ? selection.size : ownSizes[0] ?? selection.size;
    const color = selection.color || product.variants.colors[0];
    return { productId: selection.productId, color, size, quantity: 1 };
  });
}
