/** The store's real contacts. Used as defaults and when the database still holds the old placeholder number. */
export const STORE_PHONE = "+998 99 399 96 33";
export const TELEGRAM_CHANNEL_URL = "https://t.me/Nuqta_market";
export const TELEGRAM_BOT_URL = "https://t.me/NuqtaMarket_bot";
export const TELEGRAM_BOT_HANDLE = "@NuqtaMarket_bot";
export const INSTAGRAM_URL = "https://www.instagram.com/nuqta_market/";
export const INSTAGRAM_HANDLE = "@nuqta_market";

/** The placeholder number the shop was set up with; it is never shown to shoppers. */
const PLACEHOLDER_DIGITS = "998712000000";

/** The phone to show: the one saved in the admin, unless it is empty or still the placeholder. */
export function storePhone(saved?: string | null): string {
  const digits = String(saved ?? "").replace(/\D/g, "");
  return !digits || digits === PLACEHOLDER_DIGITS ? STORE_PHONE : String(saved).trim();
}

/** "+998 99 399 96 33" -> "tel:+998993999633". */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
