import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Btn, Card, PageHeader, errMsg } from "@/components/admin/ui";
import { slugify, uploadImage, uploadOutfitImage } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import { baseName, csvToManifest, imageMime, indexOutfitPngs, parseManifest, parseOutfitCsv, pickOutfitPng } from "@/lib/productImport";
import { unzip } from "@/lib/zip";

export const Route = createFileRoute("/admin/import-export")({ component: Page });

const toCsv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]!);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "\uFEFF" + [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
};
const download = (name: string, text: string) => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
};

function Page() {
  const exp = async (table: "products" | "orders" | "customers") => {
    if (table === "customers") {
      // The stored counter misses the first order, so count the real orders instead.
      const c = await supabase.from("customers").select("*, orders(count)");
      if (c.error) { toast.error(c.error.message); return; }
      download("customers.csv", toCsv(c.data.map(({ orders, ...row }) => ({ ...row, orders_count: orders[0]?.count ?? 0 }))));
      return;
    }
    const r = await supabase.from(table).select("*");
    if (r.error) { toast.error(r.error.message); return; }
    download(`${table}.csv`, toCsv(r.data as Record<string, unknown>[]));
  };
  return (
    <div className="space-y-6">
      <div>
        <PageHeader title="Eksport" />
        <Card className="flex flex-wrap gap-2">
          <Btn onClick={() => exp("products")}>Mahsulotlar (CSV/Excel)</Btn>
          <Btn onClick={() => exp("orders")}>Buyurtmalar (CSV/Excel)</Btn>
          <Btn onClick={() => exp("customers")}>Mijozlar (CSV/Excel)</Btn>
        </Card>
      </div>
      <ZipImport />
      <OutfitPngImport />
    </div>
  );
}

type Report = { created: number; skipped: string[]; errors: string[]; warnings: string[] };

/**
 * Reads the picked files into name → bytes (each file under its full path and its base name), plus the list of full paths.
 * Images and manifests may come in one or several ZIPs (e.g. Google Drive folder downloads) or as loose files.
 * A Google Drive download of several folders is a ZIP that can hold other ZIPs, so those are opened too (two levels deep).
 */
async function readPicked(picked: File[]) {
  const files = new Map<string, Uint8Array>();
  const names: string[] = [];
  const add = async (name: string, bytes: Uint8Array, depth: number): Promise<void> => {
    if (/\.zip$/i.test(name) && depth < 3) {
      for (const [path, data] of await unzip(bytes)) await add(path, data, depth + 1);
    } else { files.set(name, bytes); files.set(baseName(name), bytes); names.push(name); }
  };
  for (const f of picked) await add(f.name, new Uint8Array(await f.arrayBuffer()), 0);
  return { files, names };
}

// Supabase errors are plain objects, not Error instances.
const why = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : errMsg(e));

/** Bulk-creates products from a ZIP: products.json + the images it lists. Existing SKUs are skipped, so a re-run is safe. */
function ZipImport() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [report, setReport] = useState<Report | null>(null);

  const run = async (picked: File[]) => {
    setBusy(true); setReport(null); setProgress("Fayllar o'qilmoqda…");
    const rep: Report = { created: 0, skipped: [], errors: [], warnings: [] };
    const label = picked.map((f) => f.name).join(", ");
    try {
      const { files } = await readPicked(picked);
      // Manifest: products.json, or a .csv (e.g. a Google Sheets tab downloaded as CSV).
      const jsonBytes = files.get("products.json");
      const csvName = [...files.keys()].find((k) => !k.includes("/") && /\.csv$/i.test(k));
      if (!jsonBytes && !csvName) throw new Error("products.json yoki .csv fayl topilmadi");
      const manifest = jsonBytes ? JSON.parse(new TextDecoder().decode(jsonBytes)) : csvToManifest(new TextDecoder().decode(files.get(csvName!)));
      const cats = await supabase.from("categories").select("id, slug");
      if (cats.error) throw cats.error;
      const catId = new Map<string, string>(cats.data.map((c) => [c.slug, c.id]));
      const { products, errors, warnings } = parseManifest(manifest, new Set(files.keys()), new Set(catId.keys()));
      rep.errors.push(...errors);
      rep.warnings.push(...warnings);
      const existing = new Set<string>();
      for (let i = 0; i < products.length; i += 100) {
        const r = await supabase.from("products").select("sku").in("sku", products.slice(i, i + 100).map((p) => p.sku));
        if (r.error) throw r.error;
        r.data.forEach((x) => existing.add(x.sku));
      }
      let n = 0;
      for (const p of products) {
        n++; setProgress(`${n} / ${products.length}: ${p.name_ru}`);
        if (existing.has(p.sku)) { rep.skipped.push(p.sku); continue; }
        try {
          const urls: string[] = [];
          for (const path of p.images) {
            const bytes = files.get(path) ?? files.get(baseName(path))!;
            const name = baseName(path);
            urls.push(await uploadImage(new File([new Uint8Array(bytes)], name, { type: imageMime(path) }), "products"));
          }
          const ins = await supabase.from("products").insert({
            sku: p.sku, slug: `${slugify(p.name_ru)}-${Date.now().toString(36)}${n}`,
            name_ru: p.name_ru, name_uz: p.name_uz, description_ru: p.description_ru, description_uz: p.description_uz,
            category_id: catId.get(p.category)!, price: p.price, old_price: p.old_price,
            colors: p.colors, sizes: p.sizes, is_active: true, outfit_category: p.outfit_category,
          }).select("id").single();
          if (ins.error) throw ins.error;
          const id = ins.data.id;
          if (urls.length) {
            const im = await supabase.from("product_images").insert(urls.map((url, i) => ({ product_id: id, url, sort_order: i })));
            if (im.error) throw im.error;
          }
          if (p.stock > 0) {
            const st = await supabase.rpc("adjust_stock", { _product: id, _delta: p.stock, _reason: "incoming", _note: "Import ZIP" });
            if (st.error) throw st.error;
          }
          rep.created++;
        } catch (e) { rep.errors.push(`${p.sku}: ${why(e)}`); }
      }
      await supabase.from("import_history").insert({ file_name: label.slice(0, 200), created_count: rep.created, skipped_count: rep.skipped.length, errors: [...rep.errors, ...rep.warnings] });
      toast.success(`Qo'shildi: ${rep.created}`);
    } catch (e) { rep.errors.push(why(e)); toast.error(why(e)); }
    setReport(rep); setProgress(""); setBusy(false);
  };

  return (
    <div>
      <PageHeader title="Import (ZIP)" />
      <Card className="space-y-3 text-sm">
        <p className="text-muted-foreground">products.json (yoki Google Sheets'dan yuklab olingan .csv) va rasmlarni tanlang: bitta yoki bir nechta ZIP (masalan, Google Drive papkasi yuklab olingan ZIP) yoki alohida fayllar. Rasmlar fayl nomi bo'yicha topiladi. Mavjud SKU'lar o'tkazib yuboriladi, shuning uchun qayta yuklash xavfsiz.</p>
        <label className="inline-flex cursor-pointer items-center rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground aria-disabled:opacity-50" aria-disabled={busy}>
          {busy ? "Yuklanmoqda…" : "Fayllarni tanlash"}
          <input type="file" multiple accept=".zip,application/zip,.json,application/json,.csv,text/csv,image/*" hidden disabled={busy} onChange={(e) => { const f: File[] = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void run(f); }} />
        </label>
        {progress && <p>{progress}</p>}
        {report && (
          <div className="space-y-1">
            <p>Qo'shildi: <b>{report.created}</b> · O'tkazib yuborildi (SKU bor): <b>{report.skipped.length}</b> · Xatolar: <b>{report.errors.length}</b></p>
            {report.errors.length > 0 && <ul className="max-h-60 list-disc overflow-auto pl-5 text-destructive">{report.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
            {report.warnings.length > 0 && <ul className="max-h-40 list-disc overflow-auto pl-5 text-muted-foreground">{report.warnings.map((e) => <li key={e}>{e}</li>)}</ul>}
          </div>
        )}
      </Card>
    </div>
  );
}

type OutfitReport = { matched: number; noPng: string[]; noProduct: string[]; errors: string[] };

/**
 * Attaches cut-out PNGs to products that already exist, for the "Obraz" (create-your-look) page.
 * Input: obraz-png.csv (sku, outfit_category, type, photos = Telegram photo numbers) plus the PNG ZIPs
 * (photo_N@date.png, photo_N_komplekt.png …). Each product gets one PNG for every one of its colors,
 * is switched on for the outfit builder and gets its outfit category. A re-run replaces the PNG.
 */
function OutfitPngImport() {
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [report, setReport] = useState<OutfitReport | null>(null);

  const run = async (picked: File[]) => {
    setBusy(true); setReport(null); setProgress("Fayllar o'qilmoqda…");
    const rep: OutfitReport = { matched: 0, noPng: [], noProduct: [], errors: [] };
    try {
      const { files, names } = await readPicked(picked);
      const csvName = [...files.keys()].find((k) => !k.includes("/") && /\.csv$/i.test(k));
      if (!csvName) throw new Error("obraz-png.csv topilmadi");
      const rows = parseOutfitCsv(new TextDecoder().decode(files.get(csvName)));
      const index = indexOutfitPngs(names);
      if (!index.size) throw new Error("PNG fayllar topilmadi (photo_N….png)");
      const products = new Map<string, { id: string; colors: string[] }>();
      for (let i = 0; i < rows.length; i += 100) {
        const r = await supabase.from("products").select("id, sku, colors").in("sku", rows.slice(i, i + 100).map((x) => x.sku));
        if (r.error) throw r.error;
        r.data.forEach((x) => products.set(x.sku, { id: x.id, colors: x.colors ?? [] }));
      }
      let n = 0;
      for (const row of rows) {
        n++; setProgress(`${n} / ${rows.length}: ${row.sku}`);
        const product = products.get(row.sku);
        if (!product) { rep.noProduct.push(row.sku); continue; }
        const path = pickOutfitPng(row, index);
        if (!path) { rep.noPng.push(`${row.sku} (${row.photos.join(", ")})`); continue; }
        try {
          if (row.color && !product.colors.includes(row.color)) { rep.errors.push(`${row.sku}: rang topilmadi "${row.color}"`); continue; }
          const bytes = files.get(path)!;
          const url = await uploadOutfitImage(new File([new Uint8Array(bytes)], baseName(path), { type: "image/png" }));
          if (row.color) {
            // One color only: replace that color's PNG and leave the product's other colors and layout as they are.
            const del = await supabase.from("product_outfit_images").delete().eq("product_id", product.id).eq("color", row.color);
            if (del.error) throw del.error;
            const ins = await supabase.from("product_outfit_images").insert({ product_id: product.id, color: row.color, image_url: url });
            if (ins.error) throw ins.error;
            rep.matched++;
            continue;
          }
          const colors = ["", ...product.colors.filter(Boolean)];
          const del = await supabase.from("product_outfit_images").delete().eq("product_id", product.id);
          if (del.error) throw del.error;
          const ins = await supabase.from("product_outfit_images").insert([...new Set(colors)].map((color) => ({ product_id: product.id, color, image_url: url })));
          if (ins.error) throw ins.error;
          // A set (top + bottom in one picture) spans most of the preview, from the top down to where shoes start.
          const layout = row.type === "set" ? { outfit_default_position: "top", outfit_default_scale: 1.7 } : {};
          const up = await supabase.from("products").update({ outfit_enabled: true, outfit_category: row.outfit_category || null, ...layout }).eq("id", product.id);
          if (up.error) throw up.error;
          rep.matched++;
        } catch (e) { rep.errors.push(`${row.sku}: ${why(e)}`); }
      }
      await supabase.from("import_history").insert({ file_name: `Obraz PNG: ${picked.map((f) => f.name).join(", ")}`.slice(0, 200), created_count: rep.matched, skipped_count: rep.noPng.length + rep.noProduct.length, errors: [...rep.errors, ...rep.noPng.map((x) => `PNG yo'q: ${x}`), ...rep.noProduct.map((x) => `SKU yo'q: ${x}`)] });
      toast.success(`Obrazga qo'shildi: ${rep.matched}`);
    } catch (e) { rep.errors.push(why(e)); toast.error(why(e)); }
    setReport(rep); setProgress(""); setBusy(false);
  };

  return (
    <div>
      <PageHeader title="Obraz uchun PNG" />
      <Card className="space-y-3 text-sm">
        <p className="text-muted-foreground">obraz-png.csv va PNG arxivlarini (odezhda_png.zip, komplekty_png.zip) birga tanlang. PNG'lar mavjud mahsulotlarga SKU bo'yicha biriktiriladi va mahsulot "Obraz" sahifasida chiqadi. Jadvalda "color" ustuni bo'lsa, PNG faqat shu rangga biriktiriladi. Qayta yuklasangiz, PNG almashtiriladi.</p>
        <label className="inline-flex cursor-pointer items-center rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground aria-disabled:opacity-50" aria-disabled={busy}>
          {busy ? "Yuklanmoqda…" : "Fayllarni tanlash"}
          <input type="file" multiple accept=".zip,application/zip,.csv,text/csv,image/png" hidden disabled={busy} onChange={(e) => { const f: File[] = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) void run(f); }} />
        </label>
        {progress && <p>{progress}</p>}
        {report && (
          <div className="space-y-1">
            <p>Obrazga qo'shildi: <b>{report.matched}</b> · PNG topilmadi: <b>{report.noPng.length}</b> · Saytda SKU yo'q: <b>{report.noProduct.length}</b> · Xatolar: <b>{report.errors.length}</b></p>
            {report.errors.length > 0 && <ul className="max-h-60 list-disc overflow-auto pl-5 text-destructive">{report.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
            {report.noPng.length > 0 && <ul className="max-h-40 list-disc overflow-auto pl-5 text-muted-foreground">{report.noPng.map((e) => <li key={e}>PNG yo'q: {e}</li>)}</ul>}
            {report.noProduct.length > 0 && <ul className="max-h-40 list-disc overflow-auto pl-5 text-muted-foreground">{report.noProduct.map((e) => <li key={e}>SKU yo'q: {e}</li>)}</ul>}
          </div>
        )}
      </Card>
    </div>
  );
}
