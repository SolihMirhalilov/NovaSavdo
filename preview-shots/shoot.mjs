import { chromium } from "playwright";
const base = "http://127.0.0.1:5173/create-your-look";
const browser = await chromium.launch();
const views = [[{ width: 1280, height: 900 }, "kompyuter", 760], [{ width: 390, height: 844 }, "telefon", 1500]];
for (const [viewport, p, maxH] of views) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await page.goto(base, { waitUntil: "networkidle", timeout: 120000 });
  const section = page.locator("section").filter({ has: page.getByRole("button", { name: /Almashtirish|Заменить/ }) }).first();
  await section.waitFor({ timeout: 90000 });
  await page.addStyleTag({ content: "header, nav.fixed, [class*='bottom-0'][class*='fixed'] { display: none !important; }" });
  await page.waitForTimeout(4000);
  const shoot = async (name) => {
    await section.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 4));
    await page.waitForTimeout(1200);
    const box = await section.boundingBox();
    const y = await page.evaluate(() => window.scrollY);
    await page.screenshot({ path: `preview-shots/${name}-${p}.png`, fullPage: true, clip: { x: box.x, y: box.y + y, width: box.width, height: Math.min(box.height, maxH) } });
  };
  const next = section.getByRole("button", { name: /Boshqa obraz|Другой лук/ });
  const tab = (n) => section.getByRole("button", { name: n, exact: true }).click();
  await shoot("har-kuni-1");
  if (p === "kompyuter") {
    await next.click(); await shoot("har-kuni-2");
    await next.click(); await shoot("har-kuni-3");
    await tab("Ish"); await page.waitForTimeout(1500); await shoot("ish-1");
    await next.click(); await shoot("ish-2");
    await tab("Uchrashuv"); await page.waitForTimeout(1500); await shoot("uchrashuv-1");
    await next.click(); await shoot("uchrashuv-2");
  }
  await page.close();
}
await browser.close();
