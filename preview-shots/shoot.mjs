import { chromium } from "playwright";
const url = "http://127.0.0.1:5173/create-your-look";
const browser = await chromium.launch();
for (const [viewport, p] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
  const section = page.locator("section").filter({ has: page.getByRole("button", { name: /Almashtirish|Заменить/ }) }).first();
  await section.waitFor({ timeout: 90000 });
  await page.waitForTimeout(6000);
  await section.screenshot({ path: `preview-shots/${p}-til-uz.png` });
  if (p === "desktop") {
    await section.getByRole("button", { name: "Almashtirish" }).first().click();
    await page.waitForTimeout(3000);
    await section.screenshot({ path: `preview-shots/${p}-til-uz-almashtirish.png` });
    await page.screenshot({ path: `preview-shots/${p}-til-uz-butun-sahifa.png`, fullPage: true });
  }
  await page.locator("select").first().selectOption("ru").catch(async () => { await page.locator("select").nth(1).selectOption("ru"); });
  await page.waitForTimeout(6000);
  const sec2 = page.locator("section").filter({ has: page.getByRole("button", { name: "Заменить" }) }).first();
  await sec2.screenshot({ path: `preview-shots/${p}-til-ru.png` });
  await page.close();
}
await browser.close();
