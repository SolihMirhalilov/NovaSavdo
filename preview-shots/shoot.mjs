import { chromium } from "playwright";
import { renameSync, writeFileSync } from "node:fs";
const base = "http://127.0.0.1:5173";
const browser = await chromium.launch();
const log = [];

async function open(ctx, path) {
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && log.push(`${path} console: ${m.text()}`));
  page.on("pageerror", (e) => log.push(`${path} pageerror: ${e.message}`));
  await page.goto(base + path, { waitUntil: "networkidle", timeout: 180000 });
  await page.waitForTimeout(2500);
  return page;
}
async function scrollAll(page) {
  for (let y = 0; y < 14000; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
}
async function overflow(page, name) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  log.push(`${name} scrollWidth=${w[0]} innerWidth=${w[1]}`);
}
async function tour(page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  const vh = page.viewportSize().height;
  let y = 0;
  let pausedHow = false;
  while (y < height - vh) {
    y += Math.round(vh * 0.35);
    await page.evaluate((top) => window.scrollTo({ top, behavior: "smooth" }), y);
    await page.waitForTimeout(700);
    const box = await page.locator("#how").boundingBox();
    if (!pausedHow && box && box.y < vh * 0.3) {
      pausedHow = true;
      await page.waitForTimeout(8000);
    }
  }
  await page.waitForTimeout(2500);
}

for (const [viewport, name] of [[{ width: 1280, height: 800 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const vctx = await browser.newContext({ viewport, recordVideo: { dir: "preview-shots/raw", size: viewport } });
  const vpage = await open(vctx, "/sellers");
  await vpage.waitForTimeout(3000);
  await tour(vpage);
  const vpath = await vpage.video().path();
  await vctx.close();
  renameSync(vpath, `preview-shots/sellers-${name}.webm`);

  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await open(ctx, "/sellers");
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/sellers-${name}-uz-top.png` });
  await scrollAll(page);
  await page.locator("#how").scrollIntoViewIfNeeded();
  await page.waitForTimeout(8000);
  await page.locator("#how").screenshot({ path: `preview-shots/sellers-${name}-uz-how.png` });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  await overflow(page, `sellers-${name}-uz`);
  await page.screenshot({ path: `preview-shots/sellers-${name}-uz-full.png`, fullPage: true });
  await page.locator("select").first().selectOption("ru").catch(async () => { await page.locator("select").nth(1).selectOption("ru"); });
  await page.waitForTimeout(4000);
  await scrollAll(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/sellers-${name}-ru-full.png`, fullPage: true });

  // About page: the partner buttons now lead to /sellers.
  const about = await open(ctx, "/about");
  await scrollAll(about);
  await about.locator("#sellers").scrollIntoViewIfNeeded();
  await about.waitForTimeout(6000);
  await about.locator("#sellers").screenshot({ path: `preview-shots/about-${name}-sellers.png` });
  const links = await about.locator('a[href="/sellers"]').count();
  log.push(`about-${name}: links to /sellers = ${links}`);
  await about.locator('a[href="/sellers"]').first().click();
  await about.waitForURL("**/sellers", { timeout: 20000 }).then(() => log.push(`about-${name}: hero button opens /sellers`)).catch((e) => log.push(`about-${name}: click failed ${e.message}`));
  await ctx.close();
}
await browser.close();
writeFileSync("preview-shots/log.txt", log.join("\n") + "\n");
console.log(log.join("\n"));
