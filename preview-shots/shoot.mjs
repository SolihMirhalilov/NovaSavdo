// Preview only, never merged. Real site run locally with the real catalogue (read-only).
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();

async function openSwap(page, locale) {
  await page.goto(`${BASE}/create-your-look`, { waitUntil: "networkidle", timeout: 120000 });
  const pick = page.getByRole("button", { name: /Выбрать этот лук|Shu obrazni tanlash|Choose this look/ });
  await pick.first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(2500);
  const swap = page.getByRole("button", { name: /^(Заменить|Almashtirish|Swap)$/ });
  log(locale, "swap buttons:", await swap.count());
  // the outerwear row, like the user's screenshot, else the first
  const rows = await swap.count();
  let idx = 0;
  for (let i = 0; i < rows; i++) {
    const t = await swap.nth(i).locator("xpath=ancestor::div[contains(@class,'items-center')][2]").innerText().catch(() => "");
    if (/ВЕРХНЯЯ|USTKI|OUTER/i.test(t)) { idx = i; break; }
  }
  await swap.nth(idx).click();
  await page.waitForTimeout(1500);
  return swap.nth(idx);
}

async function desktop(locale) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 860 } });
  await context.addInitScript((loc) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: loc, cart: [], mySizes: {} })); sessionStorage.setItem("seeded", "1"); } }, locale);
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && log(locale, "console:", m.text().slice(0, 200)));
  const swap = await openSwap(page, locale);
  await swap.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(600);
  const right = page.getByRole("button", { name: /Прокрутить вправо|O'ngga surish|Scroll right/ });
  log(locale, "right arrows:", await right.count(), "visible:", await right.first().isVisible().catch(() => false));
  await page.screenshot({ path: `preview-shots/${locale}-pc-1-otkryto.png` });
  await right.first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `preview-shots/${locale}-pc-2-strelka.png` });
  const left = page.getByRole("button", { name: /Прокрутить влево|Chapga surish|Scroll left/ });
  log(locale, "left arrow after click:", await left.count());
  // mouse wheel over the row
  const box = await right.first().boundingBox();
  if (box) {
    await page.mouse.move(box.x - 200, box.y);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `preview-shots/${locale}-pc-3-koleso.png` });
  }
  await context.close();
}

async function phone() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await context.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: "ru", cart: [], mySizes: {} })); sessionStorage.setItem("seeded", "1"); } });
  const page = await context.newPage();
  const swap = await openSwap(page, "ru-phone");
  await swap.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(600);
  const right = page.getByRole("button", { name: /Прокрутить вправо/ });
  log("phone right arrow visible:", await right.first().isVisible().catch(() => false));
  await page.screenshot({ path: `preview-shots/ru-phone.png` });
  await context.close();
}

await desktop("ru");
await desktop("uz");
await phone();
await browser.close();
