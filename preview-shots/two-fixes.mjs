// Read only: opens pages and taps "pick this look", which changes only this browser's own state.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const OUT = "preview-shots";
const UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Telegram-Android/11.5.3";
const SITES = [["live", "https://novasavdo.solihmirhalilov8.workers.dev"], ["branch", "http://127.0.0.1:5173"]];
const NF = /Товар не найден|Mahsulot topilmadi|Product not found/;
const QE = /Не удалось проверить скидку|chegirmasini tekshirib bo'lmadi|Couldn't check the look discount/;
const browser = await chromium.launch();
const report = {};
for (const [tag, base] of SITES) {
  // Product page: watch every text change from the first paint for "not found".
  for (const slow of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
    await ctx.addInitScript(() => {
      window.__seen = [];
      const look = () => { const t = document.body?.innerText || ""; if (/Товар не найден|Mahsulot topilmadi|Product not found/.test(t)) window.__seen.push(Math.round(performance.now())); };
      new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true });
    });
    const page = await ctx.newPage();
    if (slow) await page.route(/supabase\.co\/rest\/v1\/(products|categories)/, async (route) => { await new Promise((r) => setTimeout(r, 2500)); await route.continue(); });
    await page.goto(base + "/product/erkaklar-toqilgan-kardigani-mxz6m0ad", { waitUntil: "domcontentloaded", timeout: 120000 });
    await page.waitForTimeout(slow ? 1200 : 600);
    await page.screenshot({ path: `${OUT}/${tag}-product-${slow ? "slow" : "fast"}-early.png` });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${tag}-product-${slow ? "slow" : "fast"}-loaded.png` });
    const seen = await page.evaluate(() => window.__seen.length);
    const color = await page.evaluate(() => (document.body.innerText.match(/(Цвет|Rang|Color): ?([^\n]*)/) || [])[2] ?? null);
    report[`${tag}-product-${slow ? "slow" : "fast"}`] = { notFoundSeen: seen > 0, colorLine: color };
    await ctx.close();
  }
  // Look page: pick the suggested look, then read the total block.
  const ctx = await browser.newContext({ viewport: { width: 375, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
  const page = await ctx.newPage();
  await page.goto(base + "/create-your-look", { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(1500);
  try { await page.getByRole("button", { name: /Shu obrazni tanlash|Выбрать этот лук|Choose this look/ }).first().click({ timeout: 8000 }); } catch (e) { report[`${tag}-look-click`] = String(e).slice(0, 150); }
  await page.waitForTimeout(5000);
  const info = await page.evaluate(() => {
    const t = document.body.innerText;
    const i = t.search(/Jami|Итого|Total/);
    return { errorShown: /Не удалось проверить скидку|chegirmasini tekshirib bo'lmadi|Couldn't check the look discount/.test(t), totalBlock: i >= 0 ? t.slice(Math.max(0, i - 200), i + 120) : null };
  });
  await page.evaluate(() => { const el = [...document.querySelectorAll("span,p")].find((x) => /^(Jami|Итого|Total)$/.test(x.textContent.trim())); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 420); });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/${tag}-look-total.png` });
  report[`${tag}-look`] = info;
  await ctx.close();
}
writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await browser.close();
