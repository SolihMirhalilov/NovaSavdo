// Preview only, never merged. The real site runs locally with the real catalogue (read-only).
// /api/try-on is answered inside this browser. What the page would send to the AI is saved to files.
// If preview-shots/real-result.jpg exists (a real AI answer made separately), it is shown as the result.
import { chromium } from "playwright";
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const real = existsSync("preview-shots/real-result.jpg") ? readFileSync("preview-shots/real-result.jpg").toString("base64") : null;
const browser = await chromium.launch();

async function run(locale, lookIndex, full) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  await context.addInitScript((loc) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: loc, cart: [], mySizes: {} })); sessionStorage.setItem("seeded", "1"); } }, locale);
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && log(locale, "console:", m.text().slice(0, 200)));
  let release; const held = new Promise((r) => (release = r));
  await page.route("**/api/try-on", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { enabled: true, provider: "workers-ai", maxSide: 511, maxItems: 3 } });
    const sent = route.request().postDataJSON();
    log(locale, "subject:", sent.subject, "aspect:", sent.aspect);
    if (full) {
      writeFileSync(`preview-shots/send-0-person.jpg`, Buffer.from(sent.person.split(",")[1], "base64"));
      sent.items.forEach((it, i) => {
        writeFileSync(`preview-shots/send-${i + 1}.jpg`, Buffer.from(it.image.split(",")[1], "base64"));
        log("sent to AI", i + 1, it.kind, it.name, JSON.stringify(it.parts ?? null), it.layout ?? "");
      });
      writeFileSync("preview-shots/send-meta.json", JSON.stringify({ subject: sent.subject, aspect: sent.aspect, items: sent.items.map(({ image, ...rest }) => rest) }, null, 1));
    }
    await held;
    const image = real ?? sent.person.split(",")[1];
    return route.fulfill({ json: { image: `data:image/jpeg;base64,${image}`, provider: "workers-ai" } });
  });
  await page.goto(`${BASE}/create-your-look`, { waitUntil: "networkidle", timeout: 120000 });
  const pick = page.getByRole("button", { name: /Выбрать этот лук|Shu obrazni tanlash|Choose this look/ });
  await pick.first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(3000);
  log(locale, "looks on page:", await pick.count());
  await pick.nth(Math.min(lookIndex, (await pick.count()) - 1)).click();
  await page.waitForTimeout(2000);
  const tryBtn = page.getByRole("button", { name: /Примерить: на себе|Kiyib ko'rish: o'zingizda/ }).first();
  await tryBtn.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `preview-shots/${locale}-0-knopka.png` });
  await tryBtn.click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/${locale}-1-okno-foto.png` });
  await page.getByRole("radio", { name: /На манекене|Manekenda/ }).click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `preview-shots/${locale}-2-okno-maneken.png` });
  if (!full) { await context.close(); return; }
  await page.getByRole("button", { name: /Надеть на манекен/ }).click();
  await page.waitForTimeout(2500);
  const card = page.locator("#try-on");
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/${locale}-3-gotovitsya.png` });
  release();
  await page.waitForTimeout(3000);
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `preview-shots/${locale}-4-gotovo.png` });
  await page.screenshot({ path: `preview-shots/${locale}-5-gotovo-full.png`, fullPage: true });
  await context.close();
}

await run("ru", 0, true);
await run("uz", 0, false);
await browser.close();
