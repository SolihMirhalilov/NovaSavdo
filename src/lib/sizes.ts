import type { Category, Product } from "./types";
import { flatSlot } from "./outfit";
import { productGender, type LookGender } from "./lookGenerator";

/**
 * Sizes for clothes and shoes. A product's own size list (admin "O'lchamlar") wins.
 * When it has none, which is true for most Telegram imports, the shopper still picks
 * their usual size from a standard list, and the manager checks it on the call.
 * Bags, caps, gadgets and home goods have no size.
 */
export type SizeKind = "top" | "bottom" | "shoes";

/** The shopper's own sizes, kept on this device and filled in wherever they fit. */
export type MySizes = Partial<Record<SizeKind, string>>;

export interface SizeOptions {
  kind: SizeKind;
  sizes: string[];
  /** True when the list comes from the product itself, false for the standard list. */
  fromShop: boolean;
  /** Children's clothes go by height in cm. */
  byHeight: boolean;
  gender: LookGender;
  /** A non-clothing product with its own size list (a belt, a ring): "My sizes" don't apply. */
  generic?: boolean;
}

export const LETTER_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
export const KIDS_HEIGHTS = [
  "92",
  "98",
  "104",
  "110",
  "116",
  "122",
  "128",
  "134",
  "140",
  "146",
  "152",
  "158",
];
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
export const SHOE_SIZES: Record<LookGender, string[]> = {
  men: range(39, 46),
  women: range(35, 41),
  unisex: range(35, 46),
  kids: range(25, 37),
};
/** What "My sizes" offers: adult letters and adult shoes. */
export const MY_SIZE_CHOICES: Record<SizeKind, string[]> = {
  top: LETTER_SIZES,
  bottom: LETTER_SIZES,
  shoes: range(35, 46),
};

const CLOTHING_ROOTS = new Set(["men", "women", "kids"]);

function rootSlug(categoryId: string, categories: Category[]): string {
  const byId = new Map(categories.map((c) => [c.id, c]));
  let current = byId.get(categoryId);
  for (let guard = 0; current?.parentId && guard < 10; guard++)
    current = byId.get(current.parentId) ?? current;
  return current?.slug ?? "";
}

/** Which size the product needs: a top (also sets), trousers, shoes, or none. */
export function sizeKind(product: Product, categories: Category[]): SizeKind | null {
  // Without an outfit category set in admin, the kind is guessed from the name; only trust
  // that guess for clothing sections, so a "shim" word in a gadget name asks for no size.
  if (!product.outfit?.category?.trim()) {
    const root = rootSlug(product.categoryId, categories);
    if (root && !CLOTHING_ROOTS.has(root)) return null;
  }
  const slot = flatSlot(product);
  if (slot === "upper" || slot === "set") return "top";
  if (slot === "bottom") return "bottom";
  if (slot === "shoes") return "shoes";
  return null;
}

export function sizeOptions(product: Product, categories: Category[]): SizeOptions | null {
  const own = product.variants.sizes.map((s) => s.trim()).filter(Boolean);
  const kind = sizeKind(product, categories);
  if (!kind) {
    // A product with its own sizes always lets the shopper pick one, whatever it is.
    return own.length > 1
      ? {
          kind: "top",
          sizes: own,
          fromShop: true,
          byHeight: false,
          gender: "unisex",
          generic: true,
        }
      : null;
  }
  const gender = productGender(product, categories);
  if (own.length) return { kind, sizes: own, fromShop: true, byHeight: false, gender };
  if (kind === "shoes")
    return { kind, sizes: SHOE_SIZES[gender], fromShop: false, byHeight: false, gender };
  if (gender === "kids")
    return { kind, sizes: KIDS_HEIGHTS, fromShop: false, byHeight: true, gender };
  return { kind, sizes: LETTER_SIZES, fromShop: false, byHeight: false, gender };
}

/** One spelling for the same letter size, so "2XL" from one list finds "XXL" on another. */
export function sameSize(a: string, b: string): boolean {
  const norm = (v: string) =>
    v
      .trim()
      .toUpperCase()
      .replace(/^2XL$/, "XXL")
      .replace(/^XXXL$/, "3XL")
      .replace(/^4XL$/, "XXXXL");
  return norm(a) === norm(b);
}

/** The product's own spelling of a size, if the product has that size. */
function findSize(list: string[], size: string): string | undefined {
  return list.find((v) => sameSize(v, size));
}

/** The size to start with: the shopper's own size when the product has it, or the only size there is. */
export function pickSize(
  options: SizeOptions | null,
  mine: MySizes | undefined,
): string | undefined {
  if (!options) return undefined;
  const own = options.generic ? undefined : mine?.[options.kind];
  const match = own ? findSize(options.sizes, own) : undefined;
  if (match) return match;
  if (options.fromShop && options.sizes.length === 1) return options.sizes[0];
  return undefined;
}

/** A chosen size that still fits the product's list, or the starting size. */
export function resolveSize(
  options: SizeOptions | null,
  chosen: string | undefined,
  mine: MySizes | undefined,
): string | undefined {
  if (!options) return chosen;
  if (chosen && options.sizes.includes(chosen)) return chosen;
  return pickSize(options, mine);
}

/** Whether a product picked with this size can go to an order: clothes and shoes need one. */
export function sizeMissing(options: SizeOptions | null, size: string | undefined): boolean {
  return Boolean(options) && !size;
}

/** A size worth remembering as "mine": adult sizes from the standard lists only. */
export function rememberable(options: SizeOptions | null, size: string): boolean {
  return Boolean(
    options &&
    !options.generic &&
    !options.byHeight &&
    options.gender !== "kids" &&
    findSize(MY_SIZE_CHOICES[options.kind], size),
  );
}

/** A size that is on the product's list, or nothing (a size from an older list doesn't count). */
export function validSize(
  options: SizeOptions | null,
  size: string | undefined,
): string | undefined {
  if (!options) return size;
  return size && options.sizes.includes(size) ? size : undefined;
}

/** Cart lines for clothes and shoes that still have no size. */
export function linesWithoutSize<T extends { product: Product; size?: string }>(
  lines: T[],
  categories: Category[],
): T[] {
  return lines.filter((l) => {
    const options = sizeOptions(l.product, categories);
    return sizeMissing(options, validSize(options, l.size));
  });
}

/**
 * The size to send when only the look's price is asked for. The discount check refuses a
 * product that has its own size list unless one of those sizes is sent, but the price
 * doesn't depend on the size, so before the shopper picks one any size on the list will do.
 * The size itself is still checked when the look goes to the cart.
 */
export function quoteSize(product: Product, size: string | undefined): string | undefined {
  const own = product.variants?.sizes ?? [];
  if (!own.length) return size;
  return (size && findSize(own, size)) || own[0];
}

/** The same for colour: a colour the product no longer has (an old link, a changed card) falls back to its first one. */
export function quoteColor(product: Product, color: string | undefined): string | undefined {
  const own = product.variants?.colors ?? [];
  if (!own.length) return color;
  return color && own.includes(color) ? color : own[0];
}
