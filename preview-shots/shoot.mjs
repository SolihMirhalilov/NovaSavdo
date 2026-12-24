// Preview only: real catalogue from the site's database, with badges added to six products
// inside this browser (nothing is written to the database).
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const now = Date.now();
const iso = (ms) => new Date(ms).toISOString();
const demo = {};

function decorate(rows) {
  const sorted = [...rows].filter((r) => (r.product_images ?? []).length).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const pick = sorted.slice(0, 6);
  const plan = [
    { name: "premium", badge: "premium" },
    { name: "sale", old: 1.25 },
    { name: "new", fresh: 1 },
    { name: "premium-new", badge: "premium", fresh: 2 },
    { name: "all", badge: "hit,premium", old: 1.3, fresh: 3 },
    { name: "hit", badge: "hit" },
  ];
  pick.forEach((r, i) => {
    const p = plan[i];
    if (!p) return;
    const specs = r.specs && typeof r.specs === "object" && !Array.isArray(r.specs) ? { ...r.specs } : {};
    if (p.badge) specs.badge = p.badge;
    r.specs = specs;
    if (p.old) r.old_price = Math.round((Number(r.price) * p.old) / 1000) * 1000;
    // "New" by itself starts for products added from Dec 25 (Tashkent), so date the demo ones just after it.
    if (p.fresh) r.created_at = iso(Date.parse("2026-12-25T00:00:00+05:00") + p.fresh * 60_000);
    if (p.badge?.startsWith("premium") && !p.old) r.old_price = null;
    demo[p.name] = { slug: r.slug, sku: r.sku, name: r.name_ru };
  });
  return rows;
}

const browser = await chromium.launch();
async function newPage(viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.route("**/rest/v1/products?*", async (route) => {
    const res = await route.fetch();
    let body = await res.text();
    try { const rows = JSON.parse(body); if (Array.isArray(rows)) body = JSON.stringify(decorate(rows)); } catch {}
    await route.fulfill({ response: res, body });
  });
  return page;
}
async function setLang(page, lang) {
  const sel = page.locator("select:visible").first();
  await sel.selectOption(lang);
  await page.waitForTimeout(5000);
}

for (const [viewport, dev] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const page = await newPage(viewport);
  for (const lang of ["uz", "ru"]) {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 120000 });
    if (lang !== "uz") await setLang(page, lang);
    // Home: the first product shelf with badges.
    const shelf = page.locator("section").filter({ has: page.locator("a[href^='/product/']") }).first();
    await shelf.waitFor({ timeout: 90000 });
    await shelf.scrollIntoViewIfNeeded();
    await page.waitForTimeout(4000);
    await shelf.screenshot({ path: `preview-shots/${dev}-${lang}-home-shelf.png` });
    // Catalogue sorted by newest: the six demo products come first.
    await page.goto(`${BASE}/search?sort=newest`, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(5000);
    await page.screenshot({ path: `preview-shots/${dev}-${lang}-catalog.png` });
    // Product page with every badge.
    if (demo.all) {
      await page.goto(`${BASE}/product/${demo.all.slug}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(5000);
      await page.screenshot({ path: `preview-shots/${dev}-${lang}-product-all.png` });
    }
    if (demo.premium) {
      await page.goto(`${BASE}/product/${demo.premium.slug}`, { waitUntil: "networkidle", timeout: 120000 });
      await page.waitForTimeout(5000);
      await page.screenshot({ path: `preview-shots/${dev}-${lang}-product-premium.png` });
    }
  }
  await page.close();
}
writeFileSync("preview-shots/demo.json", JSON.stringify(demo, null, 2));
await browser.close();
