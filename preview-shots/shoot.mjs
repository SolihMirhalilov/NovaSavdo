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
  await section.getByRole("button", { name: "Заменить" }).first().click();
  await snap(section, page, `${p}-a-zamena-verhnej`);
  const hoodie = section.getByRole("button", { name: /Zamokli xudi|kardigan/i }).first();
  console.log("layer option found:", await hoodie.count());
  await hoodie.click().catch((e) => console.log("no layer option", e.message));
  await snap(section, page, `${p}-b-xudi-sverhu`);
  await section.getByRole("button", { name: "Свидание" }).click();
  await snap(section, page, `${p}-c-svidanie`);
  await page.close();
}
await browser.close();
