// Checks every outfit picture used by the looks and draws a contact sheet:
// left = the picture as stored, right = after the site's clean-up.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle", timeout: 120000 });
const report = await page.evaluate(async () => {
  const { cleanCutout } = await import("/src/lib/trimImage.ts");
  const base = "https://zwwoyvmlyburlpgnicvx.supabase.co/rest/v1/";
  const key = "sb_publishable_3clRZ8LwmIa4Jl4LpGEs8w_C-UsS4Lt";
  const res = await fetch(`${base}products?select=id,name_ru,name_uz,outfit_category,product_outfit_images(color,image_url)&is_active=eq.true&outfit_enabled=eq.true`, { headers: { apikey: key } });
  const products = await res.json();
  const seen = new Map();
  for (const p of products) for (const img of p.product_outfit_images ?? []) {
    const id = img.image_url.split("?")[0];
    if (!seen.has(id)) seen.set(id, { url: img.image_url, name: p.name_uz || p.name_ru, colors: [] });
    seen.get(id).colors.push(img.color || "—");
  }
  const load = (url) => new Promise((ok) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = url; });
  document.body.innerHTML = "";
  document.body.style.cssText = "margin:0;background:#fff;font:12px sans-serif";
  const grid = document.createElement("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(4,340px);gap:8px;padding:8px";
  document.body.append(grid);
  const out = [];
  let n = 0;
  for (const [, item] of seen) {
    n++;
    const img = await load(item.url);
    const card = document.createElement("div");
    card.id = `c${n}`;
    card.style.cssText = "border:1px solid #ccc;padding:4px";
    if (!img) { card.textContent = `${n}. ${item.name}: NOT LOADED`; grid.append(card); out.push({ n, name: item.name, error: "load" }); continue; }
    const W = img.naturalWidth, H = img.naturalHeight;
    const s = Math.min(1, 400 / Math.max(W, H));
    const w = Math.round(W * s), h = Math.round(H * s);
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true }); ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const a = (x, y) => d[(y * w + x) * 4 + 3];
    let top = 0, bottom = 0, left = 0, right = 0;
    for (let x = 0; x < w; x++) { if (a(x, 0) > 128) top++; if (a(x, h - 1) > 128) bottom++; }
    for (let y = 0; y < h; y++) { if (a(0, y) > 128) left++; if (a(w - 1, y) > 128) right++; }
    // components
    const lab = new Int32Array(w * h); const sizes = [0]; let area = 0, soft = 0, edge = 0;
    for (let i = 0; i < w * h; i++) { const al = d[i * 4 + 3]; if (al > 100) area++; if (al > 25 && al < 230) soft++; }
    for (let i = 0; i < w * h; i++) {
      if (d[i * 4 + 3] <= 100 || lab[i]) continue;
      const id = sizes.length; let sz = 0; const st = [i]; lab[i] = id;
      while (st.length) { const p = st.pop(); sz++; const x = p % w;
        if (x > 0 && p - 1 >= 0 && !lab[p - 1] && d[(p - 1) * 4 + 3] > 100) { lab[p - 1] = id; st.push(p - 1); } else if (x > 0 && d[(p - 1) * 4 + 3] <= 100) edge++;
        if (x < w - 1 && !lab[p + 1] && d[(p + 1) * 4 + 3] > 100) { lab[p + 1] = id; st.push(p + 1); }
        if (p - w >= 0 && !lab[p - w] && d[(p - w) * 4 + 3] > 100) { lab[p - w] = id; st.push(p - w); }
        if (p + w < w * h && !lab[p + w] && d[(p + w) * 4 + 3] > 100) { lab[p + w] = id; st.push(p + w); } }
      sizes.push(sz);
    }
    const comps = sizes.slice(1).sort((x, y) => y - x);
    const pieces = comps.filter((z) => z >= area * 0.006).length;
    const specks = comps.filter((z) => z < area * 0.006).length;
    const opaqueCorner = a(0, 0) > 250 && a(w - 1, 0) > 250 && a(0, h - 1) > 250 && a(w - 1, h - 1) > 250;
    const cut = { top: top / w, bottom: bottom / w, left: left / h, right: right / h };
    const flags = [];
    if (opaqueCorner) flags.push("NO TRANSPARENCY");
    for (const [k, v] of Object.entries(cut)) if (v > 0.02 && !opaqueCorner) flags.push(`cut ${k} ${(v * 100).toFixed(0)}%`);
    if (pieces > 1) flags.push(`${pieces} pieces`);
    if (specks > 0) flags.push(`${specks} specks`);
    const softness = edge ? soft / edge : 0;
    if (softness < 0.6) flags.push(`hard edge ${softness.toFixed(2)}`);
    // cleaned copy
    const c2 = document.createElement("canvas"); c2.width = w; c2.height = h;
    const ctx2 = c2.getContext("2d"); const id2 = ctx.getImageData(0, 0, w, h); cleanCutout(id2.data, w, h); ctx2.putImageData(id2, 0, 0);
    for (const cv of [c, c2]) cv.style.cssText = "width:160px;height:190px;object-fit:contain;background:#5a5a5a;margin-right:4px";
    const label = document.createElement("div");
    label.style.cssText = `color:${flags.length ? "#b00" : "#060"};height:42px;overflow:hidden`;
    label.textContent = `${n}. ${item.name} [${item.colors.join(", ")}] ${W}x${H} ${flags.join("; ")}`;
    card.append(c, c2, label);
    grid.append(card);
    out.push({ n, name: item.name, colors: item.colors, size: [W, H], cut, pieces, specks, softness, flags, url: item.url.split("?")[0] });
  }
  return out;
});
writeFileSync("preview-shots/audit.json", JSON.stringify(report, null, 1));
const rows = Math.ceil(report.length / 4);
for (let part = 0; part * 5 < rows; part++) {
  const first = part * 20 + 1, last = Math.min(report.length, first + 19);
  const box = await page.evaluate(([f, l]) => {
    const a = document.getElementById(`c${f}`).getBoundingClientRect(), b = document.getElementById(`c${l}`).getBoundingClientRect();
    return { x: 0, y: a.top + window.scrollY - 4, width: 1400, height: b.bottom - a.top + 8 };
  }, [first, last]);
  await page.screenshot({ path: `preview-shots/audit-${part + 1}.png`, clip: box, fullPage: true });
}
await browser.close();
