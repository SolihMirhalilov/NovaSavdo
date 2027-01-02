import { chromium } from "playwright";
import fs from "node:fs";
const BASE = "https://novasavdo.solihmirhalilov8.workers.dev";
fs.mkdirSync("out/shots", { recursive: true });
const CART = [
  { productId: "2e31f111-4b93-4517-af5c-9718c3c83dd3", quantity: 1, size: "S", color: "Kulrang" },
  { productId: "b4afc518-ed9e-46b6-a8f5-9a03579b2cc2", quantity: 1, size: "39", color: "Oq-yashil" },
  { productId: "9bfdf107-912a-4866-9eb3-4a61e119ad83", quantity: 1 },
];
const PAGES = [
  ["home", "/"], ["catalog", "/catalog"], ["cat-men", "/category/men"], ["cat-women", "/category/women"],
  ["cat-kids", "/category/kids"], ["cat-fun", "/category/entertainment"], ["cat-dresses", "/category/women-dresses"],
  ["cat-kitchen", "/category/kitchen"], ["cat-audio", "/category/audio"], ["search", "/search?q=kurtka"], ["search-ru", "/search?q=куртка"],
  ["search-new", "/search?sort=newest"],
  ["product-trousers", "/product/bryuki-na-rezinke-so-strelkami-my4qtx2r3"],
  ["product-sneakers", "/product/muzhskie-dyshaschie-krossovki-dlya-sporta-i-povsednevnoy-noski-mxhy34wx"],
  ["product-home", "/product/elektron-tasbeh-hisoblagich-mxuv6bmz7"],
  ["product-missing", "/product/no-such-item-xyz"],
  ["look", "/create-your-look"], ["favorites", "/favorites"], ["account", "/account"], ["login", "/login"],
  ["about", "/about"], ["sellers", "/sellers"], ["sell", "/sell"], ["privacy", "/privacy"],
  ["shop-xway", "/shop/xway"], ["shop-emeralds", "/shop/emeralds"], ["shop-xway2", "/shop/xway-2"],
  ["order-success", "/order-success"], ["notfound", "/this-page-does-not-exist"],
  ["cart", "/cart", true], ["checkout", "/checkout", true],
];
const VIEWS = { phone: { width: 390, height: 844, isMobile: true, hasTouch: true }, desktop: { width: 1366, height: 900 } };
const results = [];
const browser = await chromium.launch();
for (const [vname, vp] of Object.entries(VIEWS)) for (const locale of ["uz", "ru"]) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, locale: locale === "ru" ? "ru-RU" : "uz-UZ" });
  for (const [name, path, withCart] of PAGES) {
    if (vname === "desktop" && locale === "uz" && false) continue;
    const page = await ctx.newPage();
    const state = { locale, cart: withCart ? CART : [], favorites: [], orders: [] };
    await page.addInitScript((s) => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify(s)); sessionStorage.setItem("seeded", "1"); } } catch {} }, state);
    const r = { view: vname, locale, name, path, console: [], pageErrors: [], failed: [], bad: [] };
    page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") r.console.push(`${m.type()}: ${m.text().slice(0, 300)}`); });
    page.on("pageerror", (e) => r.pageErrors.push(String(e).slice(0, 300)));
    page.on("requestfailed", (q) => { const u = q.url(); if (!/google-analytics|doubleclick/.test(u)) r.failed.push(`${q.failure()?.errorText} ${u.slice(0, 160)}`); });
    page.on("response", (s) => { if (s.status() >= 400) r.bad.push(`${s.status()} ${s.url().slice(0, 160)}`); });
    const t0 = Date.now();
    try {
      const resp = await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: 45000 });
      r.status = resp?.status(); r.dcl = Date.now() - t0;
      await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => (r.idleTimeout = true));
      r.idle = Date.now() - t0;
      // scroll to load lazy images
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((f) => setTimeout(f, 120)); } window.scrollTo(0, 0); });
      await page.waitForTimeout(1500);
      Object.assign(r, await page.evaluate(() => {
        const imgs = [...document.images];
        const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.src).map((i) => i.src.slice(0, 160));
        const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
        const wide = overflow > 1 ? [...document.querySelectorAll("body *")].filter((e) => { const b = e.getBoundingClientRect(); return b.right > document.documentElement.clientWidth + 1 && b.width > 0; }).slice(0, 5).map((e) => `${e.tagName}.${String(e.className).slice(0, 60)}`) : [];
        const text = document.body.innerText;
        const flags = ["topilmadi", "не найден", "Ошибка", "Xatolik", "Error", "undefined", "NaN", "null", "Nova Savdo", "Не удалось", "Yuklanmoqda", "Загрузка"].filter((w) => text.includes(w));
        const emptyLinks = [...document.querySelectorAll("a")].filter((a) => !a.getAttribute("href") || a.getAttribute("href") === "#").length;
        const untranslated = locale => 0;
        return { title: document.title, images: imgs.length, broken, overflow, wide, flags, emptyLinks, textLen: text.length, h1: document.querySelector("h1")?.innerText?.slice(0, 80) };
      }));
      if (name === "cart" || name === "checkout" || name === "look") r.snippet = (await page.evaluate(() => document.body.innerText)).slice(0, 2500);
      await page.screenshot({ path: `out/shots/${vname}-${locale}-${name}.jpg`, fullPage: true, type: "jpeg", quality: 45 });
    } catch (e) { r.error = String(e).slice(0, 300); }
    results.push(r); console.log(vname, locale, name, r.status, r.dcl, r.idle, "err", r.console.length + r.pageErrors.length, "broken", r.broken?.length, "ovf", r.overflow, r.flags?.join("|"));
    await page.close();
  }
  await ctx.close();
}
// interaction: product page add-to-cart on phone ru
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(() => { if (!sessionStorage.getItem("s")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: "ru", cart: [] })); sessionStorage.setItem("s", "1"); } });
  const log = [];
  try {
    await page.goto(BASE + "/product/bryuki-na-rezinke-so-strelkami-my4qtx2r3", { waitUntil: "networkidle" });
    const btns = await page.locator("button").allInnerTexts(); log.push("buttons: " + btns.filter(Boolean).slice(0, 40).join(" | "));
    const add = page.getByRole("button", { name: /корзин|savat/i }).first();
    await add.click({ timeout: 5000 }).catch((e) => log.push("add click fail " + e.message.slice(0, 100)));
    await page.waitForTimeout(1000); log.push("after add (no size): " + (await page.evaluate(() => localStorage.getItem("nova-store-v1"))).slice(0, 300));
    await page.screenshot({ path: "out/shots/flow-add-no-size.jpg", type: "jpeg", quality: 50 });
    const sizeBtn = page.getByRole("button", { name: /^M$/ }).first();
    await sizeBtn.click({ timeout: 5000 }).catch((e) => log.push("size click fail " + e.message.slice(0, 100)));
    await add.click({ timeout: 5000 }).catch((e) => log.push("add2 click fail " + e.message.slice(0, 100)));
    await page.waitForTimeout(1000); log.push("after add (M): " + (await page.evaluate(() => localStorage.getItem("nova-store-v1"))).slice(0, 300));
    await page.goto(BASE + "/create-your-look", { waitUntil: "networkidle" });
    const pick = page.getByRole("button", { name: /Выбрать этот лук|образ/i }).first();
    await pick.click({ timeout: 5000 }).catch((e) => log.push("pick look fail " + e.message.slice(0, 100)));
    await page.waitForTimeout(3000);
    log.push("look text: " + (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ").slice(0, 1500));
    await page.screenshot({ path: "out/shots/flow-look.jpg", type: "jpeg", quality: 50, fullPage: true });
  } catch (e) { log.push("flow error " + e); }
  fs.writeFileSync("out/flow.txt", log.join("\n"));
  await ctx.close();
}
await browser.close();
fs.writeFileSync("out/results.json", JSON.stringify(results, null, 1));
