// Preview only, never merged. The real site runs locally with the real catalogue (read-only).
// The try-on endpoint is answered inside this browser: "enabled", and the AI answer is held back,
// so the shimmering placeholder stays on screen. No photo of a real person is used: the "photo" is a
// grey silhouette drawn here.
import { chromium } from "playwright";
import { appendFileSync, readdirSync, renameSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true,
  recordVideo: { dir: "preview-shots/video", size: { width: 390, height: 844 } },
});
await context.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: "ru", cart: [], mySizes: {} })); sessionStorage.setItem("seeded", "1"); } });
const page = await context.newPage();
page.on("console", (m) => m.type() === "error" && log("console:", m.text().slice(0, 200)));

let release;
const held = new Promise((r) => (release = r));
await page.route("**/api/try-on", async (route) => {
  if (route.request().method() === "GET") return route.fulfill({ json: { enabled: true, provider: "workers-ai", maxSide: 511, maxItems: 3 } });
  await held;
  return route.fulfill({ status: 503, json: { error: "disabled" } });
});

await page.goto(`${BASE}/create-your-look`, { waitUntil: "networkidle", timeout: 120000 });
await page.getByRole("button", { name: /Выбрать этот лук/ }).first().waitFor({ timeout: 90000 });
await page.waitForTimeout(4000);
await page.getByRole("button", { name: /Выбрать этот лук/ }).first().click();
await page.waitForTimeout(2500);
const tryBtn = page.getByRole("button", { name: /Примерить на себе/ }).first();
await tryBtn.scrollIntoViewIfNeeded();
await tryBtn.click();
await page.waitForTimeout(1500);

// A grey silhouette as the "photo".
const b64 = await page.evaluate(() => {
  const c = document.createElement("canvas"); c.width = 600; c.height = 900;
  const x = c.getContext("2d"); x.fillStyle = "#e9e6df"; x.fillRect(0, 0, 600, 900); x.fillStyle = "#9a958c";
  x.beginPath(); x.arc(300, 170, 70, 0, Math.PI * 2); x.fill(); x.fillRect(200, 260, 200, 330); x.fillRect(215, 590, 70, 280); x.fillRect(315, 590, 70, 280);
  return c.toDataURL("image/jpeg", 0.9).split(",")[1];
});
await page.locator('input[type="file"]').setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") });
await page.locator('[role="dialog"] input[type="checkbox"]').check();
await page.waitForTimeout(800);
await page.screenshot({ path: "preview-shots/1-okno.png" });

await page.getByRole("button", { name: /^Примерить$/ }).click();
await page.waitForTimeout(2500);
await page.locator("#try-on").scrollIntoViewIfNeeded();
await page.waitForTimeout(600);
await page.screenshot({ path: "preview-shots/2-zaglushka-a.png" });
await page.waitForTimeout(1500);
await page.screenshot({ path: "preview-shots/3-zaglushka-b.png" });
await page.locator("#try-on").screenshot({ path: "preview-shots/4-zaglushka-krupno.png" });

// Another page, opened inside the site so the try-on keeps running.
await page.evaluate(() => window.scrollTo(0, 0));
const home = page.locator('header a[href="/"]').first();
await home.click();
await page.waitForTimeout(5000);
await page.screenshot({ path: "preview-shots/5-znachok-na-glavnoy.png" });
log("badge visible:", await page.getByText(/Примерка готовится/).isVisible());

release();
// Does the look page overflow sideways on a real phone (mobile viewport rules)? Logged only.
{
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await m.newPage();
  await p.goto(`${BASE}/create-your-look`, { waitUntil: "networkidle", timeout: 120000 });
  await p.waitForTimeout(6000);
  log("mobile look page width:", await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth, [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > 395).slice(0, 5).map((e) => e.tagName + "." + String(e.className).slice(0, 80)).join(" | ")].join(" ")));
  await m.close();
}
await page.waitForTimeout(500);
await context.close();
await browser.close();
for (const f of readdirSync("preview-shots/video")) renameSync(`preview-shots/video/${f}`, "preview-shots/video.webm");
