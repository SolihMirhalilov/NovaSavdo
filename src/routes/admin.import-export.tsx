import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Btn, Card, PageHeader, errMsg } from "@/components/admin/ui";
import { slugify, uploadImage } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import { baseName, csvToManifest, imageMime, parseManifest } from "@/lib/productImport";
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
    </div>
  );
}

type Report = { created: number; skipped: string[]; errors: string[]; warnings: string[] };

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
      // Images and products.json may come in one or several ZIPs (e.g. Google Drive folder downloads) or as loose files.
      const files = new Map<string, Uint8Array>();
      // A Google Drive download of several folders is a ZIP that can hold other ZIPs, so open those too (two levels deep).
      const add = async (name: string, bytes: Uint8Array, depth: number): Promise<void> => {
        if (/\.zip$/i.test(name) && depth < 3) {
          for (const [path, data] of await unzip(bytes)) await add(path, data, depth + 1);
        } else { files.set(name, bytes); files.set(baseName(name), bytes); }
      };
      for (const f of picked) await add(f.name, new Uint8Array(await f.arrayBuffer()), 0);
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
