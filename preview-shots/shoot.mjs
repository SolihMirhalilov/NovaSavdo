import { chromium } from "playwright";
const base = "http://127.0.0.1:5173/create-your-look?filters=";
const browser = await chromium.launch();
const views = [[{ width: 1280, height: 900 }, "kompyuter", 760], [{ width: 390, height: 844 }, "telefon", 900]];
for (const [viewport, p, maxH] of views) {
  for (const style of ["cards", "tabs", "dropdowns"]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
    await page.goto(base + style, { waitUntil: "networkidle", timeout: 120000 });
    const section = page.locator("section").filter({ has: page.getByRole("button", { name: /Almashtirish|Заменить/ }) }).first();
    await section.waitFor({ timeout: 90000 });
    await page.addStyleTag({ content: "header, nav.fixed, [class*='bottom-0'][class*='fixed'] { display: none !important; }" });
    await page.waitForTimeout(4000);
    const shoot = async (name) => {
      await section.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 4));
      await page.waitForTimeout(800);
      const box = await section.boundingBox();
      await page.screenshot({ path: `preview-shots/filtry-${style}-${p}${name}.png`, fullPage: true, clip: { x: box.x, y: box.y + (await page.evaluate(() => window.scrollY)), width: box.width, height: Math.min(box.height, maxH) } });
    };
    await shoot("");
    const more = section.locator("button[aria-expanded]").first();
    if (style !== "dropdowns" && (await more.count())) {
      await more.click();
      await page.waitForTimeout(1500);
      await shoot("-otkryto");
    }
    await page.close();
  }
}
await browser.close();
