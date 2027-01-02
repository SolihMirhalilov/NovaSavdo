import type { Category, Product } from "./types";

export type SortKey = "relevance" | "price_asc" | "price_desc" | "popular" | "newest";
export interface SearchFilters {
  q?: string;
  categoryIds?: string[];
  brands?: string[];
  sizes?: string[];
  colors?: string[];
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: SortKey;
}

const norm = (s: string) => s.toLowerCase().replace(/[ʻʼ’‘`']/g, "'").trim();

// Shoppers type in Russian or Uzbek, in Cyrillic or Latin, whatever the site language is.
// Both sides are brought to one rough Latin spelling, so «куртка» finds «kurtka» and the other way round.
const CYR: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ғ: "g'", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", қ: "q",
  л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ў: "o'", ф: "f", х: "x", ҳ: "h", ц: "ts",
  ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "i", ь: "", э: "e", ю: "yu", я: "ya",
};
export function latinKey(s: string): string {
  let out = "";
  for (const ch of norm(s)) out += CYR[ch] ?? ch;
  // Spellings that differ between Russian-style and Uzbek Latin: kh/h/x, ts/s, yo/e.
  return out.replace(/kh/g, "x").replace(/h/g, "x").replace(/ts/g, "s").replace(/c/g, "s").replace(/yo/g, "e").replace(/'/g, "");
}

/** Relevance score across name, SKU, barcode, brand, category and description. 0 = no match. */
export function scoreProduct(p: Product, q: string, categories: Category[]): number {
  const query = norm(q);
  if (!query) return 1;
  const cat = categories.find((c) => c.id === p.categoryId)?.name ?? "";
  let score = 0;
  const key = latinKey(query);
  if (key.length >= 2) {
    // The name in every language and either alphabet; weaker than a hit in the shown name.
    if (latinKey(p.allNames ?? p.name).includes(key)) score += 20;
    else if (latinKey(cat).includes(key)) score += 10;
  }
  if (norm(p.sku) === query || p.barcode === query) score += 100;
  if (norm(p.name).startsWith(query)) score += 40;
  if (norm(p.name).includes(query)) score += 30;
  if (norm(p.sku).includes(query)) score += 25;
  if (p.barcode.includes(query)) score += 25;
  if (norm(p.brand).includes(query)) score += 20;
  if (norm(cat).includes(query)) score += 15;
  if (norm(p.description).includes(query)) score += 5;
  return score;
}

/** Collect a category and all nested descendants. */
export function descendantIds(rootId: string, categories: Category[]): string[] {
  const out = [rootId];
  for (const c of categories) if (c.parentId === rootId) out.push(...descendantIds(c.id, categories));
  return out;
}

export function searchProducts(products: Product[], categories: Category[], f: SearchFilters): Product[] {
  const catSet = f.categoryIds?.length ? new Set(f.categoryIds.flatMap((id) => descendantIds(id, categories))) : null;
  const scored = products
    .filter((p) => p.isActive)
    .map((p) => ({ p, s: scoreProduct(p, f.q ?? "", categories) }))
    .filter(({ p, s }) => {
      if (s === 0) return false;
      if (catSet && !catSet.has(p.categoryId)) return false;
      if (f.brands?.length && !f.brands.includes(p.brand)) return false;
      if (f.sizes?.length && !p.variants.sizes.some((x) => f.sizes!.includes(x))) return false;
      if (f.colors?.length && !p.variants.colors.some((x) => f.colors!.includes(x))) return false;
      if (f.minPrice != null && p.price < f.minPrice) return false;
      if (f.maxPrice != null && p.price > f.maxPrice) return false;
      if (f.inStock && p.stock <= 0) return false;
      return true;
    });
  const sort = f.sort ?? "relevance";
  scored.sort((a, b) => {
    switch (sort) {
      case "price_asc": return a.p.price - b.p.price;
      case "price_desc": return b.p.price - a.p.price;
      case "popular": return b.p.popularity - a.p.popularity;
      case "newest": return b.p.createdAt.localeCompare(a.p.createdAt);
      default: return b.s - a.s || b.p.popularity - a.p.popularity;
    }
  });
  return scored.map((x) => x.p);
}
