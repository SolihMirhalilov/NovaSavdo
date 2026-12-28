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

async function ctx(locale, { signedIn = false, width = 390 } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: 2, hasTouch: width < 600 });
  await context.addInitScript(([locale, signedIn, key, session]) => {
    if (sessionStorage.getItem("seeded")) return;
    localStorage.setItem("nova-store-v1", JSON.stringify({ locale, cart: [], mySizes: {} }));
    if (signedIn) localStorage.setItem(key, JSON.stringify(session));
    sessionStorage.setItem("seeded", "1");
  }, [locale, signedIn, KEY, fakeSession]);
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

for (const locale of ["uz", "ru"]) {
  const { context, page } = await ctx(locale);
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, `login-${locale}`);
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, `account-guest-${locale}`);
  if (locale === "uz") {
    await page.goto(`${BASE}/privacy`, { waitUntil: "networkidle", timeout: 120000 });
    await shot(page, `privacy-${locale}`, true);
    await page.goto(`${BASE}/login?next=/cart`, { waitUntil: "networkidle", timeout: 120000 });
    await page.getByRole("button", { name: /Google/ }).click();
    await page.waitForTimeout(3000);
    log("after click url:", page.url());
    await page.goto(`${BASE}/login?error=access_denied&error_description=cancelled`, { waitUntil: "networkidle", timeout: 120000 });
    await shot(page, `login-error-${locale}`);
  }
  await context.close();
}
{
  const { context, page } = await ctx("ru", { signedIn: true });
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "account-signed-in-ru");
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(3000);
  log("signed-in /login goes to:", page.url());
  await context.close();
}
{
  const { context, page } = await ctx("ru", { width: 1280 });
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, "account-guest-desktop-ru");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await shot(page, "footer-desktop-ru");
  await context.close();
}
await browser.close();
