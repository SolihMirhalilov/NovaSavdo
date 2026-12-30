import { supabase } from "@/integrations/supabase/client";
import type { Product } from "@/lib/types";

/**
 * Shop promo codes and look discounts (db/seller-promo.sql). The server's place_order_v2 applies them and
 * its total wins; what is here only checks a code and shows the shopper what it should save.
 */

export interface PromoCheck {
  sellerId: string;
  sellerName: string;
  sellerSlug: string;
  percent: number;
}

/** Codes are stored upper case, 4–20 latin letters and digits. */
export function normalizePromoCode(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase().slice(0, 20);
}

export function isPromoCodeShape(code: string): boolean {
  return /^[A-Z0-9]{4,20}$/.test(code);
}

type Rpc = <T>(
  fn: string,
  args: Record<string, unknown>,
) => Promise<{ data: T | null; error: { message: string; code?: string } | null }>;
const rpc = () => supabase.rpc.bind(supabase) as unknown as Rpc;

/** Does this code work today? null when it doesn't (or the shop discounts are not set up yet). */
export async function checkPromoCode(raw: string): Promise<PromoCheck | null> {
  const code = normalizePromoCode(raw);
  if (!isPromoCodeShape(code)) return null;
  const { data, error } = await rpc()<
    { seller_id: string; seller_name: string; seller_slug: string; percent: number }[]
  >("check_promo_code", { _code: code });
  const row = !error && Array.isArray(data) ? data[0] : undefined;
  if (!row) return null;
  return {
    sellerId: row.seller_id,
    sellerName: row.seller_name,
    sellerSlug: row.seller_slug,
    percent: Number(row.percent),
  };
}

/** Same rounding as the server: round(price * (100 - X) / 100.0). */
export function promoUnitPrice(originalPrice: number, percent: number): number {
  return Math.round((originalPrice * (100 - percent)) / 100);
}

export interface PromoLine {
  product: Pick<Product, "id" | "price" | "sellerId">;
  quantity: number;
  unitPrice?: number;
  originalUnitPrice?: number;
}

/**
 * What the code should save on this cart: the shop's lines only, and only where the code beats the price the
 * line already has (discounts never add up). 0 when the cart has nothing from that shop.
 */
export function promoSaving(
  lines: PromoLine[],
  promo: Pick<PromoCheck, "sellerId" | "percent">,
): number {
  let saving = 0;
  for (const l of lines) {
    if (l.product.sellerId !== promo.sellerId) continue;
    const now = l.unitPrice ?? l.product.price;
    const base = l.originalUnitPrice ?? l.product.price;
    const withCode = promoUnitPrice(base, promo.percent);
    if (withCode < now) saving += (now - withCode) * l.quantity;
  }
  return saving;
}

export function cartHasShop(lines: PromoLine[], sellerId: string): boolean {
  return lines.some((l) => l.product.sellerId === sellerId);
}

/** The database does not have place_order_v2 yet (db/seller-promo.sql not run). */
export function isMissingFunction(
  error: { message?: string; code?: string } | null | undefined,
): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST202" ||
    /could not find the function|function .* does not exist/i.test(error.message ?? "")
  );
}

/** Which message to show for a refused code. */
export function promoErrorKind(message: string): "invalid" | "not_for_cart" | null {
  if (message.includes("promo_not_for_cart")) return "not_for_cart";
  if (message.includes("promo_invalid") || message.includes("promo_unavailable")) return "invalid";
  return null;
}
