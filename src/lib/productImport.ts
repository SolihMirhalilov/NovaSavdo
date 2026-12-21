/**
 * Validates the products.json manifest of a product-import ZIP.
 * Format: { "products": [ { sku, name_ru, category, price, images: ["img/a.jpg"], ... } ] }
 */

export interface ImportProduct {
  sku: string;
  name_ru: string;
  name_uz: string | null;
  description_ru: string;
  description_uz: string | null;
  category: string;
  price: number;
  old_price: number | null;
  colors: string[];
  sizes: string[];
  stock: number;
  outfit_category: string | null;
  images: string[];
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strList = (v: unknown) =>
  Array.isArray(v) ? v.map(str).filter(Boolean) : typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : [];
const num = (v: unknown) => {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/\s/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

/** File name without folders, so "Nova Savdo foto/a.jpg" (a Google Drive folder ZIP) matches "a.jpg". */
export const baseName = (path: string) => path.split("/").pop() || path;

/**
 * `files` holds the available image names (full paths and/or base names). A listed image that is missing
 * is dropped with a warning; the product itself is still imported.
 */
export function parseManifest(json: unknown, files: Set<string>, categorySlugs: Set<string>) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const products: ImportProduct[] = [];
  const list = (json as { products?: unknown })?.products;
  if (!Array.isArray(list)) return { products, warnings, errors: ["products.json ichida \"products\" ro'yxati yo'q"] };
  const seen = new Set<string>();
  list.forEach((raw, i) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    const sku = str(r.sku);
    const tag = `#${i + 1}${sku ? ` (${sku})` : ""}`;
    const name_uz = str(r.name_uz) || null;
    const name_ru = str(r.name_ru) || name_uz || "";
    const category = str(r.category);
    const price = num(r.price);
    const oldPrice = num(r.old_price);
    const listed = strList(r.images);
    const images = listed.filter((p) => files.has(p) || files.has(baseName(p)));
    const problems: string[] = [];
    if (!sku) problems.push("SKU yo'q");
    else if (seen.has(sku)) problems.push("SKU takrorlangan");
    if (!name_ru) problems.push("nomi yo'q");
    if (!(price > 0)) problems.push("narx noto'g'ri");
    if (!categorySlugs.has(category)) problems.push(`kategoriya topilmadi: "${category}"`);
    if (problems.length) {
      errors.push(`${tag}: ${problems.join("; ")}`);
      return;
    }
    seen.add(sku);
    const missing = listed.filter((p) => !images.includes(p));
    if (missing.length) warnings.push(`${tag}: rasm topilmadi: ${missing.join(", ")}`);
    const stock = num(r.stock);
    products.push({
      sku,
      name_ru,
      name_uz,
      description_ru: str(r.description_ru) || str(r.description_uz),
      description_uz: str(r.description_uz) || null,
      category,
      price,
      old_price: oldPrice > price ? oldPrice : null,
      colors: strList(r.colors),
      sizes: strList(r.sizes),
      stock: stock > 0 ? Math.floor(stock) : 0,
      outfit_category: str(r.outfit_category) || null,
      images,
    });
  });
  return { products, errors, warnings };
}

export function imageMime(path: string) {
  const p = path.toLowerCase();
  if (p.endsWith(".png")) return "image/png";
  if (p.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

/** RFC 4180 CSV → rows of strings (handles quotes, "" escapes, CRLF, BOM, ; or , delimiter). */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, "");
  const firstLine = t.split(/\r?\n/, 1)[0] ?? "";
  const delim = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

/**
 * products.csv (first row = column names, same names as products.json fields) → manifest object.
 * images: separated by spaces or ";". colors/sizes: separated by ",". Rows with import = "Yo'q"/"no"/"0" are left out.
 */
export function csvToManifest(text: string) {
  const [head = [], ...rows] = parseCsv(text);
  const cols = head.map((h) => h.trim().toLowerCase());
  const products = rows
    .map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? "").trim()])))
    .filter((o) => !/^(yo'?q|no|0|false)$/i.test(o.import ?? ""))
    .map((o) => ({ ...o, images: (o.images ?? "").split(/[\s;]+/).filter(Boolean) }));
  return { products };
}

/** One row of the outfit PNG manifest (obraz-png.csv): which Telegram photo numbers belong to which product. */
export interface OutfitPngRow {
  sku: string;
  outfit_category: string;
  /** "set" = top and bottom sold together (uses the whole photo_N_komplekt.png), "item" = one piece of clothing. */
  type: "item" | "set";
  photos: number[];
  /** Optional: one of the product's colors. The PNG is then saved for that color only; other colors keep theirs. */
  color?: string;
}

export function parseOutfitCsv(text: string): OutfitPngRow[] {
  const [head = [], ...rows] = parseCsv(text);
  const cols = head.map((h) => h.trim().toLowerCase());
  return rows
    .map((r) => Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? "").trim()])))
    .filter((o) => o.sku)
    .map((o) => ({
      sku: o.sku!,
      outfit_category: o.outfit_category ?? "",
      type: o.type === "set" ? ("set" as const) : ("item" as const),
      photos: (o.photos ?? "").split(/[\s;,]+/).map(Number).filter((n) => Number.isInteger(n) && n > 0),
      ...(o.color ? { color: o.color } : {}),
    }));
}

export interface OutfitPngFiles { single?: string; komplekt?: string; verh?: string; niz?: string }

/**
 * Indexes cut-out PNGs by Telegram photo number: photo_123@date.png (one item),
 * photo_123_komplekt.png / _verh.png / _niz.png (a set and its halves). Flat-lay
 * layouts in an "obrazy" folder are left out, since they hold several items at once.
 */
export function indexOutfitPngs(paths: Iterable<string>): Map<number, OutfitPngFiles> {
  const index = new Map<number, OutfitPngFiles>();
  for (const path of paths) {
    if (!/\.png$/i.test(path) || /(^|\/)obrazy\//i.test(path) || path.startsWith("__MACOSX")) continue;
    const name = baseName(path);
    const m = name.match(/^photo_(\d+)/i);
    if (!m) continue;
    const n = Number(m[1]);
    const kind = (name.match(/_(komplekt|verh|niz)(?=[._@])/i)?.[1]?.toLowerCase() ?? "single") as keyof OutfitPngFiles;
    const entry = index.get(n) ?? {};
    if (!entry[kind]) entry[kind] = path;
    index.set(n, entry);
  }
  return index;
}

/** The PNG to use for a product: first photo that has the preferred kind, then fallbacks. */
export function pickOutfitPng(row: OutfitPngRow, index: Map<number, OutfitPngFiles>): string | undefined {
  const order: (keyof OutfitPngFiles)[] =
    row.type === "set" ? ["komplekt", "single"]
    : row.outfit_category === "bottoms" ? ["single", "niz"]
    : ["outerwear", "tops"].includes(row.outfit_category) ? ["single", "verh"]
    : ["single"];
  for (const kind of order) {
    for (const n of row.photos) {
      const path = index.get(n)?.[kind];
      if (path) return path;
    }
  }
  return undefined;
}
