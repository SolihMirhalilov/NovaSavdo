// Preview only: the real catalogue from the site's database, read-only. The cart and
// "My sizes" are set in this browser's storage; nothing is written to the database.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => {
    const i = l.indexOf("=");
    return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
  }),
);
const api = async (path) => (await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY } })).json();
const rows = await api("products?select=id,slug,sku,name_uz,sizes,colors,outfit_category,outfit_enabled,category_id&is_active=eq.true&limit=2000");
const cats = await api("categories?select=id,slug,parent_id");
const withSizes = rows.filter((r) => (r.sizes ?? []).length);
writeFileSync("preview-shots/data.json", JSON.stringify({ products: rows.length, withSizes: withSizes.map((r) => ({ sku: r.sku, name: r.name_uz, sizes: r.sizes })), categories: cats.map((c) => c.slug) }, null, 2));
console.log("products", rows.length, "with sizes", withSizes.length);

const find = (re, extra = () => true) => rows.find((r) => re.test(r.name_uz ?? "") && extra(r));
const bomber = find(/bomber/i) ?? find(/kurtka/i);
const sport = find(/sportivniy to.?plami/i) ?? find(/kostyum|to.?plami/i, (r) => r.outfit_category);
const shoes = find(/krossovka/i);
const bag = find(/ryukzak/i);
console.log({ bomber: bomber?.sku, sport: sport?.sku, shoes: shoes?.sku, bag: bag?.sku });
const line = (r, size) => (r ? [{ productId: r.id, quantity: 1, color: (r.colors ?? [])[0], ...(size ? { size } : {}) }] : []);

const browser = await chromium.launch();
async function open(viewport, saved) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await context.addInitScript((value) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", value); sessionStorage.setItem("seeded", "1"); } }, JSON.stringify(saved));
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  return page;
}
const settle = (page, ms = 5000) => page.waitForTimeout(ms);
const ADD = /Savatga|В корзину|Add to cart/;
const LOOK = /Выбрать этот лук|Shu obrazni tanlash|Choose this look/;
const MINE = /Мои размеры|Mening o'lchamlarim|My sizes/;

for (const [viewport, dev] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const lang of ["uz", "ru", "en"]) {
    const tag = `${dev}-${lang}`;
    // 1. Product page: Add to cart without a size, then a size picked.
    if (bomber) {
      const page = await open(viewport, { locale: lang, cart: [], mySizes: {} });
      await page.goto(`${BASE}/product/${bomber.slug}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.locator("#size-picker").waitFor({ timeout: 90000 });
      await settle(page);
      await page.locator("main button").filter({ hasText: ADD }).first().click();
      await settle(page, 1500);
      await page.screenshot({ path: `preview-shots/${tag}-1-product-no-size.png` });
      const large = page.locator("#size-picker button", { hasText: /^L$/ });
      await ((await large.count()) ? large : page.locator("#size-picker button").first()).click();
      await settle(page, 800);
      await page.locator("#size-picker").scrollIntoViewIfNeeded();
      await page.screenshot({ path: `preview-shots/${tag}-2-product-size.png` });
      await page.context().close();
    }
    // 2. Cart: one line without a size, so the order waits.
    {
      const cart = [...line(bomber, "L"), ...line(sport), ...line(shoes, "42"), ...line(bag)];
      const page = await open(viewport, { locale: lang, cart, mySizes: {} });
      await page.goto(`${BASE}/cart`, { waitUntil: "networkidle", timeout: 120000 });
      await page.locator("main li select").first().waitFor({ timeout: 90000 });
      await settle(page);
      await page.screenshot({ path: `preview-shots/${tag}-3-cart.png`, fullPage: true });
      await page.context().close();
    }
    // 3. Look page with "My sizes" set: every item of the chosen look takes them.
    {
      const page = await open(viewport, { locale: lang, cart: [], mySizes: { top: "L", bottom: "M", shoes: "42" } });
      await page.goto(`${BASE}/create-your-look${bomber ? `?product=${bomber.id}` : ""}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.getByText(MINE).first().waitFor({ timeout: 90000 });
      await settle(page, 6000);
      const use = page.getByRole("button", { name: LOOK }).first();
      if (await use.count()) { await use.click(); await settle(page, 3000); }
      const card = page.locator("div.rounded-2xl.border").filter({ hasText: MINE }).first();
      await card.scrollIntoViewIfNeeded();
      await card.screenshot({ path: `preview-shots/${tag}-4-look-sizes.png` });
      await page.screenshot({ path: `preview-shots/${tag}-5-look-page.png` });
      await page.context().close();
    }
  }
}
await browser.close();
