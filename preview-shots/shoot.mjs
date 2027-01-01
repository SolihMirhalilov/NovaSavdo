// Preview only. Runs the site locally with a FAKE Supabase (every request is answered here from made-up
// demo data) and photographs the new seller flow: the /sellers page, opening a shop, the cabinet of a shop
// that waits for publishing, and the admin sellers page. Nothing reaches the live database.
import { chromium } from "playwright";
import { appendFileSync } from "node:fs";
const log = (...a) => { console.log(...a); appendFileSync("preview-shots/log.txt", a.join(" ") + "\n"); };
const BASE = "http://localhost:5173";
const OWN = "11111111-1111-1111-1111-111111111111", EXT = "22222222-2222-2222-2222-222222222222", EM = "33333333-3333-3333-3333-333333333333", DRAFT = "44444444-4444-4444-4444-444444444444";
const day = (d) => `2026-12-${String(d).padStart(2, "0")}T10:15:00+05:00`;
const base = { logo: null, description: null, instagram: null, tg_channel: null, commission_free_until: null, contact_name: null, published_at: day(1) };
const sellers = [
  { ...base, id: OWN, name: "XWAY", slug: "xway", sku_prefix: "XW", phone: null, telegram: null, status: "active", is_default: true, is_own: true, commission_percent: 0, created_at: day(1), updated_at: day(1) },
  { ...base, id: EM, name: "EMERALDS", slug: "emeralds", sku_prefix: "EM", phone: null, telegram: null, status: "active", is_default: false, is_own: true, commission_percent: 0, created_at: day(1), updated_at: day(1) },
  { ...base, id: EXT, name: "Демо-магазин", slug: "demo", sku_prefix: "DM", phone: "+998900000000", telegram: "@demo", instagram: "demo.shop", contact_name: "Азиз", status: "active", is_default: false, is_own: false, commission_percent: 15, created_at: day(20), updated_at: day(20) },
  { ...base, id: DRAFT, name: "Gulnora Stil", slug: "gulnora-stil", sku_prefix: "GS", phone: "+998901234567", telegram: "@gulnora_stil", instagram: "gulnora.stil", contact_name: "Гульнора", status: "draft", published_at: null, is_default: false, is_own: false, commission_percent: 15, created_at: day(31), updated_at: day(31) },
];
const products = [
  { id: "pr1", slug: "demo-kurtka", sku: "GS-0001", name_ru: "Льняное платье", name_uz: "Zig'ir ko'ylak", price: 320000, is_active: true, seller_id: DRAFT, category_id: "c1", brands: null, product_images: [], product_outfit_images: [], inventory: { quantity: 4 }, created_at: day(31) },
];

function jwt(sub) {
  const b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "HS256", typ: "JWT" })}.${b({ sub, role: "authenticated", aud: "authenticated", exp: 4102444800 })}.sig`;
}
function session(id, email) {
  const user = { id, email, aud: "authenticated", role: "authenticated", app_metadata: { provider: "google" }, user_metadata: { full_name: "Гульнора" }, created_at: day(1) };
  return { access_token: jwt(id), token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "demo", user };
}

// who: guest | newbie (signed in, no shop yet) | draft (owns the shop waiting for publishing) | admin
async function open(browser, who, width, height, locale) {
  const ctx = await browser.newContext({ viewport: { width, height }, locale: "ru-RU", deviceScaleFactor: 2, hasTouch: width < 1000 });
  const s = who === "admin" ? session("aaaaaaaa-0000-0000-0000-000000000001", "admin@demo") : session("bbbbbbbb-0000-0000-0000-000000000001", "shop@demo");
  let hasShop = who === "draft";
  await ctx.addInitScript(([k, v, loc]) => {
    if (v) localStorage.setItem(k, v);
    localStorage.setItem("nuqta.seller.current", "");
    if (loc) localStorage.setItem("nova-store-v1", JSON.stringify({ locale: loc }));
  }, ["sb-mock-auth-token", who === "guest" ? "" : JSON.stringify(s), locale]);
  await ctx.route(/mock\.supabase\.co/, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname;
    const one = (req.headers()["accept"] ?? "").includes("vnd.pgrst.object");
    const send = (data) => {
      const n = Array.isArray(data) ? data.length : 1;
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "content-range": `0-${Math.max(0, n - 1)}/${n}`, "access-control-allow-origin": "*", "access-control-expose-headers": "content-range" }, body: JSON.stringify(one && Array.isArray(data) ? data[0] ?? null : data) });
    };
    if (req.method() === "OPTIONS") return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    if (who === "guest" && p.startsWith("/auth/v1/user")) return route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
    if (p.startsWith("/auth/v1/user")) return send(s.user);
    if (p.startsWith("/auth/v1/")) return send({});
    const name = p.replace(/^\/rest\/v1\//, "");
    if (name === "rpc/open_my_shop") { hasShop = true; log(who, width, "open_my_shop called with", req.postData()); return send(DRAFT); }
    if (req.method() !== "GET" && req.method() !== "HEAD" && !name.startsWith("rpc/")) return send([]);
    const status = url.searchParams.get("status");
    switch (name) {
      case "user_roles": return send(who === "admin" ? [{ role: "admin" }] : [{ role: "customer" }]);
      case "seller_members": return send(who === "admin" || !hasShop ? [] : [{ seller_id: DRAFT }]);
      case "sellers": {
        let list = who === "admin" ? sellers : hasShop ? sellers.filter((x) => x.id === DRAFT) : [];
        if (status === "eq.draft") list = list.filter((x) => x.status === "draft");
        if (status === "eq.active") list = list.filter((x) => x.status === "active");
        if (status === "neq.active") list = list.filter((x) => x.status !== "active");
        const slug = url.searchParams.get("slug");
        if (slug) list = list.filter((x) => "eq." + x.slug === slug);
        return send(list);
      }
      case "products": return send(who === "guest" || who === "newbie" ? [] : products);
      case "categories": return send([{ id: "c1", name_ru: "Женское", parent_id: null }]);
      case "rpc/seller_balances": return send([]);
      case "rpc/shop_readiness": return send([{ seller_id: DRAFT, products: 1, active_products: 1, with_photo: 0, in_stock: 1, has_logo: false, has_description: false, has_phone: true, telegram_linked: false }]);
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
  // [who, width, height, path, name, locale, what]
  ["guest", 390, 844, "/sellers", "sellers-phone-uz", null, "full"],
  ["guest", 390, 844, "/sellers", "sellers-phone-ru", "ru", "full"],
  ["guest", 1440, 900, "/sellers", "sellers-desktop-ru", "ru", "full"],
  ["guest", 390, 844, "/sellers", "sellers-phone-open-guest", "ru", "open"],
  ["newbie", 390, 844, "/sellers", "sellers-phone-open-form", "ru", "form"],
  ["newbie", 1440, 900, "/sellers", "sellers-desktop-open-form", "ru", "open"],
  ["draft", 1440, 900, "/seller", "seller-desktop-draft", "ru", "full"],
  ["draft", 390, 844, "/seller", "seller-phone-draft", "ru", "full"],
  ["draft", 390, 844, "/sellers", "sellers-phone-open-has-shop", "ru", "open"],
  ["admin", 1440, 900, "/admin/sellers", "admin-desktop-sellers", "ru", "full"],
  ["admin", 390, 844, "/admin/sellers", "admin-phone-sellers", "ru", "full"],
  ["guest", 1440, 900, "/sell", "old-sell-link", "ru", "open"],
  ["draft", 390, 844, "/shop/gulnora-stil", "shop-preview-phone", "ru", "page"],
  ["draft", 1440, 900, "/shop/gulnora-stil", "shop-preview-desktop", "ru", "page"],
  ["guest", 390, 844, "/shop/gulnora-stil", "shop-preview-guest", "ru", "page"],
  ["admin", 1440, 900, "/admin/sellers", "admin-hide-dialog", "ru", "hide"],
  ["guest", 1440, 900, "/", "footer-desktop-uz", null, "footer"],
  ["guest", 390, 844, "/", "footer-phone-ru", "ru", "footer"],
  ["guest", 390, 844, "/about", "about-phone-ru", "ru", "full"],
  ["guest", 390, 844, "/", "home-phone-ru", "ru", "full"],
];
for (const [who, w, h, path, name, locale, what] of shots) {
  try {
    const { ctx, page } = await open(browser, who, w, h, locale);
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
    await page.waitForTimeout(2500);
    if (what === "full") {
      // Sections fade in as they scroll into view, so walk down the page first.
      for (let y = 0; y < 20000; y += 500) { await page.mouse.wheel(0, 500); await page.waitForTimeout(120); }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(800);
      await page.screenshot({ path: `preview-shots/${name}.png`, fullPage: true });
      if (path === "/sellers") {
        for (const [sel, tag] of [["section#terms", "terms"], ["section:has(> #open)", "open"]]) {
          const el = page.locator(sel);
          await el.scrollIntoViewIfNeeded();
          await page.waitForTimeout(700);
          await el.screenshot({ path: `preview-shots/${name}-${tag}.png` });
        }
      }
    } else if (what === "page") {
      await page.screenshot({ path: `preview-shots/${name}.png` });
    } else if (what === "footer") {
      const f = page.locator("footer").last();
      await f.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await f.screenshot({ path: `preview-shots/${name}.png` });
    } else if (what === "hide") {
      await page.locator('button[title="Скрыть"], button:has-text("Скрыть")').first().click();
      await page.waitForTimeout(800);
      await page.screenshot({ path: `preview-shots/${name}.png` });
    } else {
      const sec = page.locator("section:has(> #open)");
      await sec.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await sec.screenshot({ path: `preview-shots/${name}.png` });
    }
    log(name, "ok at", page.url(), ":", await text(page));
    if (what === "form") {
      await page.locator('input[name="shop_name"]').fill("Gulnora Stil");
      await page.locator('input[name="contact_name"]').fill("Гульнора");
      await page.locator('input[name="phone"]').fill("+998 90 123 45 67");
      await page.locator('input[name="instagram"]').fill("@gulnora.stil");
      await page.locator("section:has(> #open)").screenshot({ path: `preview-shots/${name}-filled.png` });
      await Promise.all([page.waitForURL(/\/seller(\?|$|#)/, { timeout: 30000 }), page.locator('section:has(> #open) button[type="submit"]').click()]);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `preview-shots/${name}-after-open.png`, fullPage: true });
      log(name, "after open at", page.url(), ":", await text(page));
    }
    await ctx.close();
  } catch (e) { log(name, "error:", String(e).slice(0, 300)); }
}
await browser.close();
