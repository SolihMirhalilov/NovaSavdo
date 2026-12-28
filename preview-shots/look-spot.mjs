// The user's case: /create-your-look on a ~360px Android phone with a look picked.
// Compares the live site (read only: picking a look changes only this browser's state) with the branch.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const OUT = "preview-shots";
const UA = "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36 Telegram-Android/11.5";
const SITES = [["live", "https://novasavdo.solihmirhalilov8.workers.dev"], ["branch", "http://127.0.0.1:5173"]];
const browser = await chromium.launch();
const report = {};
for (const [tag, base] of SITES) for (const width of [360]) {
  const ctx = await browser.newContext({ viewport: { width, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
  await page.goto(base + "/create-your-look", { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(1500);
  try { await page.getByRole("button", { name: /Shu obrazni tanlash|Выбрать этот лук/ }).first().click({ timeout: 8000 }); } catch (e) { errors.push("PICK " + String(e).slice(0, 150)); }
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const r = (el) => el && (({ left, right, width }) => ({ left: Math.round(left), right: Math.round(right), width: Math.round(width) }))(el.getBoundingClientRect());
    const canvas = document.querySelector('section[aria-label] .relative.mx-auto');
    const tryOn = [...document.querySelectorAll("button")].find((b) => /kiyib ko'ring|Примерить/.test(b.textContent));
    const sizes = [...document.querySelectorAll("p")].find((p) => /Mening o'lchamlarim|Мои размеры/.test(p.textContent))?.parentElement;
    const vw = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll("main *")].filter((el) => el.getBoundingClientRect().right > vw + 1).slice(0, 8).map((el) => el.tagName + "." + String(el.className).slice(0, 80));
    return { vw, scrollWidth: document.documentElement.scrollWidth, canvas: r(canvas), tryOn: r(tryOn), sizes: r(sizes), pastRightEdge: wide };
  });
  report[`${tag}-${width}`] = { ...m, errors };
  const canvas = page.locator('section[aria-label] .relative.mx-auto').first();
  await page.waitForTimeout(5000);
  await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /kiyib ko'ring|Примерить/.test(x.textContent)); if (b) { const y = b.getBoundingClientRect().top + window.scrollY; window.scrollTo(0, y - 360); } });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/spot-${tag}-${width}.png` });
  await ctx.close();
}
writeFileSync(`${OUT}/spot.json`, JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
await browser.close();
