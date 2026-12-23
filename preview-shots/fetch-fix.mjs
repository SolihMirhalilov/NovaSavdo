// Downloads the outfit pictures and the product photos of the items whose pictures need redoing.
import { mkdirSync, writeFileSync } from "node:fs";
const base = "https://zwwoyvmlyburlpgnicvx.supabase.co/rest/v1/";
const key = "sb_publishable_3clRZ8LwmIa4Jl4LpGEs8w_C-UsS4Lt";
const want = [
  [/sportivniy to.plami \(kuz-qish\)/i, "1-sport-toplam-kuz-qish"],
  [/bomber kurtkasi \(kuz-qish\)/i, "2-bomber-kuz-qish"],
  [/qisqa palto/i, "3-ayollar-qisqa-palto"],
  [/to.qilgan kardigan/i, "4-toqilgan-kardigan"],
  [/sumkasi to.plami/i, "5-ayollar-sumka-toplam"],
  [/^jiletka/i, "6-jiletka"],
];
const res = await fetch(`${base}products?select=id,name_ru,name_uz,product_images(url,sort_order),product_outfit_images(color,image_url)&is_active=eq.true`, { headers: { apikey: key } });
const products = await res.json();
const dir = "preview-shots/fix-photos";
mkdirSync(dir, { recursive: true });
const safe = (s) => (s || "bez-cveta").normalize("NFKD").replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
const list = [];
for (const p of products) {
  const name = p.name_uz || p.name_ru || "";
  const hit = want.find(([re]) => re.test(name) || re.test(p.name_ru || ""));
  if (!hit) continue;
  const tag = hit[1];
  for (const img of p.product_outfit_images ?? []) {
    const r = await fetch(img.image_url);
    if (!r.ok) { list.push(`${tag} ${img.color}: outfit ${r.status}`); continue; }
    const f = `${dir}/${tag}__${safe(img.color)}__na-sajte.png`;
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    list.push(`${f} <- ${name} / ${img.color}`);
  }
  const imgs = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order).slice(0, 3);
  let n = 0;
  for (const img of imgs) {
    n++;
    const r = await fetch(img.url);
    if (!r.ok) continue;
    const ext = (r.headers.get("content-type") || "").includes("png") ? "png" : (r.headers.get("content-type") || "").includes("webp") ? "webp" : "jpg";
    const f = `${dir}/${tag}__foto-tovara-${n}__${p.id.slice(0, 6)}.${ext}`;
    writeFileSync(f, Buffer.from(await r.arrayBuffer()));
    list.push(`${f} <- ${name} photo ${n}`);
  }
}
writeFileSync(`${dir}/list.txt`, list.join("\n") + "\n");
console.log(list.join("\n"));
