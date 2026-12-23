import { chromium } from "playwright";
const url = "http://127.0.0.1:5173/create-your-look";
const browser = await chromium.launch();
async function open(viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.goto(url, { waitUntil: "networkidle", timeout: 120000 });
  const section = page.getByRole("region", { name: "Собери свой лук" });
  await section.getByText("Из чего собран лук").waitFor({ timeout: 90000 });
  await page.waitForTimeout(4000);
  return { page, section };
}
const snap = async (section, page, name) => { await page.waitForTimeout(3500); await section.screenshot({ path: `preview-shots/${name}.png` }); };
for (const [viewport, p] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const { page, section } = await open(viewport);
  await snap(section, page, `${p}-a-casual`);
  await section.getByRole("button", { name: "Работа" }).click();
  await snap(section, page, `${p}-b-classic`);
  await section.getByRole("button", { name: /С верхней одеждой/ }).click();
  await snap(section, page, `${p}-c-no-outer`);
  const remove = section.getByRole("button", { name: /^Убрать / });
  if (await remove.count()) { await remove.last().click(); await snap(section, page, `${p}-d-no-accessory`); }
  if (p === "desktop") {
    await section.getByRole("button", { name: "Выбрать этот лук" }).click();
    await page.waitForTimeout(3500);
    await page.getByRole("region", { name: "Предпросмотр образа" }).screenshot({ path: `preview-shots/${p}-e-builder.png` });
  }
  await page.close();
}
await browser.close();
