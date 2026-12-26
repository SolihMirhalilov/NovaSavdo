// Preview only. Catalogue read from the real database; the quantity-discount scale, the cart,
// the admin sign-in and admin orders are faked inside this browser. Nothing is written to the database.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const log = [];
const say = (...a) => { const l = a.join(" "); console.log(l); log.push(l); };
const env = Object.fromEntries(readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => {
  const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
}));
const api = async (path) => (await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY } })).json();
const rows = await api("products?select=id,name_uz,price,colors,sizes&is_active=eq.true&order=created_at.desc&limit=60");
const pick = (re, not) => rows.find((r) => re.test(r.name_uz ?? "") && r.id !== not?.id) ?? rows[0];
const jacket = pick(/kurtka|bomber|palto/i), pants = pick(/shim|jinsi/i), shoes = pick(/krossovka|tufli|botinka/i), tee = pick(/futbolka|ko'ylak|sviter/i);
say("products", rows.length, jacket?.name_uz, pants?.name_uz, shoes?.name_uz, tee?.name_uz);

const TIERS = [{ minimum_quantity: 3, discount_percentage: 5 }, { minimum_quantity: 5, discount_percentage: 8 }, { minimum_quantity: 8, discount_percentage: 12 }];
const size = (p, fallback) => (p.sizes ?? [])[0] ?? fallback;
const item = (p, q, s) => ({ productId: p.id, quantity: q, color: (p.colors ?? [])[0], size: size(p, s) });
const BIG = [item(jacket, 1, "L"), item(pants, 2, "M"), item(tee, 1, "M"), item(shoes, 1, "42")]; // 5 items -> 8%
const SMALL = [item(jacket, 1, "L"), item(tee, 1, "M")]; // 2 items -> "add 1 more"

const browser = await chromium.launch();
async function shop(viewport, lang, cart) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const saved = { locale: lang, cart, profile: { name: "Aziz", phone: "+998901234567", address: "Toshkent" }, orders: [] };
  await context.addInitScript((v) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", v); sessionStorage.setItem("seeded", "1"); } }, JSON.stringify(saved));
  await context.route("**/rest/v1/quantity_discount_tiers*", (r) => r.fulfill({ json: TIERS }));
  await context.route("**/rest/v1/rpc/place_order*", (r) => { say("place_order body", r.request().postData()?.slice(0, 300)); return r.fulfill({ json: { id: "x", number: 1050, total: 0 } }); });
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && say("console:", m.text().slice(0, 200)));
  return page;
}
async function shot(page, path, full = true) {
  await page.getByTestId("quantity-discount-hint").first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `preview-shots/${path}.png`, fullPage: full });
  const row = await page.getByTestId("quantity-discount-row").first().textContent().catch(() => "");
  say(path, "| row:", row, "| hint:", await page.getByTestId("quantity-discount-hint").first().textContent());
}
for (const [viewport, dev] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const lang of ["uz", "ru", "en"]) {
    const page = await shop(viewport, lang, BIG);
    await page.goto(`${BASE}/cart`, { waitUntil: "networkidle", timeout: 120000 });
    await shot(page, `${dev}-${lang}-1-cart-5-items`);
    if (dev === "desktop" || lang === "uz") {
      await page.goto(`${BASE}/checkout`, { waitUntil: "networkidle", timeout: 120000 });
      await shot(page, `${dev}-${lang}-2-checkout`);
    }
    await page.context().close();
  }
  const page = await shop(viewport, "ru", SMALL);
  await page.goto(`${BASE}/cart`, { waitUntil: "networkidle", timeout: 120000 });
  await shot(page, `${dev}-ru-3-cart-2-items`);
  await page.context().close();
}

// Admin, with a fake signed-in admin.
const ref = new URL(env.VITE_SUPABASE_URL).hostname.split(".")[0];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
const day = (d, h) => new Date(Date.UTC(2026, 11, d, h, 15)).toISOString();
const user = { id: "99999999-9999-4999-8999-999999999999", aud: "authenticated", role: "authenticated", email: "admin@example.com", app_metadata: {}, user_metadata: {}, created_at: day(1, 1) };
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp, role: "authenticated", aud: "authenticated" })}.x`;
const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const adminTiers = TIERS.map((t, k) => ({ id: `cccccccc-cccc-4ccc-8ccc-00000000000${k}`, ...t, is_active: true, starts_at: "2026-12-26", ends_at: "2099-12-31", created_at: day(26, 9), updated_at: day(26, 9) }));
const oi = (p, q, k, j) => ({ id: `bbbbbbbb-bbbb-4bbb-8bbb-0000000000${k}${j}`, order_id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${k}`, product_id: p.id, name: p.name_uz, price: Math.round(Number(p.price) * 0.92), original_price: Number(p.price), quantity: q, size: null, color: null, delivery_stage: "china", china_departed_at: null, outfit_rule_id: null, outfit_discount_percent: 0, quantity_discount_percent: 8 });
const items0 = [oi(jacket, 1, 0, 0), oi(pants, 2, 0, 1), oi(tee, 1, 0, 2), oi(shoes, 1, 0, 3)];
const adminOrders = [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-000000000000", number: 1050, created_at: day(26, 9), customer_name: "Aziz Karimov", phone: "+998901234567", address: "Toshkent", comment: null,
  total: items0.reduce((s, i) => s + i.price * i.quantity, 0), status: "new", is_paid: false, customer_contacted: false, internal_note: null, cancelled_by: null, cancelled_at: null, customer_id: null, user_id: null, updated_at: day(26, 9), order_items: items0 }];
for (const [viewport, dev] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [`sb-${ref}-auth-token`, JSON.stringify(session)]);
  await context.route("**/auth/v1/**", (r) => r.fulfill({ json: r.request().url().includes("/user") ? user : session }));
  await context.route("**/rest/v1/user_roles*", (r) => r.fulfill({ json: [{ role: "admin" }] }));
  await context.route("**/rest/v1/quantity_discount_tiers*", (r) => r.fulfill({ json: r.request().method() === "GET" ? adminTiers : [] }));
  await context.route("**/rest/v1/orders*", (r) => r.fulfill({ json: adminOrders }));
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && say("admin console:", m.text().slice(0, 200)));
  await page.goto(`${BASE}/admin/quantity-discounts`, { waitUntil: "networkidle", timeout: 120000 });
  await page.getByText("Сейчас на сайте").first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/admin-${dev}-1-quantity-page.png`, fullPage: true });
  await page.getByRole("button", { name: /Qo'shish/ }).first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `preview-shots/admin-${dev}-2-new-tier.png` });
  await page.goto(`${BASE}/admin/orders`, { waitUntil: "networkidle", timeout: 120000 });
  await page.getByText("#1050").first().waitFor({ timeout: 90000 });
  await page.getByText("#1050").first().click();
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `preview-shots/admin-${dev}-3-order.png` });
  say(dev, "admin order line:", await page.getByText(/Скидка за количество/).first().textContent().catch(() => "missing"));
  await context.close();
}
await browser.close();
writeFileSync("preview-shots/log.txt", log.join("\n"));
