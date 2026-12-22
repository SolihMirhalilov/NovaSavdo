import { chromium } from "playwright";
const url = "http://127.0.0.1:5173/create-your-look";
const browser = await chromium.launch();
async function shoot(viewport, prefix) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
  const section = page.getByRole("region", { name: "Собери свой лук" });
  await section.getByText("Из чего собран лук").waitFor({ timeout: 90000 });
  await page.waitForTimeout(4000);
  await section.screenshot({ path: `preview-shots/${prefix}-1.png` });
  const swaps = section.getByRole("button", { name: "Заменить" });
  const n = await swaps.count();
  await swaps.nth(Math.min(2, n - 1)).click();
  await page.waitForTimeout(3000);
  await section.screenshot({ path: `preview-shots/${prefix}-2.png` });
  await page.close();
}
await shoot({ width: 1280, height: 900 }, "desktop");
await shoot({ width: 390, height: 844 }, "phone");
await browser.close();
