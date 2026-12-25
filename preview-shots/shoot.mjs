import { chromium } from "playwright";
const base = "http://127.0.0.1:5173/create-your-look?filters=cards";
const browser = await chromium.launch();
const views = [[{ width: 1280, height: 900 }, "kompyuter", ["Har kuni", "Ish", "Uchrashuv", "Sport"]], [{ width: 390, height: 844 }, "telefon", ["Har kuni", "Ish"]]];
for (const [viewport, p, occasions] of views) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text()));
  await page.goto(base, { waitUntil: "networkidle", timeout: 120000 });
  const section = page.locator("section").filter({ has: page.getByRole("button", { name: /Almashtirish|Заменить/ }) }).first();
  await section.waitFor({ timeout: 90000 });
  await page.waitForTimeout(4000);
  const shoot = async (name) => {
    await section.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 8));
    await page.waitForTimeout(1000);
    await section.screenshot({ path: `preview-shots/${name}-${p}.png` });
  };
  for (const occ of occasions) {
    await section.getByRole("button", { name: occ, exact: false }).first().click();
    await page.waitForTimeout(3500);
    const slug = occ.toLowerCase().replace(/[^a-z]+/g, "-");
    await shoot(`posle-${slug}`);
    if (occ === "Har kuni") {
      const next = section.getByRole("button", { name: /Boshqa obraz|Другой лук/ }).first();
      if (await next.count()) { await next.click(); await page.waitForTimeout(2500); await shoot(`posle-${slug}-2-sahifa`); }
    }
  }
  await page.close();
}
await browser.close();
