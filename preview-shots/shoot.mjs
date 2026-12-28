// Preview only, never merged. Runs the site locally with the real catalogue (read-only).
// Nothing is written to the database: every request to Supabase other than reads of the
// catalogue is answered inside the browser, and the Google redirect is stopped before Google.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();
const KEY = "sb-zwwoyvmlyburlpgnicvx-auth-token";
const fakeSession = {
  access_token: "e30.e30.preview", refresh_token: "preview", token_type: "bearer", expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600 * 24,
  user: { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "aziz.karimov@gmail.com",
    app_metadata: { provider: "google" }, user_metadata: { full_name: "Aziz Karimov" }, created_at: "2026-12-28T00:00:00Z" },
};

async function ctx(locale, { signedIn = false, width = 390, height = 844, userAgent, telegram = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width > 1000 ? 1 : 2, hasTouch: width < 1000, ...(userAgent ? { userAgent } : {}) });
  await context.addInitScript(([locale, signedIn, key, session, telegram]) => {
    if (telegram) window.TelegramWebviewProxy = { postEvent() {} };
    if (sessionStorage.getItem("seeded")) return;
    localStorage.setItem("nova-store-v1", JSON.stringify({ locale, cart: [], mySizes: {} }));
    if (signedIn) localStorage.setItem(key, JSON.stringify(session));
    sessionStorage.setItem("seeded", "1");
  }, [locale, signedIn, KEY, fakeSession, telegram]);
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && log(locale, "console:", m.text().slice(0, 200)));
  page.on("pageerror", (e) => log(locale, "pageerror:", String(e).slice(0, 200)));
  await page.route(/supabase\.co\/(auth\/v1\/(?!authorize)|rest\/v1\/(orders|profiles))/, (route) => {
    const u = route.request().url();
    if (u.includes("/rest/v1/orders")) return route.fulfill({ json: [] });
    if (u.includes("/rest/v1/profiles")) return route.fulfill({ status: 406, json: { message: "no rows" } });
    return route.fulfill({ status: 401, json: { message: "preview" } });
  });
  await page.route(/supabase\.co\/auth\/v1\/authorize/, (route) => {
    const u = new URL(route.request().url());
    log("authorize:", "provider=" + u.searchParams.get("provider"), "redirect_to=" + u.searchParams.get("redirect_to"), "prompt=" + u.searchParams.get("prompt"));
    return route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Google would open here</h1>" });
  });
  return { context, page };
}

async function shot(page, name, full = false) {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/${name}.png`, fullPage: full });
  log("shot", name);
}

const TG_UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36";
const IG_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 360.0.0.21.106";
const sizes = [["phone", 390, 844], ["tablet", 820, 1180], ["desktop", 1440, 900]];
for (const [name, width, height] of sizes) {
  for (const signedIn of [false, true]) {
    const { context, page } = await ctx("ru", { width, height, signedIn });
    if (!signedIn) {
      await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
      await shot(page, `${name}-login-ru`);
      await page.getByRole("button", { name: /Google/ }).click();
      await page.waitForTimeout(2500);
      log(name, "button goes to:", page.url().split("?")[0]);
    }
    await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
    await shot(page, `${name}-account-${signedIn ? "signed-in" : "guest"}-ru`);
    await context.close();
  }
}
{
  const { context, page } = await ctx("uz", { userAgent: TG_UA, telegram: true });
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "telegram-login-uz");
  log("telegram: google button present =", await page.getByRole("button", { name: /Google/ }).count(), "open link =", await page.getByRole("link", { name: /Brauzerda/ }).getAttribute("href").catch(() => "none"));
  await context.close();
}
{
  const { context, page } = await ctx("ru", { userAgent: IG_UA });
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "instagram-account-ru");
  log("instagram: open link =", await page.getByRole("link", { name: /Открыть в браузере/ }).getAttribute("href").catch(() => "none"));
  await context.close();
}
await browser.close();
