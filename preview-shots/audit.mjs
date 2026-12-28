// Preview only: audits pages on phone and desktop widths. Catalogue is read from the real
// database with the public key. Every write to the database or to the try-on API is blocked
// here, so nothing on the live site changes. Admin pages use a fake admin inside this browser.
import { chromium } from "playwright";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:5173";
const OUT = process.env.OUT || "preview-shots";
const TAG = process.env.TAG || "before";
mkdirSync(OUT, { recursive: true });
const env = Object.fromEntries(readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => {
  const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
}));
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const api = async (path) => (await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/${path}`, { headers: { apikey: KEY } })).json();
const products = await api("products?select=id,slug,name_uz,price,colors,sizes,outfit_enabled&is_active=eq.true&order=created_at.desc&limit=60");
const cats = await api("categories?select=slug,parent_id,is_active&is_active=eq.true&parent_id=is.null&order=sort_order");
const clothing = products.find((p) => p.outfit_enabled && (p.sizes ?? []).length) ?? products.find((p) => p.outfit_enabled) ?? products[0];
const other = products.find((p) => !p.outfit_enabled) ?? products[1];
const PHONE = "+998901234567";
const ORDERS = [{ id: "11111111-1111-4111-8111-111111111111", number: 1043, customerName: "Aziz", phone: PHONE, items: [{ productId: clothing.id, name: clothing.name_uz, price: Number(clothing.price), quantity: 1, color: (clothing.colors ?? [])[0], size: (clothing.sizes ?? [])[0] }], status: "new", createdAt: new Date().toISOString(), total: Number(clothing.price) }];
const seed = (locale) => JSON.stringify({ locale, cart: [{ productId: clothing.id, quantity: 1, color: (clothing.colors ?? [])[0], size: (clothing.sizes ?? [])[0] }, { productId: other.id, quantity: 2 }], favorites: [clothing.id, other.id], searchHistory: [], profile: { name: "Aziz", phone: PHONE, address: "Toshkent" }, orders: ORDERS });

const SHOP = [
  ["home", "/"], ["catalog", "/catalog"], ["category", `/category/${cats[0]?.slug}`], ["product", `/product/${clothing.slug}`], ["product2", `/product/${other.slug}`],
  ["search", "/search?q=kurtka"], ["favorites", "/favorites"], ["cart", "/cart"], ["checkout", "/checkout"], ["account", "/account"],
  ["order-success", "/order-success?n=1043"], ["look", "/create-your-look"], ["about", "/about"], ["notfound", "/no-such-page"],
];
const ADMIN = ["", "products", "orders", "inventory", "categories", "customers", "analytics", "finance", "homepage", "import-export", "outfit-discounts", "promotions", "quantity-discounts", "settings"].map((p) => [`admin-${p || "home"}`, `/admin${p ? "/" + p : ""}`]);
const VIEWS = [["phone", { width: 375, height: 812 }], ["small", { width: 360, height: 740 }], ["desktop", { width: 1280, height: 900 }]];

const ref = new URL(env.VITE_SUPABASE_URL).hostname.split(".")[0];
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 86400;
const user = { id: "99999999-9999-4999-8999-999999999999", aud: "authenticated", role: "authenticated", email: "admin@example.com", app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const session = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp, role: "authenticated", aud: "authenticated" })}.x`, refresh_token: "r", token_type: "bearer", expires_in: 86400, expires_at: exp, user };

const READ_RPC = /rpc\/(quote_outfit|my_order_statuses|fetch_|get_|outfit_max|quantity)/;
async function guard(context, admin) {
  await context.route(/supabase\.co\//, (r) => {
    const req = r.request(); const url = req.url(); const m = req.method();
    if (url.includes("/auth/v1/")) return admin ? r.fulfill({ json: url.includes("/user") ? user : session }) : r.continue();
    if (admin && url.includes("/rest/v1/user_roles")) return r.fulfill({ json: [{ role: "owner" }] });
    const isRead = m === "GET" || m === "HEAD" || (m === "POST" && READ_RPC.test(url));
    if (!isRead) return r.fulfill({ status: 200, json: [] }); // block every write
    if (admin) { const h = { ...req.headers() }; delete h.authorization; return r.continue({ headers: h }); }
    return r.continue();
  });
  await context.route("**/api/try-on", (r) => r.request().method() === "GET" ? r.continue() : r.fulfill({ status: 503, json: {} }));
}

const findings = [];
const browser = await chromium.launch();
async function audit(name, path, vname, viewport, locale, admin, shoot) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: vname === "desktop" ? 1 : 2, isMobile: vname !== "desktop", hasTouch: vname !== "desktop" });
  await context.addInitScript(([k, v, ak, av]) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, v); if (ak) localStorage.setItem(ak, av); sessionStorage.setItem("seeded", "1"); } }, ["nova-store-v1", seed(locale), admin ? `sb-${ref}-auth-token` : "", JSON.stringify(session)]);
  await guard(context, admin);
  const page = await context.newPage();
  const f = { page: name, path, view: vname, locale, console: [], failed: [] };
  page.on("console", (m) => { if (m.type() === "error") f.console.push(m.text().slice(0, 4000)); });
  page.on("pageerror", (e) => f.console.push("PAGEERROR " + String(e.stack || e).slice(0, 6000)));
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().includes("/api/try-on")) f.failed.push(`${r.status()} ${r.url().slice(0, 160)}`); });
  page.on("requestfailed", (r) => { const u = r.url(); if (!u.startsWith("data:")) f.failed.push(`FAIL ${r.failure()?.errorText} ${u.slice(0, 160)}`); });
  try {
    await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120000 });
  } catch (e) { f.console.push("GOTO " + String(e).slice(0, 200)); }
  await page.waitForTimeout(2500);
  if (name.startsWith("look")) { try { await page.locator("button[aria-expanded]").first().click({ timeout: 5000 }); await page.waitForTimeout(800); } catch (e) { f.console.push("SWAP " + String(e).slice(0, 120)); } }
  Object.assign(f, await page.evaluate(({ mobile }) => {
    const W = window.innerWidth;
    const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.visibility !== "hidden" && s.display !== "none" && +s.opacity > 0 && r.width > 0 && r.height > 0; };
    const clipped = (el) => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const ox = getComputedStyle(p).overflowX; if (ox === "auto" || ox === "scroll" || ox === "hidden" || ox === "clip") return true; } return false; };
    const desc = (el) => { const id = el.id ? "#" + el.id : ""; const c = (el.getAttribute("class") || "").split(/\s+/).slice(0, 4).join("."); const t = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("alt") || "").trim().replace(/\s+/g, " ").slice(0, 40); return `${el.tagName.toLowerCase()}${id}${c ? "." + c : ""} "${t}"`; };
    const all = [...document.querySelectorAll("body *")];
    const overflow = [];
    for (const el of all) { if (!vis(el) || clipped(el)) continue; const r = el.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1) overflow.push(`${desc(el)} [${Math.round(r.left)}..${Math.round(r.right)}]`); }
    const taps = [];
    for (const el of document.querySelectorAll("a[href],button,select,input:not([type=hidden]),textarea,[role=button],label[for]")) {
      if (!vis(el)) continue; const r = el.getBoundingClientRect(); if (r.width < 32 || r.height < 32) taps.push(`${desc(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    const smallInputs = mobile ? [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]),select,textarea")].filter(vis).filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16).map((el) => `${desc(el)} ${getComputedStyle(el).fontSize}`) : [];
    const tiny = []; for (const el of all) { if (!vis(el) || !el.childNodes.length) continue; const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1); if (own && parseFloat(getComputedStyle(el).fontSize) < 11) tiny.push(`${desc(el)} ${getComputedStyle(el).fontSize}`); }
    const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && vis(i)).map((i) => (i.getAttribute("src") || "").slice(0, 120));
    const noAlt = [...document.images].filter((i) => !i.hasAttribute("alt")).length;
    const cyr = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) { const n = walker.currentNode; const p = n.parentElement; if (!p || !vis(p) || p.closest("option,script,style")) continue; const s = n.textContent.trim(); if (/[А-Яа-яЁё]/.test(s)) cyr.push(s.slice(0, 60)); }
    const iconOnly = [...document.querySelectorAll("button,a[href]")].filter(vis).filter((el) => !(el.innerText || "").trim() && !el.getAttribute("aria-label") && !el.getAttribute("title") && !el.querySelector("img[alt]:not([alt=''])")).map(desc);
    return { docOverflow: document.documentElement.scrollWidth - W, height: document.documentElement.scrollHeight, overflow: overflow.slice(0, 15), overflowCount: overflow.length, taps: taps.slice(0, 25), tapCount: taps.length, smallInputs: smallInputs.slice(0, 10), tiny: tiny.slice(0, 10), tinyCount: tiny.length, broken, noAlt, cyr: [...new Set(cyr)].slice(0, 25), cyrCount: cyr.length, iconOnly: iconOnly.slice(0, 10), title: document.title, h1: document.querySelector("h1")?.innerText?.slice(0, 60) ?? null };
  }, { mobile: vname !== "desktop" }));
  if (shoot) await page.screenshot({ path: `${OUT}/${TAG}-${vname}-${locale}-${name}.png`, fullPage: true });
  await context.close();
  findings.push(f);
  console.log(`${name} ${vname} ${locale}: ov=${f.docOverflow} ovEl=${f.overflowCount} taps=${f.tapCount} cyr=${f.cyrCount} con=${f.console.length} fail=${f.failed.length}`);
}

for (const [vname, viewport] of VIEWS) {
  for (const [name, path] of SHOP) await audit(name, path, vname, viewport, "uz", false, vname !== "small");
  for (const [name, path] of ADMIN) await audit(name, path, vname, viewport, "uz", true, vname !== "small");
}
await audit("look-swap", "/create-your-look", "tiny", { width: 320, height: 640 }, "uz", false, true);
for (const loc of ["ru", "en"]) for (const [name, path] of SHOP) await audit(name, path, "phone", VIEWS[0][1], loc, false, false);
await browser.close();
writeFileSync(`${OUT}/${TAG}-audit.json`, JSON.stringify({ clothing: clothing.slug, other: other.slug, findings }, null, 1));
