/**
 * Pure helpers for the seller tools (db/seller-tools.sql): mini stock, the paid mark, bulk import, trial report.
 * No network here, so everything is covered by src/test/sellerTools.test.ts.
 */
import { unzip } from "@/lib/zip";

// ---------------------------------------------------------------- stock

/** Reasons a seller can pick for «+» / «−». Sign: +1 adds to stock, -1 takes away. */
export const STOCK_REASONS = [
  { key: "incoming", label: "Приход", sign: 1 },
  { key: "return", label: "Возврат", sign: 1 },
  { key: "sale_shop", label: "Продажа в своём магазине", sign: -1 },
  { key: "sale_instagram", label: "Продажа в Instagram", sign: -1 },
  { key: "write_off", label: "Списание (брак, потеря)", sign: -1 },
] as const;
export type StockReason = (typeof STOCK_REASONS)[number]["key"];

const MOVE_LABELS: Record<string, string> = {
  incoming: "Приход",
  return: "Возврат",
  sale_shop: "Продажа в магазине",
  sale_instagram: "Продажа в Instagram",
  write_off: "Списание",
  count: "Пересчёт",
  order: "Заказ на сайте",
  order_cancel: "Отмена заказа",
  order_reopen: "Заказ снова открыт",
};
export const moveLabel = (reason: string) => MOVE_LABELS[reason] ?? reason;

/** Reasons that fit the button pressed: «+» offers arrivals and returns, «−» sales and write-offs. */
export const reasonsFor = (sign: 1 | -1) => STOCK_REASONS.filter((r) => r.sign === sign);

export interface StockOption {
  size: string | null;
  color: string | null;
}

/** Every size × colour the product offers; one empty option when it has neither. */
export function stockOptions(sizes: string[] | null, colors: string[] | null): StockOption[] {
  const s = (sizes ?? []).map((x) => x.trim()).filter(Boolean);
  const c = (colors ?? []).map((x) => x.trim()).filter(Boolean);
  const ss: (string | null)[] = s.length ? [...new Set(s)] : [null];
  const cc: (string | null)[] = c.length ? [...new Set(c)] : [null];
  return ss.flatMap((size) => cc.map((color) => ({ size, color })));
}

export const optionKey = (o: StockOption) => `${o.size ?? ""}|${o.color ?? ""}`;
export const optionLabel = (o: StockOption) =>
  [o.size, o.color].filter(Boolean).join(" · ") || "Без размера";

/** True when the count is at or under the shop's threshold (a threshold of 0 warns only when sold out). */
export const isLowStock = (quantity: number, threshold: number) =>
  quantity <= Math.max(0, threshold);

/** A quantity typed for «+»/«−»: whole number 1…10 000, or null. */
export function parseMoveQty(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 10_000 ? n : null;
}

/** Readable text for errors of the seller tools functions. */
export function toolsError(message: string): string {
  if (message.includes("negative_stock")) return "Столько нет на складе.";
  if (message.includes("invalid_size")) return "У товара нет такого размера.";
  if (message.includes("invalid_color")) return "У товара нет такого цвета.";
  if (message.includes("invalid_direction"))
    return "Причина не подходит: приход только добавляет, продажа только убирает.";
  if (message.includes("invalid_quantity")) return "Количество должно быть от 1 до 10 000.";
  if (message.includes("invalid_method")) return "Выберите, как оплатили.";
  if (message.includes("part_cancelled")) return "Заказ отменён.";
  if (message.includes("too_many_rows")) return "За один раз можно загрузить до 300 строк.";
  if (message.includes("forbidden") || message.includes("row-level security"))
    return "Нет доступа.";
  return message;
}

// ---------------------------------------------------------------- trial and money

/** The shop is in its free months today (commission_free_until is today or later). */
export function inTrial(
  s: { commission_free_until: string | null },
  today: string = new Date().toISOString().slice(0, 10),
): boolean {
  return !!s.commission_free_until && s.commission_free_until >= today;
}

/**
 * The «Деньги» page is for outside shops after the trial. In the trial a shop takes payment itself
 * (Payme, Click), and the platform's own shops are not paid out at all.
 */
export const showMoneyPage = (
  s: { is_own: boolean; commission_free_until: string | null },
  today?: string,
) => !s.is_own && !inTrial(s, today);

/** Whole days from today to the end of the trial (0 on the last day or after). */
export function trialDaysLeft(
  until: string | null,
  today: string = new Date().toISOString().slice(0, 10),
): number | null {
  if (!until) return null;
  const d = (Date.parse(`${until}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  return Number.isFinite(d) ? Math.max(0, Math.round(d)) : null;
}

export const PAY_METHODS = [
  { key: "payme", label: "Payme" },
  { key: "click", label: "Click" },
  { key: "cash", label: "Наличные" },
  { key: "card", label: "Перевод на карту" },
  { key: "transfer", label: "Банковский перевод" },
  { key: "other", label: "Другое" },
] as const;
export const payMethodLabel = (k: string | null) =>
  PAY_METHODS.find((m) => m.key === k)?.label ?? k ?? "";

// ---------------------------------------------------------------- import

export interface ImportRow {
  name: string;
  price: string;
  old_price?: string;
  category?: string;
  sizes: string[];
  colors: string[];
  stock?: string;
  description?: string;
  images: string[];
  sku?: string;
  instagram?: string;
}

/** Column names a seller may use in the table (Russian, Uzbek, English), lower case. */
const HEADERS: Record<keyof ImportRow, string[]> = {
  name: ["название", "наименование", "товар", "nomi", "mahsulot", "name", "title"],
  price: ["цена", "narxi", "narx", "price"],
  old_price: ["старая цена", "цена до скидки", "eski narx", "old price", "old_price"],
  category: ["категория", "kategoriya", "category"],
  sizes: ["размеры", "размер", "o'lcham", "o‘lcham", "olcham", "razmer", "sizes", "size"],
  colors: ["цвета", "цвет", "rang", "ranglar", "colors", "color"],
  stock: ["остаток", "количество", "кол-во", "soni", "qoldiq", "stock", "qty", "quantity"],
  description: ["описание", "tavsif", "description"],
  images: ["фото", "фотографии", "ссылки на фото", "rasm", "rasmlar", "images", "photos", "photo"],
  sku: ["артикул", "artikul", "sku"],
  instagram: ["instagram", "инстаграм", "ссылка instagram", "пост"],
};

const splitList = (v: string) =>
  v
    .split(/[,;\n|]+/)
    .map((x) => x.trim())
    .filter(Boolean);

/** Turn table rows (first row = headers) into import rows. Unknown columns are ignored. */
export function rowsFromTable(table: string[][]): { rows: ImportRow[]; missing: string[] } {
  const [head, ...body] = table;
  if (!head) return { rows: [], missing: ["Название", "Цена"] };
  const idx: Partial<Record<keyof ImportRow, number>> = {};
  head.forEach((h, i) => {
    const k = h.trim().toLowerCase().replace(/\s+/g, " ");
    for (const [field, names] of Object.entries(HEADERS) as [keyof ImportRow, string[]][]) {
      if (idx[field] === undefined && names.includes(k)) idx[field] = i;
    }
  });
  const missing = [
    idx.name === undefined && idx.instagram === undefined ? "Название" : null,
    idx.price === undefined && idx.instagram === undefined ? "Цена" : null,
  ].filter((x): x is string => !!x);
  const cell = (r: string[], f: keyof ImportRow) =>
    idx[f] === undefined ? "" : (r[idx[f]!] ?? "").trim();
  const rows = body
    .filter((r) => r.some((c) => c.trim()))
    .map((r) => ({
      name: cell(r, "name"),
      price: cell(r, "price"),
      old_price: cell(r, "old_price") || undefined,
      category: cell(r, "category") || undefined,
      sizes: splitList(cell(r, "sizes")),
      colors: splitList(cell(r, "colors")),
      stock: cell(r, "stock") || undefined,
      description: cell(r, "description") || undefined,
      images: splitList(cell(r, "images").replace(/\s+/g, "\n")).filter((u) =>
        /^https:\/\//i.test(u),
      ),
      sku: cell(r, "sku") || undefined,
      instagram: normalizeInstagram(cell(r, "instagram")) ?? undefined,
    }));
  return { rows, missing };
}

/** CSV (comma or semicolon, as Excel saves it) into rows of cells. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep =
    (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0)
      ? ";"
      : firstLine.includes("\t") && !firstLine.includes(",")
        ? "\t"
        : ",";
  const out: string[][] = [];
  let row: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cur);
      cur = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cur);
      out.push(row);
      row = [];
      cur = "";
    } else cur += ch;
  }
  if (cur || row.length) {
    row.push(cur);
    out.push(row);
  }
  return out;
}

const unxml = (s: string) =>
  s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");

const textOf = (xml: string) =>
  [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unxml(m[1]!)).join("");

const colIndex = (ref: string) => {
  const letters = ref.replace(/\d+$/, "").toUpperCase();
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

/** The first sheet of an .xlsx file as rows of text (no formulas are evaluated; cached values are used). */
export async function readXlsx(buf: Uint8Array): Promise<string[][]> {
  const files = await unzip(buf);
  const dec = new TextDecoder();
  const get = (name: string) => {
    const f = files.get(name);
    return f ? dec.decode(f) : null;
  };
  const shared = [...(get("xl/sharedStrings.xml") ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(
    (m) => textOf(m[1]!),
  );
  // the first sheet in workbook order
  const wb = get("xl/workbook.xml") ?? "";
  const rels = get("xl/_rels/workbook.xml.rels") ?? "";
  const firstId = wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/)?.[1];
  const target = firstId
    ? (rels.match(new RegExp(`<Relationship\\b[^>]*Id="${firstId}"[^>]*Target="([^"]+)"`))?.[1] ??
      rels.match(new RegExp(`<Relationship\\b[^>]*Target="([^"]+)"[^>]*Id="${firstId}"`))?.[1])
    : undefined;
  const path = target
    ? target.startsWith("/")
      ? target.slice(1)
      : `xl/${target}`
    : "xl/worksheets/sheet1.xml";
  const sheet = get(path) ?? get("xl/worksheets/sheet1.xml");
  if (!sheet) throw new Error("В файле нет листа с таблицей");
  const out: string[][] = [];
  for (const rm of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row: string[] = [];
    for (const cm of rm[1]!.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cm[1]!;
      const inner = cm[2] ?? "";
      const ref = attrs.match(/\br="([A-Z]+\d+)"/)?.[1];
      const type = attrs.match(/\bt="([^"]+)"/)?.[1];
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let val = "";
      if (type === "s") val = shared[Number(v)] ?? "";
      else if (type === "inlineStr") val = textOf(inner);
      else if (v !== undefined) val = unxml(v);
      const at = ref ? colIndex(ref) : row.length;
      while (row.length < at) row.push("");
      row[at] = val;
    }
    out.push(row);
  }
  return out;
}

/** One Instagram post or reel link in a standard form, or null. */
export function normalizeInstagram(text: string): string | null {
  const m = text
    .trim()
    .match(
      /^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/(?:[A-Za-z0-9_.]+\/)?(p|reel|tv)\/([A-Za-z0-9_-]{4,40})/i,
    );
  return m ? `https://www.instagram.com/${m[1]!.toLowerCase()}/${m[2]}/` : null;
}

/** All Instagram post links in a pasted text, without repeats. */
export function instagramLinks(text: string): string[] {
  const found = text
    .split(/[\s,;]+/)
    .map(normalizeInstagram)
    .filter((x): x is string => !!x);
  return [...new Set(found)];
}

/** A template the seller can open in Excel (semicolon CSV, UTF-8 with BOM so Cyrillic shows). */
export const IMPORT_TEMPLATE =
  "\uFEFFНазвание;Цена;Старая цена;Категория;Размеры;Цвета;Остаток;Описание;Фото;Артикул\n" +
  "Куртка зимняя;450000;520000;;M, L, XL;Чёрный, Бежевый;6;Тёплая куртка на синтепоне;https://…/1.jpg https://…/2.jpg;\n";

/**
 * The Telegram bot that posts shops' orders to their groups (without «@»), picked by the owner on 30 Dec.
 * The bot patch in bots/nuqta-tg-bot must run on the worker that serves this bot.
 * Empty: the admin shows only the command to send instead of a ready «startgroup» link.
 */
export const SELLER_ALERT_BOT = "nuqtamarket_bot";

/** The command the owner sends in a shop's Telegram group to connect it. */
export function telegramGroupCommand(code: string, bot: string = SELLER_ALERT_BOT): string {
  const b = bot.replace(/^@/, "").trim();
  return /^[A-Za-z0-9_]{5,32}$/.test(b) ? `/start@${b} seller_${code}` : `/start seller_${code}`;
}

/** A t.me link that adds the bot to a group of the owner's choice with the shop's one-time code, or null when no bot is set. */
export function telegramGroupLink(code: string, bot: string = SELLER_ALERT_BOT): string | null {
  const b = bot.replace(/^@/, "").trim();
  return /^[A-Za-z0-9_]{5,32}$/.test(b) && /^[a-f0-9]{16}$/.test(code)
    ? `https://t.me/${b}?startgroup=seller_${code}`
    : null;
}
