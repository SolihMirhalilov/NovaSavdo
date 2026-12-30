import { supabase } from "@/integrations/supabase/client";

/**
 * Order steps in Telegram (db/buyer-telegram.sql, bots/nuqta-tg-bot/buyer-patch.mjs).
 * The bot's username without «@» (the owner named @nuqtamarket_bot). Empty hides the button.
 * Shops use the same bot (SELLER_ALERT_BOT in src/lib/sellerTools.ts), so both should get the same name.
 */
export const BUYER_BOT = "nuqtamarket_bot";

const CODE = /^[a-f0-9]{16}$/;

export function buyerTelegramEnabled(bot = BUYER_BOT): boolean {
  return /^[A-Za-z0-9_]{5,32}$/.test(bot);
}

/** t.me link that starts the bot with the order's one-time code, or null for a bad code or no bot. */
export function orderStartLink(code: string, bot = BUYER_BOT): string | null {
  if (!buyerTelegramEnabled(bot) || !CODE.test(code)) return null;
  return `https://t.me/${bot}?start=order_${code}`;
}

/** Asks the database for a one-time code for this order (the phone must be the order's). */
export async function fetchOrderTelegramCode(
  orderId: string,
  phone: string,
): Promise<string | null> {
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: string | null; error: { message: string } | null }>;
  const { data, error } = await rpc("order_telegram_code", { _order: orderId, _phone: phone });
  if (error || typeof data !== "string") return null;
  return data;
}
