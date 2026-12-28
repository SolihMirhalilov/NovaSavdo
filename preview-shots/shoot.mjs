// Preview only, never merged. Runs the site locally with the real catalogue (read-only).
// Nothing is written to the database. Google's own window is opened but no account is picked.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";

const BASE = "http://localhost:5173";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();
const KEY = "sb-zwwoyvmlyburlpgnicvx-auth-token";
const fakeSession = {
  access_token: "e30.e30.preview", refresh_token: "preview", token_type: "bearer", expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600 * 24,
  user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "aziz.karimov@gmail.com",
    app_metadata: { provider: "google" }, user_metadata: { full_name: "Aziz Karimov" }, created_at: "2026-12-28T00:00:00Z" },
};

async function ctx(locale, { signedIn = false, width = 390, height = 844, userAgent, telegram = false, blockGoogle = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width > 1000 ? 1 : 2, hasTouch: width < 1000, locale: locale === "uz" ? "uz-UZ" : locale === "en" ? "en-US" : "ru-RU", ...(userAgent ? { userAgent } : {}) });
  await context.addInitScript(([locale, signedIn, key, session, telegram]) => {
    if (telegram) window.TelegramWebviewProxy = { postEvent() {} };
    if (sessionStorage.getItem("seeded")) return;
    localStorage.setItem("nova-store-v1", JSON.stringify({ locale, cart: [], mySizes: {} }));
    if (signedIn) localStorage.setItem(key, JSON.stringify(session));
    sessionStorage.setItem("seeded", "1");
  }, [locale, signedIn, KEY, fakeSession, telegram]);
  if (blockGoogle) await context.route(/accounts\.google\.com\/gsi\/client/, (r) => r.abort());
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && log(locale, "console:", m.text().slice(0, 200)));
  page.on("pageerror", (e) => log(locale, "pageerror:", String(e).slice(0, 200)));
  await context.route(/supabase\.co\/(auth\/v1\/|rest\/v1\/(orders|profiles))/, (route) => {
    const u = route.request().url();
    if (u.includes("/rest/v1/orders")) return route.fulfill({ json: [] });
    if (u.includes("/rest/v1/profiles")) return route.fulfill({ status: 406, json: { message: "no rows" } });
    if (u.includes("/auth/v1/authorize")) { log("fallback authorize:", new URL(u).searchParams.get("provider")); return route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Google would open here</h1>" }); }
    return route.fulfill({ status: 401, json: { message: "preview" } });
  });
  return { context, page };
}

async function shot(page, name, full = false) {
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `preview-shots/${name}.png`, fullPage: full });
  log("shot", name);
}

async function openGoogle(context, page, name) {
  const frame = page.frameLocator('iframe[src*="accounts.google.com/gsi/button"]');
  const count = await page.locator('iframe[src*="accounts.google.com/gsi/button"]').count();
  log(name, "google button iframes:", count);
  if (!count) return;
  const [popup] = await Promise.all([
    context.waitForEvent("page", { timeout: 20000 }),
    frame.locator('div[role="button"]').first().click(),
  ]);
  await popup.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
  await popup.waitForTimeout(3000);
  await popup.setViewportSize({ width: 500, height: 640 }).catch(() => {});
  await popup.screenshot({ path: `preview-shots/${name}-google-window.png` });
  const text = (await popup.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400);
  log(name, "google window host:", new URL(popup.url()).host, "| text:", text);
  log(name, "mentions supabase:", /supabase/i.test(text), "| mentions site:", /localhost|novasavdo/i.test(text));
  await popup.close();
}

for (const [name, width, height, locale] of [["phone", 390, 844, "ru"], ["desktop", 1440, 900, "ru"], ["phone", 390, 844, "uz"]]) {
  const { context, page } = await ctx(locale, { width, height });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, `${name}-login-${locale}`);
  try { await openGoogle(context, page, `${name}-${locale}`); } catch (e) { log(name, locale, "google window error:", String(e).slice(0, 200)); }
  await context.close();
}
{
  const { context, page } = await ctx("ru", { width: 1440, height: 900 });
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "desktop-account-guest-ru");
  await context.close();
}
{
  const { context, page } = await ctx("ru", { width: 1440, height: 900, signedIn: true });
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "desktop-account-signed-in-ru");
  await context.close();
}
{
  const { context, page } = await ctx("ru", { blockGoogle: true });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(9000);
  await shot(page, "phone-login-fallback-ru");
  log("fallback button present =", await page.getByRole("button", { name: /Google/ }).count());
  await context.close();
}
{
  const TG_UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
  const { context, page } = await ctx("uz", { userAgent: TG_UA, telegram: true });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "telegram-login-uz");
  log("telegram: google iframes =", await page.locator('iframe[src*="accounts.google.com/gsi/button"]').count(), "open link =", await page.getByRole("link", { name: /Brauzerda/ }).getAttribute("href").catch(() => "none"));
  await context.close();
}
await browser.close();
