import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Select, Table, Td, Th, errMsg } from "@/components/admin/ui";
import { uploadImage } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/homepage")({ component: Page });
type W = Database["public"]["Tables"]["home_widgets"]["Row"];
export const WIDGET_TYPES = [
  ["hero_banner", "Asosiy banner"], ["promo_banner", "Aksiya banneri"], ["flash_sale", "Flash sale (taymer)"], ["countdown", "Taymer"],
  ["info_banner", "Ma'lumot banneri"], ["discounted", "Chegirmadagi mahsulotlar"], ["popular", "Ommabop mahsulotlar"], ["new_arrivals", "Yangi mahsulotlar"],
  ["featured", "Tavsiya etilganlar"], ["category_grid", "Kategoriyalar to'ri"], ["category_carousel", "Kategoriyalar karuseli"],
] as const;
const typeLabel = (t: string) => WIDGET_TYPES.find(([k]) => k === t)?.[1] ?? t;
const toLocal = (s: string | null) => (s ? new Date(s).toISOString().slice(0, 16) : "");

function Page() {
  const [rows, setRows] = useState<W[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<W | "new" | null>(null);
  const load = async () => { const r = await supabase.from("home_widgets").select("*").order("sort_order"); if (r.error) setErr(r.error); else setRows(r.data); };
  useEffect(() => { void load(); }, []);
  const changed = () => { void load(); void refreshCatalog(); };
  const move = async (i: number, d: -1 | 1) => {
    if (!rows) return; const a = rows[i], b = rows[i + d]; if (!a || !b) return;
    await Promise.all([supabase.from("home_widgets").update({ sort_order: b.sort_order }).eq("id", a.id), supabase.from("home_widgets").update({ sort_order: a.sort_order }).eq("id", b.id)]);
    changed();
  };
  const toggle = async (w: W) => { const r = await supabase.from("home_widgets").update({ is_published: !w.is_published }).eq("id", w.id); if (r.error) toast.error(r.error.message); changed(); };
  const del = async (w: W) => { if (!confirm("O'chirilsinmi?")) return; const r = await supabase.from("home_widgets").delete().eq("id", w.id); if (r.error) toast.error(r.error.message); changed(); };
  return (
    <div>
      <PageHeader title="Bosh sahifa bloklari va bannerlar" actions={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Blok qo'shish</Btn>} />
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !rows.length ? <Empty text="Bloklar yo'q" /> : (
        <Table><thead><tr><Th>Tartib</Th><Th /><Th>Turi</Th><Th>Sarlavha</Th><Th>Muddat</Th><Th>Ko'rinadi</Th><Th /></tr></thead><tbody>
          {rows.map((w, i) => (
            <tr key={w.id}>
              <Td className="whitespace-nowrap"><Btn variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Yuqoriga"><ArrowUp className="h-4 w-4" /></Btn><Btn variant="ghost" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label="Pastga"><ArrowDown className="h-4 w-4" /></Btn></Td>
              <Td>{w.image ? <img src={w.image} alt="" className="h-10 w-16 rounded object-cover" /> : null}</Td>
              <Td>{typeLabel(w.type)}</Td><Td className="max-w-64 truncate font-medium">{w.title_ru}</Td>
              <Td className="text-xs text-muted-foreground">{w.ends_at ? `${new Date(w.ends_at).toLocaleDateString()} gacha` : "—"}</Td>
              <Td><input type="checkbox" checked={w.is_published} onChange={() => toggle(w)} aria-label="Ko'rinadi" /></Td>
              <Td className="whitespace-nowrap"><Btn variant="ghost" onClick={() => setEdit(w)} aria-label="Tahrirlash"><Pencil className="h-4 w-4" /></Btn><Btn variant="ghost" onClick={() => del(w)} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn></Td>
            </tr>
          ))}
        </tbody></Table>
      )}
      {edit && <Editor row={edit === "new" ? null : edit} nextOrder={(rows?.at(-1)?.sort_order ?? 0) + 1} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); changed(); }} />}
    </div>
  );
}

function Editor({ row, nextOrder, onClose, onSaved }: { row: W | null; nextOrder: number; onClose: () => void; onSaved: () => void }) {
  const [image, setImage] = useState(row?.image ?? "");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) ?? "").trim();
    const payload = {
      type: g("type"), title_ru: g("title_ru"), title_uz: g("title_uz") || null, title_en: g("title_en") || null,
      subtitle_ru: g("subtitle_ru") || null, subtitle_uz: g("subtitle_uz") || null, subtitle_en: g("subtitle_en") || null,
      image: image || null, link: g("link") || null, item_limit: Number(g("item_limit") || 10),
      starts_at: g("starts_at") ? new Date(g("starts_at")).toISOString() : null, ends_at: g("ends_at") ? new Date(g("ends_at")).toISOString() : null,
      is_published: f.get("is_published") === "on",
    };
    setBusy(true);
    const r = row ? await supabase.from("home_widgets").update(payload).eq("id", row.id) : await supabase.from("home_widgets").insert({ ...payload, sort_order: nextOrder });
    setBusy(false);
    if (r.error) { toast.error(r.error.message); return; }
    toast.success("Saqlandi"); onSaved();
  };
  return (
    <Modal open onClose={onClose} title={row ? "Blokni tahrirlash" : "Yangi blok"}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Select label="Turi" name="type" defaultValue={row?.type ?? "promo_banner"}>{WIDGET_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>
        <Field label="Havola (masalan /category/... yoki /search?q=...)" name="link" defaultValue={row?.link ?? ""} />
        <Field label="Sarlavha (RU) *" name="title_ru" required defaultValue={row?.title_ru} />
        <Field label="Qo'shimcha matn (RU)" name="subtitle_ru" defaultValue={row?.subtitle_ru ?? ""} />
        <Field label="Sarlavha (UZ)" name="title_uz" defaultValue={row?.title_uz ?? ""} />
        <Field label="Qo'shimcha matn (UZ)" name="subtitle_uz" defaultValue={row?.subtitle_uz ?? ""} />
        <Field label="Sarlavha (EN)" name="title_en" defaultValue={row?.title_en ?? ""} />
        <Field label="Qo'shimcha matn (EN)" name="subtitle_en" defaultValue={row?.subtitle_en ?? ""} />
        <Field label="Boshlanish" name="starts_at" type="datetime-local" defaultValue={toLocal(row?.starts_at ?? null)} />
        <Field label="Tugash (taymer uchun)" name="ends_at" type="datetime-local" defaultValue={toLocal(row?.ends_at ?? null)} />
        <Field label="Mahsulotlar soni" name="item_limit" type="number" min={1} max={40} defaultValue={row?.item_limit ?? 10} />
        <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="is_published" defaultChecked={row?.is_published ?? true} />Saytda ko'rsatish</label>
        <div className="space-y-2 sm:col-span-2">
          <span className="text-xs font-semibold text-muted-foreground">Banner rasmi</span>
          <div className="flex items-center gap-3">
            {image && <img src={image} alt="" className="h-20 w-36 rounded-lg object-cover" />}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"><Upload className="h-4 w-4" />Rasm yuklash
              <input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; try { setImage(await uploadImage(file, "banners")); } catch (er) { toast.error(errMsg(er)); } }} /></label>
            {image && <Btn type="button" variant="ghost" onClick={() => setImage("")}>Olib tashlash</Btn>}
          </div>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2"><Btn type="button" variant="outline" onClick={onClose}>Bekor</Btn><Btn type="submit" disabled={busy}>Saqlash</Btn></div>
      </form>
    </Modal>
  );
}
