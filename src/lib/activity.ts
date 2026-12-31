/** Labels and text for the admin's "who did what" journal (table activity_log, db/activity-log.sql). */

export const ENTITY_LABEL: Record<string, string> = {
  products: "Mahsulot",
  inventory: "Ombor qoldig'i",
  product_variants: "Variant (o'lcham/rang)",
  sellers: "Do'kon",
  seller_members: "Do'kon a'zosi",
  seller_orders: "Do'kon buyurtmasi",
  seller_payouts: "To'lov",
  seller_discounts: "Chegirma",
  seller_promo_codes: "Promokod",
};

export const ACTION_LABEL: Record<string, string> = {
  insert: "qo'shdi",
  update: "o'zgartirdi",
  delete: "o'chirdi",
};

export const KIND_LABEL: Record<string, string> = {
  admin: "Admin",
  seller: "Sotuvchi",
  bot: "Bot",
  system: "Tizim",
};

/** Field names a person reads, for the fields that change most often. */
const FIELD_LABEL: Record<string, string> = {
  price: "narx",
  old_price: "eski narx",
  quantity: "qoldiq",
  stock: "qoldiq",
  is_active: "ko'rinadi",
  name_ru: "nomi (ru)",
  name_uz: "nomi (uz)",
  name_en: "nomi (en)",
  description_ru: "tavsif (ru)",
  description_uz: "tavsif (uz)",
  description_en: "tavsif (en)",
  status: "holat",
  sizes: "o'lchamlar",
  colors: "ranglar",
  category_id: "kategoriya",
  seller_id: "do'kon",
  commission_percent: "komissiya %",
  sku: "artikul",
  barcode: "shtrixkod",
};

export const fieldLabel = (key: string) => FIELD_LABEL[key] ?? key;

const LONG = 60;
function show(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "ha" : "yo'q";
  const text = Array.isArray(value) ? value.join(", ") : typeof value === "object" ? JSON.stringify(value) : String(value);
  return text.length > LONG ? `${text.slice(0, LONG)}…` : text;
}

/** One line per changed field: "narx: 120000 → 99000". For a new or deleted row, the main fields only. */
export function changeLines(action: string, changes: unknown): string[] {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return [];
  const entries = Object.entries(changes as Record<string, unknown>);
  if (action === "update") {
    return entries
      .filter(([, v]) => Array.isArray(v) && v.length === 2)
      .map(([k, v]) => {
        const [before, after] = v as [unknown, unknown];
        return `${fieldLabel(k)}: ${show(before)} → ${show(after)}`;
      });
  }
  return entries
    .filter(([k]) => k in FIELD_LABEL)
    .map(([k, v]) => `${fieldLabel(k)}: ${show(v)}`);
}
