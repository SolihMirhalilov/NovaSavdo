// Preview only. Opens the LIVE login page in a fresh browser, presses Google's button
// and photographs Google's window. No account is picked and nothing is submitted.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();
for (const [name, width, height, locale] of [["desktop", 1440, 900, "ru-RU"], ["phone", 390, 844, "ru-RU"]]) {
  try {
    const context = await browser.newContext({ viewport: { width, height }, locale, deviceScaleFactor: 2, hasTouch: width < 1000 });
    const page = await context.newPage();
    page.on("console", (m) => m.type() === "error" && log(name, "console:", m.text().slice(0, 200)));
    await page.goto("https://novasavdo.solihmirhalilov8.workers.dev/login", { waitUntil: "networkidle", timeout: 90000 });
    await page.waitForTimeout(4000);
    await page.screenshot({ path: `preview-shots/live-${name}-login.png` });
    const sel = 'iframe[src*="accounts.google.com/gsi/button"]';
    log(name, "google button iframes:", await page.locator(sel).count());
    const [popup] = await Promise.all([
      context.waitForEvent("page", { timeout: 30000 }),
      page.frameLocator(sel).locator('div[role="button"]').first().click(),
    ]);
    await popup.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
    await popup.waitForTimeout(4000);
    await popup.screenshot({ path: `preview-shots/live-${name}-google-window.png` });
    const text = (await popup.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 500);
    log(name, "google window host:", new URL(popup.url()).host, "| text:", text);
    log(name, "mentions supabase:", /supabase/i.test(text), "| mentions site:", /novasavdo/i.test(text));
    await context.close();
  } catch (e) { log(name, "error:", String(e).slice(0, 300)); }
}
await browser.close();
