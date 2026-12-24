import { chromium } from "playwright";
import { renameSync } from "node:fs";
const url = "http://127.0.0.1:5173/about";
const browser = await chromium.launch();

async function open(ctx) {
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.goto(url, { waitUntil: "networkidle", timeout: 180000 });
  await page.locator("#look-demo").waitFor({ timeout: 120000 });
  await page.waitForTimeout(2500);
  return page;
}

async function tour(page, pauseOn) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  let y = 0;
  const vh = page.viewportSize().height;
  const paused = new Set();
  while (y < height - vh) {
    y += Math.round(vh * 0.35);
    await page.evaluate((top) => window.scrollTo({ top, behavior: "smooth" }), y);
    await page.waitForTimeout(700);
    for (const sel of pauseOn) {
      if (paused.has(sel)) continue;
      const box = await page.locator(sel).boundingBox();
      if (box && box.y < vh * 0.3) {
        paused.add(sel);
        await page.waitForTimeout(8000);
      }
    }
  }
  await page.waitForTimeout(2500);
}

for (const [viewport, name] of [[{ width: 1280, height: 800 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  // Video of a slow scroll through the page.
  const vctx = await browser.newContext({ viewport, recordVideo: { dir: "preview-shots/raw", size: viewport } });
  const vpage = await open(vctx);
  await vpage.waitForTimeout(4000);
  await tour(vpage, ["#look-demo", "#sellers"]);
  const vpath = await vpage.video().path();
  await vctx.close();
  renameSync(vpath, `preview-shots/about-${name}.webm`);

  // Still pictures.
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await open(ctx);
  await page.screenshot({ path: `preview-shots/about-${name}-uz-top.png` });
  for (let y = 0; y < 12000; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.locator("#look-demo").scrollIntoViewIfNeeded();
  await page.waitForTimeout(7000);
  await page.locator("#look-demo").screenshot({ path: `preview-shots/about-${name}-uz-look.png` });
  await page.locator("#sellers").scrollIntoViewIfNeeded();
  await page.waitForTimeout(8000);
  await page.locator("#sellers").screenshot({ path: `preview-shots/about-${name}-uz-sellers.png` });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `preview-shots/about-${name}-uz-full.png`, fullPage: true });
  await page.locator("select").first().selectOption("ru").catch(async () => { await page.locator("select").nth(1).selectOption("ru"); });
  await page.waitForTimeout(5000);
  for (let y = 0; y < 12000; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/about-${name}-ru-full.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
