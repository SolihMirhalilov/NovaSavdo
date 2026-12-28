import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const out = [];
const browser = await chromium.launch();
for (const path of ["/", "/catalog", "/cart", "/about"]) {
  const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") out.push(`[${path}] console.${m.type()}: ${m.text().slice(0, 6000)}`); });
  page.on("pageerror", (e) => out.push(`[${path}] pageerror: ${String(e.stack || e).slice(0, 6000)}`));
  await page.goto("http://127.0.0.1:5173" + path, { waitUntil: "networkidle", timeout: 120000 });
  await page.waitForTimeout(2000);
  await page.close();
}
await browser.close();
writeFileSync("preview-shots/diag.txt", out.join("\n\n"));
