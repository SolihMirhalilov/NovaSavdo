import { chromium } from "playwright";
const url = "http://127.0.0.1:5173/create-your-look";
const browser = await chromium.launch();
for (const [viewport, p] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
  await page.locator("section").filter({ has: page.getByRole("button", { name: /Almashtirish|Заменить/ }) }).first().waitFor({ timeout: 90000 });
  await page.locator("select").first().selectOption("ru").catch(async () => { await page.locator("select").nth(1).selectOption("ru"); });
  await page.waitForTimeout(5000);
  const section = page.locator("section").filter({ has: page.getByRole("button", { name: "Заменить" }) }).first();
  for (const [label, name] of [["Работа", "rabota"], ["Каждый день", "kazhdyj-den"], ["Спорт", "sport"]]) {
    await section.getByRole("button", { name: label, exact: true }).click();
    await page.waitForTimeout(2500);
    await section.screenshot({ path: `preview-shots/${p}-stil-${name}.png` });
    if (p === "desktop" && name === "rabota") {
      const row = section.locator("li").filter({ hasText: "Брюки" }).first();
      await row.getByRole("button", { name: "Заменить" }).click();
      await page.waitForTimeout(2500);
      await section.screenshot({ path: `preview-shots/${p}-stil-rabota-zamena-bryuk.png` });
      await row.getByRole("button", { name: "Заменить" }).click().catch(() => {});
      await page.waitForTimeout(1000);
    }
  }
  await page.close();
}
await browser.close();
