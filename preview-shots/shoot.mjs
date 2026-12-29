// Preview only. Runs the site locally with a FAKE Supabase (every request is answered here from made-up
// demo data), signs in as a demo seller or a demo admin, and photographs the seller cabinet and the admin
// sellers page. Nothing reaches the live database.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const BASE = "http://localhost:5173";
const OWN = "11111111-1111-1111-1111-111111111111", EXT = "22222222-2222-2222-2222-222222222222", EM = "33333333-3333-3333-3333-333333333333";
const day = (d) => `2026-12-${String(d).padStart(2, "0")}T10:15:00+05:00`;
const sellers = [
  { id: OWN, name: "XWAY", slug: "xway", sku_prefix: "XW", logo: null, phone: null, telegram: null, status: "active", is_default: true, is_own: true, commission_percent: 0, commission_free_until: null, created_at: day(1), updated_at: day(1) },
  { id: EM, name: "EMERALDS", slug: "emeralds", sku_prefix: "EM", logo: null, phone: null, telegram: null, status: "active", is_default: false, is_own: true, commission_percent: 0, commission_free_until: null, created_at: day(1), updated_at: day(1) },
  { id: EXT, name: "Демо-магазин", slug: "demo", sku_prefix: "DM", logo: null, phone: "+998900000000", telegram: "@demo", status: "active", is_default: false, is_own: false, commission_percent: 15, commission_free_until: null, created_at: day(20), updated_at: day(20) },
];
const part = (id, order, num, status, total, commission, d) => ({ id, order_id: order, seller_id: EXT, status, items_count: 1, subtotal: total, discount: 0, total, order_number: num, commission_percent: commission ? 15 : 0, commission, payout: total - commission, seller_note: null, status_changed_at: null, created_at: day(d), updated_at: day(d), orders: null });
const parts = [
  part("p1", "o1", 1042, "new", 320000, 48000, 29),
  part("p2", "o2", 1038, "confirmed", 180000, 27000, 28),
  part("p3", "o3", 1031, "handed_over", 450000, 67500, 26),
];
const line = (id, order, name, size, price) => ({ id, order_id: order, seller_id: EXT, name, size, color: "чёрный", quantity: 1, price, original_price: price, product_id: null });
const lines = [line("l1", "o1", "Демо-куртка", "M", 320000), line("l2", "o2", "Демо-рубашка", "L", 180000), line("l3", "o3", "Демо-пальто", "S", 450000)];
const balances = [
  { seller_id: EM, seller_name: "EMERALDS", is_own: true, earned_total: 2400000, earned_commission: 0, earned_payout: 2400000, pending_total: 600000, pending_payout: 600000, paid: 0, due: 2400000 },
  { seller_id: EXT, seller_name: "Демо-магазин", is_own: false, earned_total: 1250000, earned_commission: 187500, earned_payout: 1062500, pending_total: 500000, pending_payout: 425000, paid: 700000, due: 362500 },
  { seller_id: OWN, seller_name: "XWAY", is_own: true, earned_total: 5800000, earned_commission: 0, earned_payout: 5800000, pending_total: 900000, pending_payout: 900000, paid: 0, due: 5800000 },
];
const payouts = [
  { id: "y1", seller_id: EXT, amount: 500000, paid_on: "2026-12-20", note: "Перевод на карту", created_by: null, created_at: day(20) },
  { id: "y2", seller_id: EXT, amount: 200000, paid_on: "2026-12-27", note: "Наличными", created_by: null, created_at: day(27) },
];
const products = [
  { id: "pr1", slug: "demo-kurtka", sku: "DM-0001", name_ru: "Демо-куртка", name_uz: "Demo kurtka", price: 320000, is_active: true, seller_id: EXT, category_id: "c1", brands: null, product_images: [], product_outfit_images: [], inventory: { quantity: 4 }, created_at: day(20) },
  { id: "pr2", slug: "demo-rubashka", sku: "DM-0002", name_ru: "Демо-рубашка", name_uz: "Demo ko'ylak", price: 180000, is_active: true, seller_id: EXT, category_id: "c1", brands: null, product_images: [], product_outfit_images: [], inventory: { quantity: 0 }, created_at: day(21) },
];

function jwt(sub) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "HS256", typ: "JWT" })}.${b({ sub, role: "authenticated", aud: "authenticated", exp: 4102444800 })}.sig`;
}
function session(id, email) {
  const user = { id, email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "email" }, user_metadata: {}, created_at: day(1) };
  return { access_token: jwt(id), token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "demo", user };
}

async function open(browser, who, width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: "ru-RU", deviceScaleFactor: 2, hasTouch: width < 1000 });
  const s = who === "admin" ? session("aaaaaaaa-0000-0000-0000-000000000001", "admin@demo") : session("bbbbbbbb-0000-0000-0000-000000000001", "shop@demo");
  await ctx.addInitScript(([k, v]) => { localStorage.setItem(k, v); localStorage.setItem("nuqta.seller.current", ""); }, ["sb-mock-auth-token", JSON.stringify(s)]);
  await ctx.route(/mock\.supabase\.co/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const one = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const send = (data) => route.fulfill({ status: 200, contentType: "application/json", headers: { "content-range": `0-${Math.max(0, (Array.isArray(data) ? data.length : 1) - 1)}/*`, "access-control-allow-origin": "*" }, body: JSON.stringify(one && Array.isArray(data) ? data[0] ?? null : data) });
    if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p.startsWith("/auth/v1/user")) return send(s.user);
    if (p.startsWith("/auth/v1/")) return send({});
    const name = p.replace(/^\/rest\/v1\//, "");
    if (req.method() !== "GET" && req.method() !== "HEAD" && !name.startsWith("rpc/")) return send([]);
    switch (name) {
      case "user_roles": return send(who === "admin" ? [{ role: "admin" }] : [{ role: "customer" }]);
      case "seller_members": return send(who === "admin" ? [] : [{ seller_id: EXT }]);
      case "sellers": return send(who === "admin" ? sellers : sellers.filter((x) => x.id === EXT));
      case "seller_orders": return send(parts);
      case "order_items": return send(lines);
      case "seller_payouts": return send(payouts);
      case "products": return send(who === "admin" ? [...products, ...products, { ...products[0], seller_id: OWN }] : products);
      case "categories": return send([{ id: "c1", name_ru: "Мужское", parent_id: null }]);
      case "rpc/seller_balances": return send(who === "admin" ? balances : balances.filter((b) => b.seller_id === EXT));
      case "rpc/admin_seller_members": return send([{ user_id: "u1", email: "shop@demo", created_at: day(20) }]);
      default: return send([]);
    }
  });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && log(who, width, "console:", m.text().slice(0, 200)));
  page.on("pageerror", (e) => log(who, width, "pageerror:", String(e).slice(0, 200)));
  return { ctx, page };
}

const browser = await chromium.launch();
const shots = [
  ["seller", 1440, 900, "/seller", "seller-desktop-orders"],
  ["seller", 390, 844, "/seller", "seller-phone-orders"],
  ["seller", 1440, 900, "/seller/money", "seller-desktop-money"],
  ["seller", 390, 844, "/seller/money", "seller-phone-money"],
  ["seller", 1440, 900, "/seller/products", "seller-desktop-products"],
  ["admin", 1440, 900, "/admin/sellers", "admin-desktop-sellers"],
];
for (const [who, w, h, path, name] of shots) {
  try {
    const { ctx, page } = await open(browser, who, w, h);
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `preview-shots/${name}.png`, fullPage: true });
    log(name, "ok:", (await page.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300));
    if (name === "admin-desktop-sellers") {
      await page.getByRole("button", { name: "Выплаты" }).nth(1).click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: "preview-shots/admin-desktop-payouts.png" });
      log("admin payouts modal ok");
    }
    await ctx.close();
  } catch (e) { log(name, "error:", String(e).slice(0, 300)); }
}
await browser.close();
