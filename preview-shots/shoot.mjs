// Preview only. Catalogue read from the real database; orders, statuses and the admin
// sign-in are faked inside this browser. Nothing is written to the database.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const log = [];
const say = (...a) => { const l = a.join(" "); console.log(l); log.push(l); };
const env = Object.fromEntries(readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => {
  const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
}));
const api = async (path) => (await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: env.VITE_SUPABASE_PUBLISHABLE_KEY } })).json();
const rows = await api("products?select=id,name_uz,price,colors&is_active=eq.true&order=created_at.desc&limit=40");
const pick = (re) => rows.find((r) => re.test(r.name_uz ?? "")) ?? rows[0];
const jacket = pick(/kurtka|bomber/i), pants = pick(/shim/i), shoes = pick(/krossovka|tufli|botinka/i);
say("products", rows.length, jacket?.name_uz, pants?.name_uz, shoes?.name_uz);

const PHONE = "+998901234567";
const item = (p, q, size) => ({ productId: p.id, name: p.name_uz, price: Number(p.price), quantity: q, color: (p.colors ?? [])[0], size });
const day = (d, h) => new Date(Date.UTC(2026, 11, d, h, 15)).toISOString();
const ORDERS = [
  { id: "11111111-1111-4111-8111-111111111111", number: 1043, customerName: "Aziz", phone: PHONE, items: [item(jacket, 1, "L"), item(pants, 1, "32")], status: "new", createdAt: day(26, 9) },
  { id: "22222222-2222-4222-8222-222222222222", number: 1031, customerName: "Aziz", phone: PHONE, items: [item(shoes, 1, "42")], status: "confirmed", createdAt: day(24, 13) },
  { id: "33333333-3333-4333-8333-333333333333", number: 1012, customerName: "Aziz", phone: PHONE, items: [item(pants, 2, "34")], status: "confirmed", createdAt: day(20, 11) },
].map((o) => ({ ...o, total: o.items.reduce((s, i) => s + i.price * i.quantity, 0) }));
// What the shop's database says now: the second order is being prepared, the third was cancelled by the shop.
const serverStatus = () => ({ [ORDERS[0].id]: ["new", null], [ORDERS[1].id]: ["processing", null], [ORDERS[2].id]: ["cancelled", "admin"] });

const browser = await chromium.launch();
async function shop(viewport, lang) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const saved = { locale: lang, cart: [], profile: { name: "Aziz", phone: PHONE, address: "Toshkent" }, orders: ORDERS };
  await context.addInitScript((v) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem("nova-store-v1", v); sessionStorage.setItem("seeded", "1"); } }, JSON.stringify(saved));
  const st = serverStatus();
  await context.route("**/rest/v1/rpc/my_order_statuses*", (r) => r.fulfill({ json: Object.entries(st).map(([id, [status, cancelled_by]]) => ({ id, status, cancelled_by })) }));
  await context.route("**/rest/v1/rpc/cancel_my_order*", (r) => {
    const { _order } = JSON.parse(r.request().postData() ?? "{}"); say("cancel_my_order", _order);
    st[_order] = ["cancelled", "customer"]; return r.fulfill({ json: "cancelled" });
  });
  const page = await context.newPage();
  page.on("console", (m) => m.type() === "error" && say("console:", m.text().slice(0, 200)));
  return page;
}

const CANCEL = /^(Отменить заказ|Buyurtmani bekor qilish|Cancel order)$/;
const YES = /Да, отменить|Ha, bekor qilish|Yes, cancel/;
for (const [viewport, dev] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  for (const lang of ["uz", "ru", "en"]) {
    const tag = `${dev}-${lang}`;
    const page = await shop(viewport, lang);
    await page.goto(`${BASE}/account`, { waitUntil: "networkidle", timeout: 120000 });
    await page.getByRole("button", { name: CANCEL }).first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `preview-shots/${tag}-1-orders.png`, fullPage: true });
    await page.getByRole("button", { name: CANCEL }).first().click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `preview-shots/${tag}-2-confirm.png` });
    await page.getByRole("button", { name: YES }).click();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `preview-shots/${tag}-3-cancelled.png` });
    say(tag, "cancel buttons left:", await page.getByRole("button", { name: CANCEL }).count());
    await page.context().close();
  }
}

// Admin, with a fake signed-in admin and fake orders.
const ref = new URL(env.VITE_SUPABASE_URL).hostname.split(".")[0];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600 * 24;
const user = { id: "99999999-9999-4999-8999-999999999999", aud: "authenticated", role: "authenticated", email: "admin@example.com", app_metadata: {}, user_metadata: {}, created_at: day(1, 1) };
const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp, role: "authenticated", aud: "authenticated" })}.x`;
const session = { access_token: token, refresh_token: "r", token_type: "bearer", expires_in: 86400, expires_at: exp, user };
const adminOrders = [
  { n: 1043, name: "Aziz Karimov", phone: "+998901234567", status: "cancelled", by: "customer", at: day(26, 10), items: [[jacket, 1], [pants, 1]] },
  { n: 1042, name: "Dilnoza Yusupova", phone: "+998935557788", status: "new", items: [[shoes, 1]] },
  { n: 1041, name: "Jasur Aliyev", phone: "+998977001122", status: "confirmed", items: [[pants, 2]] },
].map((o, k) => ({
  id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${k}`, number: o.n, created_at: day(26 - k, 9), customer_name: o.name, phone: o.phone, address: "Toshkent, Chilonzor", comment: null,
  total: o.items.reduce((s, [p, q]) => s + Number(p.price) * q, 0), status: o.status, is_paid: false, customer_contacted: k === 2, internal_note: null,
  cancelled_by: o.by ?? null, cancelled_at: o.at ?? null, customer_id: null, user_id: null, updated_at: day(26, 9),
  order_items: o.items.map(([p, q], j) => ({ id: `bbbbbbbb-bbbb-4bbb-8bbb-0000000000${k}${j}`, order_id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${k}`, product_id: p.id, name: p.name_uz, price: Number(p.price), original_price: Number(p.price), quantity: q, size: null, color: (p.colors ?? [])[0] ?? null, delivery_stage: "china", china_departed_at: null, outfit_rule_id: null, outfit_discount_percent: 0 })),
}));
for (const [viewport, dev] of [[{ width: 1280, height: 900 }, "desktop"], [{ width: 390, height: 844 }, "phone"]]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  await context.addInitScript(([k, v]) => localStorage.setItem(k, v), [`sb-${ref}-auth-token`, JSON.stringify(session)]);
  await context.route("**/auth/v1/**", (r) => r.fulfill({ json: r.request().url().includes("/user") ? user : session }));
  await context.route("**/rest/v1/user_roles*", (r) => r.fulfill({ json: [{ role: "admin" }] }));
  const data = structuredClone(adminOrders);
  await context.route("**/rest/v1/orders*", (r) => {
    const req = r.request();
    if (req.method() === "PATCH") {
      const body = JSON.parse(req.postData() ?? "{}"); const id = new URL(req.url()).searchParams.get("id")?.replace("eq.", "");
      const o = data.find((x) => x.id === id); say("admin PATCH", o?.number, JSON.stringify(body));
      if (o) { Object.assign(o, body); if (body.status === "cancelled") { o.cancelled_by = "admin"; o.cancelled_at = new Date().toISOString(); } }
      return r.fulfill({ json: o ? [o] : [] });
    }
    return r.fulfill({ json: data });
  });
  const page = await context.newPage();
  page.on("dialog", (d) => { say("dialog:", d.message()); void d.accept(); });
  page.on("console", (m) => m.type() === "error" && say("admin console:", m.text().slice(0, 200)));
  await page.goto(`${BASE}/admin/orders`, { waitUntil: "networkidle", timeout: 120000 });
  await page.getByText("#1042").first().waitFor({ timeout: 90000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/admin-${dev}-1-list.png`, fullPage: true });
  await page.getByText("#1042").first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `preview-shots/admin-${dev}-2-order.png` });
  await page.getByRole("button", { name: /Buyurtmani bekor qilish/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `preview-shots/admin-${dev}-3-cancelled.png` });
  await context.close();
}
await browser.close();
writeFileSync("preview-shots/log.txt", log.join("\n"));
