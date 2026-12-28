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
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true,
    recordVideo: { dir: "preview-shots/video", size: { width: 390, height: 844 } },
  });
  await context.addInitScript(() => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", JSON.stringify({ locale: "ru", cart: [], mySizes: {} })); sessionStorage.setItem("seeded", "1"); } });
  const page = await context.newPage();
  const t0 = Date.now();
  page.on("console", (m) => m.type() === "error" && log(pattern, "console:", m.text().slice(0, 200)));
  page.on("response", (r) => r.url().includes("/mediapipe/") && log(pattern, "face finder file:", r.url().split("/").pop(), r.status()));
  let release;
  const held = new Promise((r) => (release = r));
  await page.route("**/api/try-on", async (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: { enabled: true, provider: "workers-ai", maxSide: 511, maxItems: 3 } });
    const sent = route.request().postDataJSON();
    sent.items.forEach((it, i) => {
      writeFileSync(`preview-shots/ii-${i + 1}.jpg`, Buffer.from(it.image.split(",")[1], "base64"));
      log("sent to AI", i + 1, it.kind, JSON.stringify(it.parts?.map((p) => p.kind) ?? null), it.layout ?? "");
    });
    await held;
    return route.fulfill({ json: { image: `data:image/jpeg;base64,${fakeResult}`, provider: "workers-ai" } });
  });
  const fakeResult = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = 576; c.height = 864;
    const x = c.getContext("2d"); x.fillStyle = "#ece8df"; x.fillRect(0, 0, 576, 864);
    x.fillStyle = "#c9b8a0"; x.beginPath(); x.arc(288, 160, 64, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#1c2a5a"; x.fillRect(188, 245, 200, 320);
    x.fillStyle = "#9aa0a8"; x.fillRect(203, 565, 70, 250); x.fillRect(303, 565, 70, 250);
    x.fillStyle = "#111"; x.fillRect(195, 810, 85, 30); x.fillRect(296, 810, 85, 30);
    return c.toDataURL("image/jpeg", 0.9).split(",")[1];
  }).catch(() => "");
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
  await page.screenshot({ path: "preview-shots/0-okno.png" });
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
  const tStart = (Date.now() - t0) / 1000;
  await page.waitForTimeout(7000);
  release();
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `preview-shots/${pattern}-gotovo.png`, clip });
  const tEnd = (Date.now() - t0) / 1000;
  if (withBadge) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.locator('header a[href="/"]').first().click();
    await page.waitForTimeout(5000);
    await page.screenshot({ path: "preview-shots/znachok.png" });
    log("badge visible:", await page.getByText(/Примерка готовится/).isVisible());
  }
  await page.waitForTimeout(300);
  const video = page.video();
  await context.close();
  const src = await video.path();
  const c = `crop=${Math.round(clip.width)}:${Math.round(clip.height)}:${Math.round(clip.x)}:${Math.round(clip.y)}`;
  try {
    execSync(`ffmpeg -y -loglevel error -ss ${tStart.toFixed(2)} -t ${(tEnd - tStart).toFixed(2)} -i ${src} -vf "${c},scale=680:-2:flags=lanczos" -c:v libx264 -pix_fmt yuv420p -movflags +faststart preview-shots/${pattern}.mp4`);
    execSync(`ffmpeg -y -loglevel error -ss ${tStart.toFixed(2)} -t ${(tEnd - tStart).toFixed(2)} -i ${src} -vf "${c},fps=15,scale=340:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96[p];[b][p]paletteuse" -loop 0 preview-shots/${pattern}.gif`);
  } catch (e) { log("video failed", String(e).slice(0, 300)); }

}

await run("girih", false);
await browser.close();
