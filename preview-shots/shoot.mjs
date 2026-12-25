import { chromium } from "playwright";
const base = "http://127.0.0.1:5173/create-your-look?filters=";
const browser = await chromium.launch();
const views = [[{ width: 1280, height: 900 }, "kompyuter"], [{ width: 390, height: 844 }, "telefon"]];
for (const [viewport, p] of views) {
  for (const style of ["cards", "tabs", "dropdowns"]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
    page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
    await page.goto(base + style, { waitUntil: "networkidle", timeout: 120000 });
    const section = page.locator("section").filter({ has: page.getByRole("button", { name: /Almashtirish|Заменить/ }) }).first();
    await section.waitFor({ timeout: 90000 });
    await page.waitForTimeout(4000);
    const shoot = async (name, height) => {
      await section.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
      await page.waitForTimeout(800);
      const box = await section.boundingBox();
      const h = Math.min(box.height, height, viewport.height - box.y);
      await page.screenshot({ path: `preview-shots/filtry-${style}-${p}${name}.png`, clip: { x: box.x, y: box.y, width: box.width, height: h } });
    };
    await shoot("", p === "telefon" ? 840 : 620);
    const more = section.locator("button[aria-expanded]").first();
    if (style !== "dropdowns" && (await more.count())) {
      await more.click();
      await page.waitForTimeout(1500);
      await shoot("-otkryto", p === "telefon" ? 840 : 620);
    }
    await page.close();
  }
}
await browser.close();
