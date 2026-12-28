// Preview only, never merged. The real site runs locally with the real catalogue (read-only).
// The try-on endpoint is answered inside this browser: "enabled", and the AI answer is held back,
// so the placeholder stays on screen. No photo of a real person is used: the "photo" is a grey
// silhouette drawn here. For each pattern the placeholder's default is switched in the source and
// the dev server reloads.
import { chromium } from "playwright";
import { execSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync, readdirSync, renameSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const SRC = "src/components/shop/TryOnShimmer.tsx";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const browser = await chromium.launch();

async function run(pattern, withBadge) {
  writeFileSync(SRC, readFileSync(SRC, "utf8").replace(/const PATTERN: ShimmerPattern = "[a-z]+";/, `const PATTERN: ShimmerPattern = "${pattern}";`));
  await new Promise((r) => setTimeout(r, 4000));
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true,
  });
  await context.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: "ru", cart: [], mySizes: {} })); sessionStorage.setItem("seeded", "1"); } });
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && log(pattern, "console:", m.text().slice(0, 200)));
  page.on("response", (r) => r.url().includes("/mediapipe/") && log(pattern, "face finder file:", r.url().split("/").pop(), r.status()));
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/api/try-on", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { enabled: true, provider: "workers-ai", maxSide: 511, maxItems: 3 } });
    await held;
    return route.fulfill({ status: 503, json: { error: "disabled" } });
  });
  await page.goto(`${BASE}/create-your-look`, { waitUntil: "networkidle", timeout: 120000 });
  await page.getByRole("button", { name: /Выбрать этот лук/ }).first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: /Выбрать этот лук/ }).first().click();
  await page.waitForTimeout(2000);
  const tryBtn = page.getByRole("button", { name: /Примерить на себе/ }).first();
  await tryBtn.scrollIntoViewIfNeeded();
  await tryBtn.click();
  await page.waitForTimeout(1500);
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 600; c.height = 900;
    const x = c.getContext("2d"); x.fillStyle = "#e9e6df"; x.fillRect(0, 0, 600, 900); x.fillStyle = "#9a958c";
    x.beginPath(); x.arc(300, 170, 70, 0, Math.PI * 2); x.fill(); x.fillRect(200, 260, 200, 330); x.fillRect(215, 590, 70, 280); x.fillRect(315, 590, 70, 280);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  });
  await page.locator('input[type="file"]').setInputFiles({ name: "foto.jpg", mimeType: "image/jpeg", buffer: Buffer.from(b64, "base64") });
  await page.locator('[role="dialog"] input[type="checkbox"]').check();
  await page.waitForTimeout(600);
  if (withBadge) await page.screenshot({ path: "preview-shots/0-okno.png" });
  await page.getByRole("button", { name: /^Примерить$/ }).click();
  await page.waitForTimeout(2000);
  await page.locator("#try-on").scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 120));
  await page.waitForTimeout(800);
  const card = page.locator("#try-on");
  await card.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(400);
  const b = await card.boundingBox();
  const clip = { x: Math.max(0, b.x - 8), y: Math.max(0, b.y - 8), width: Math.min(390, b.width + 16), height: b.height + 16 };
  log(`${pattern} card box ${JSON.stringify(b)}`);
  await page.screenshot({ path: `preview-shots/${pattern}.png`, clip });
  // About 3 seconds of frames for a moving picture.
  mkdirSync(`preview-shots/f-${pattern}`, { recursive: true });
  for (let i = 0; i < 30; i++) {
    await page.screenshot({ path: `preview-shots/f-${pattern}/${String(i).padStart(2, "0")}.png`, clip, scale: "css" });
    await page.waitForTimeout(40);
  }
  try {
    execSync(`ffmpeg -y -loglevel error -framerate 10 -i preview-shots/f-${pattern}/%02d.png -vf "fps=10,scale=340:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse" -loop 0 preview-shots/${pattern}.gif`);
  } catch (e) { log("gif failed", String(e).slice(0, 200)); }
  if (withBadge) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('header a[href="/"]').first().click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: "preview-shots/znachok.png" });
    log("badge visible:", await page.getByText(/Примерка готовится/).isVisible());
  }
  release();
  await page.waitForTimeout(300);
  await context.close();

}

await run("girih", true);
await run("suzani", false);
await run("star", false);
await browser.close();
