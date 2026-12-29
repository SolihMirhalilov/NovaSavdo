// Preview only. Photographs the /sell page from the dev server. Nothing is submitted.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();
for (const [name, width, height] of [["desktop", 1440, 900], ["phone", 390, 844]]) {
  try {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 1000 ? 2 : 1, hasTouch: width < 1000 });
    const page = await context.newPage();
    page.on("console", (m) => m.type() === "error" && log(name, "console:", m.text().slice(0, 200)));
    page.on("pageerror", (e) => log(name, "pageerror:", String(e).slice(0, 200)));
    await page.goto("http://localhost:5173/sell", { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `preview-shots/${name}-uz.png`, fullPage: true });
    await page.getByRole("button", { name: "RU", exact: true }).first().click();
    await page.waitForTimeout(2000);
    await page.screenshot({ path: `preview-shots/${name}-ru.png`, fullPage: true });
    await page.locator("#apply button[type=submit]").click();
    await page.waitForTimeout(500);
    await page.locator("#apply").screenshot({ path: `preview-shots/${name}-ru-form-errors.png` });
    log(name, "errors shown:", await page.locator("#apply .text-destructive").count());
    log(name, "sideways scroll:", await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth));
    await context.close();
  } catch (e) { log(name, "error:", String(e).slice(0, 300)); }
}
await browser.close();
