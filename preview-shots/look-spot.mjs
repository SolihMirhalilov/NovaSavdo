// The user's case in Telegram's in-app browser: /create-your-look, tap "Almashtirish", then "Shu obrazni tanlash".
// Live site is read only here: the taps change only this browser's own state.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const OUT = "preview-shots";
const UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36 Telegram-Android/11.5.3";
const SITES = [["live", "https://novasavdo.solihmirhalilov8.workers.dev"], ["branch", "http://127.0.0.1:5173"]];
const browser = await chromium.launch();
const report = {};
const measure = (page) => page.evaluate(() => {
  const vw = document.documentElement.clientWidth;
  window.scrollTo(5000, window.scrollY);
  const sx = Math.round(window.scrollX);
  window.scrollTo(0, window.scrollY);
  const past = [...document.querySelectorAll("main *")].filter((el) => {
    const r = el.getBoundingClientRect(); if (r.right <= vw + 1 || r.width === 0) return false;
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return p.getBoundingClientRect().right > vw + 1; }
    return true;
  }).slice(0, 6).map((el) => el.tagName + "." + String(el.className).slice(0, 90));
  return { vw, scrollWidth: document.documentElement.scrollWidth, sidewaysScroll: sx, past };
});
const frame = (page, re) => page.evaluate((src) => { const re = new RegExp(src); const b = [...document.querySelectorAll("button,h2,p")].find((x) => re.test(x.textContent)); if (b) window.scrollTo(0, b.getBoundingClientRect().top + window.scrollY - 150); }, re);
for (const [tag, base] of SITES) for (const width of [360, 320]) {
  const ctx = await browser.newContext({ viewport: { width, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, colorScheme: "dark" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(base + "/create-your-look", { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(1500);
  const r = { start: await measure(page) };
  try { await page.getByRole("button", { name: /Almashtirish|Заменить/ }).nth(1).click({ timeout: 8000 }); } catch (e) { errors.push("SWAP " + String(e).slice(0, 150)); }
  await page.waitForTimeout(1200);
  r.afterSwap = await measure(page);
  await frame(page, "nimalardan iborat|Из чего собран");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/spot-${tag}-${width}-swap.png` });
  try { await page.getByRole("button", { name: /Shu obrazni tanlash|Выбрать этот лук/ }).first().click({ timeout: 8000 }); } catch (e) { errors.push("PICK " + String(e).slice(0, 150)); }
  await page.waitForTimeout(5500);
  r.afterPick = await measure(page);
  await frame(page, "kiyib ko'ring|Примерить");
  await page.evaluate(() => window.scrollBy(0, -330));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/spot-${tag}-${width}-pick.png` });
  r.errors = errors;
  report[`${tag}-${width}`] = r;
  await ctx.close();
}
for (const path of ["/sell", "/sellers", "/"]) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
  const page = await ctx.newPage();
  await page.goto("http://127.0.0.1:5173" + path, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(1000);
  report["branch-360" + path] = await measure(page);
  await ctx.close();
}
writeFileSync(`${OUT}/spot.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await browser.close();
