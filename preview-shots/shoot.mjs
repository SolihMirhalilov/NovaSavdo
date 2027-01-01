// Preview only. Runs the site locally with a FAKE Supabase (every request is answered here from made-up
// demo data) and photographs the seller finance page, the support chat and the two new admin pages.
// Nothing reaches the live database.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const BASE = "http://localhost:5173";
const SHOP = "44444444-4444-4444-4444-444444444444", SHOP2 = "55555555-5555-5555-5555-555555555555";
const now = new Date();
const ym = (back) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1)); return d.toISOString().slice(0, 10); };
const iso = (back, day, h = 11) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, day, h - 5, 20)); return d.toISOString(); };
const base = { logo: null, description: null, instagram: "gulnora.stil", tg_channel: null, commission_free_until: null, contact_name: "Гульнора", published_at: iso(6, 1), phone: "+998901234567", telegram: "@gulnora_stil", is_default: false, is_own: false, commission_percent: 15, created_at: iso(6, 1), updated_at: iso(6, 1) };
const sellers = [
  { ...base, id: SHOP, name: "Gulnora Stil", slug: "gulnora-stil", sku_prefix: "GS", status: "active" },
  { ...base, id: SHOP2, name: "Demo Kids", slug: "demo-kids", sku_prefix: "DK", status: "active", contact_name: "Азиз" },
];
// month rows as seller_finance_months returns them
const months = [];
const sales = [[5, 2400000, 8], [4, 3100000, 11], [3, 2750000, 9], [2, 4200000, 14], [1, 5600000, 19], [0, 1800000, 6]];
for (const [b, amt, cnt] of sales) {
  months.push({ seller_id: SHOP, month: ym(b), kind: "sales", category: b === 0 ? "open" : "received", amount: amt, commission: Math.round(amt * 0.15), items: cnt + 3, cnt });
  months.push({ seller_id: SHOP2, month: ym(b), kind: "sales", category: "received", amount: Math.round(amt / 3), commission: Math.round(amt / 20), items: 4, cnt: 3 });
}
const entries = [];
let n = 0;
const add = (back, day, direction, category, amount, note) => (back === 0 && day > now.getUTCDate() ? 0 : entries.push({ id: `e${++n}`, seller_id: SHOP, entry_date: iso(back, day).slice(0, 10), direction, category, amount, note, created_by: null, created_at: iso(back, day), updated_at: iso(back, day) }));
for (const b of [5, 4, 3, 2, 1, 0]) {
  add(b, b === 0 ? 1 : 3, "expense", "goods", 900000 + b * 50000, "Закупка ткани и фурнитуры");
  add(b, 8, "expense", "logistics", 180000, "Доставка BTS");
  add(b, 12, "expense", "marketing", b === 1 ? 700000 : 300000, "Реклама в Instagram");
  add(b, 15, "expense", "rent", 500000, "Аренда мастерской");
  add(b, 25, "expense", "tax", 120000, "Налог с оборота");
  if (b % 2 === 0) add(b, 20, "income", "offline_sales", 650000, "Продажи в шоуруме");
}
for (const e of entries) months.push({ seller_id: SHOP, month: e.entry_date.slice(0, 8) + "01", kind: e.direction, category: e.category, amount: e.amount, commission: 0, items: 0, cnt: 1 });
const ADMIN = "aaaaaaaa-0000-0000-0000-000000000001", SELLER = "bbbbbbbb-0000-0000-0000-000000000001";
const messages = [
  { id: "m1", seller_id: SHOP, from_admin: false, author_id: SELLER, body: "Здравствуйте! Когда придёт выплата за прошлую неделю?", created_at: iso(0, 1, 10), read_at: iso(0, 1, 10), notified_at: null },
  { id: "m2", seller_id: SHOP, from_admin: true, author_id: ADMIN, body: "Здравствуйте, Гульнора! Выплата уйдёт в пятницу, сумма видна в разделе «Деньги».", created_at: iso(0, 1, 11), read_at: null, notified_at: null },
  { id: "m3", seller_id: SHOP2, from_admin: false, author_id: SELLER, body: "Можно ли поднять мои товары на главную?", created_at: iso(0, 1, 12), read_at: null, notified_at: null },
];
function jwt(sub) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "HS256", typ: "JWT" })}.${b({ sub, role: "authenticated", aud: "authenticated", exp: 4102444800 })}.sig`;
}
function session(id, email) {
  const user = { id, email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "google" }, user_metadata: { full_name: "Гульнора" }, created_at: iso(6, 1) };
  return { access_token: jwt(id), token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "demo", user };
}
async function open(browser, who, width, height, locale) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: "ru-RU", deviceScaleFactor: 2, hasTouch: width < 1000, timezoneId: "Asia/Tashkent" });
  const s = who === "admin" ? session(ADMIN, "admin@demo") : session(SELLER, "shop@demo");
  await ctx.addInitScript(([k, v, loc]) => {
    localStorage.setItem(k, v);
    localStorage.setItem("nuqta.seller.current", "");
    if (loc) localStorage.setItem("nova-store-v1", JSON.stringify({ locale: loc }));
  }, ["sb-mock-auth-token", JSON.stringify(s), locale]);
  await ctx.route(/mock\.supabase\.co/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const one = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const send = (data) => {
      const k = Array.isArray(data) ? data.length : 1;
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "content-range": `0-${Math.max(0, k - 1)}/${k}`, "access-control-allow-origin": "*", "access-control-expose-headers": "content-range" }, body: req.method() === "HEAD" ? "" : JSON.stringify(one && Array.isArray(data) ? data[0] ?? null : data) });
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (p.startsWith("/auth/v1/user")) return send(s.user);
    if (p.startsWith("/auth/v1/")) return send({});
    const name = p.replace(/^\/rest\/v1\//, "");
    const sp = url.searchParams;
    switch (name) {
      case "user_roles": return send(who === "admin" ? [{ role: "admin" }] : [{ role: "customer" }]);
      case "seller_members": return send(who === "admin" ? [] : [{ seller_id: SHOP }]);
      case "sellers": return send(who === "admin" ? (sp.get("status") === "eq.draft" ? [] : sellers) : sellers.filter((x) => x.id === SHOP));
      case "rpc/seller_finance_months": {
        const body = JSON.parse(req.postData() || "{}");
        const ids = body._sellers ?? [SHOP];
        return send(months.filter((m) => ids.includes(m.seller_id) && m.month >= body._from.slice(0, 8) + "01" && m.month <= body._to));
      }
      case "seller_finance_entries": {
        if (req.method() !== "GET") return send([{ id: "new" }]);
        const from = (sp.get("entry_date") ?? "").replace("gte.", "");
        return send(entries.filter((e) => !from.startsWith("20") || e.entry_date >= from).sort((a, b) => b.entry_date.localeCompare(a.entry_date)));
      }
      case "support_messages": {
        let list = messages;
        const sid = sp.get("seller_id"); if (sid) list = list.filter((m) => "eq." + m.seller_id === sid);
        const fa = sp.get("from_admin"); if (fa) list = list.filter((m) => "eq." + m.from_admin === fa);
        if (sp.get("read_at") === "is.null") list = list.filter((m) => !m.read_at);
        if (who === "seller") list = list.filter((m) => m.seller_id === SHOP);
        return send([...list].sort((a, b) => a.created_at.localeCompare(b.created_at)));
      }
      case "rpc/admin_support_threads": return send([
        { seller_id: SHOP2, seller_name: "Demo Kids", seller_status: "active", last_body: messages[2].body, last_at: messages[2].created_at, last_from_admin: false, unread: 1, total: 1 },
        { seller_id: SHOP, seller_name: "Gulnora Stil", seller_status: "active", last_body: messages[1].body, last_at: messages[1].created_at, last_from_admin: true, unread: 0, total: 2 },
      ]);
      case "rpc/support_mark_read": return send(null);
      case "rpc/seller_support_send": case "rpc/admin_support_send": log(who, "send", req.postData()); return send("x");
      case "rpc/shop_readiness": return send([{ seller_id: SHOP, products: 12, active_products: 12, with_photo: 12, in_stock: 10, has_logo: true, has_description: true, has_phone: true, telegram_linked: true }]);
      case "rpc/seller_balances": return send([]);
      default: return send([]);
    }
  });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && log(who, width, "console:", m.text().slice(0, 200)));
  page.on("pageerror", (e) => log(who, width, "pageerror:", String(e).slice(0, 200)));
  return { ctx, page };
}
const text = async (page) => (await page.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
const browser = await chromium.launch();
const shots = [
  ["seller", 390, 844, "/seller/finance", "finance-phone-ru", "ru", "full"],
  ["seller", 1440, 900, "/seller/finance", "finance-desktop-ru", "ru", "full"],
  ["seller", 390, 844, "/seller/finance", "finance-phone-uz", null, "full"],
  ["seller", 1440, 900, "/seller/finance", "finance-desktop-en", "en", "view"],
  ["seller", 390, 844, "/seller/finance", "finance-phone-form", "ru", "form"],
  ["seller", 390, 844, "/seller/support", "support-phone-ru", "ru", "view"],
  ["seller", 1440, 900, "/seller/support", "support-desktop-ru", "ru", "view"],
  ["seller", 390, 844, "/seller", "seller-phone-menu", "ru", "menu"],
  ["admin", 1440, 900, "/admin/support?shop=" + SHOP2, "admin-support-desktop", "ru", "view"],
  ["admin", 390, 844, "/admin/support", "admin-support-phone", "ru", "view"],
  ["admin", 1440, 900, "/admin/seller-finance", "admin-finance-desktop", "ru", "full"],
  ["admin", 390, 844, "/admin/seller-finance", "admin-finance-phone", "ru", "full"],
];
for (const [who, w, h, path, name, locale, what] of shots) {
  try {
    const { ctx, page } = await open(browser, who, w, h, locale);
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(3000);
    if (what === "full") await page.screenshot({ path: `preview-shots/${name}.png`, fullPage: true });
    else if (what === "view") await page.screenshot({ path: `preview-shots/${name}.png` });
    else if (what === "menu") {
      await page.locator('button[aria-label]').first().click().catch(() => {});
      await page.waitForTimeout(800);
      await page.screenshot({ path: `preview-shots/${name}.png` });
    } else if (what === "form") {
      await page.getByRole("button", { name: /Добавить запись/ }).first().click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `preview-shots/${name}.png` });
    }
    log(name, "ok at", page.url(), ":", await text(page));
    await ctx.close();
  } catch (e) { log(name, "error:", String(e).slice(0, 300)); }
}
await browser.close();
