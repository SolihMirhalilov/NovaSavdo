import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Field, Loading, Modal, PageHeader, Select, Table, Td, Th } from "@/components/admin/ui";
import { slugify } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/categories")({ component: Page });
type C = Database["public"]["Tables"]["categories"]["Row"];

function Page() {
  const [rows, setRows] = useState<C[] | null>(null);
  const [edit, setEdit] = useState<C | "new" | null>(null);
  const load = async () => { const r = await supabase.from("categories").select("*").order("sort_order"); setRows(r.data ?? []); };
  useEffect(() => { void load(); }, []);
  const del = async (c: C) => { if (!confirm("O'chirilsinmi?")) return; const r = await supabase.from("categories").delete().eq("id", c.id); if (r.error) toast.error("Kategoriyada mahsulotlar yoki ichki kategoriyalar bor"); void load(); void refreshCatalog(); };
  const ordered = (rows ?? []).filter((c) => !c.parent_id).flatMap((p) => [p, ...(rows ?? []).filter((c) => c.parent_id === p.id)]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) ?? "").trim();
    const p = { name_ru: g("name_ru"), name_uz: g("name_uz") || g("name_ru"), name_en: g("name_en") || g("name_ru"), parent_id: g("parent_id") || null, icon: g("icon") || "Package", sort_order: Number(g("sort_order") || 0), is_active: f.get("is_active") === "on" };
    const r = edit && edit !== "new" ? await supabase.from("categories").update(p).eq("id", edit.id) : await supabase.from("categories").insert({ ...p, slug: slugify(p.name_ru) });
    if (r.error) { toast.error(r.error.message); return; }
    toast.success("Saqlandi"); setEdit(null); void load(); void refreshCatalog();
  };
  const row = edit && edit !== "new" ? edit : null;
  return (
    <div>
      <PageHeader title="Kategoriyalar" actions={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Qo'shish</Btn>} />
      {!rows ? <Loading /> : (
        <Table><thead><tr><Th>Nomi</Th><Th>Slug</Th><Th>Tartib</Th><Th>Faol</Th><Th /></tr></thead><tbody>
          {ordered.map((c) => <tr key={c.id}><Td className={c.parent_id ? "pl-8" : "font-semibold"}>{c.parent_id ? "— " : ""}{c.name_ru}</Td><Td>{c.slug}</Td><Td>{c.sort_order}</Td><Td>{c.is_active ? "✓" : "—"}</Td>
            <Td className="whitespace-nowrap"><Btn variant="ghost" onClick={() => setEdit(c)} aria-label="Tahrirlash"><Pencil className="h-4 w-4" /></Btn><Btn variant="ghost" onClick={() => del(c)} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn></Td></tr>)}
        </tbody></Table>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={row ? "Tahrirlash" : "Yangi kategoriya"}>
        <form key={row?.id ?? "new"} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Nomi (RU) *" name="name_ru" required defaultValue={row?.name_ru} />
          <Field label="Nomi (UZ)" name="name_uz" defaultValue={row?.name_uz} />
          <Field label="Nomi (EN)" name="name_en" defaultValue={row?.name_en} />
          <Select label="Ota kategoriya" name="parent_id" defaultValue={row?.parent_id ?? ""}><option value="">— Asosiy —</option>{(rows ?? []).filter((c) => !c.parent_id && c.id !== row?.id).map((c) => <option key={c.id} value={c.id}>{c.name_ru}</option>)}</Select>
          <Field label="Ikona (lucide nomi)" name="icon" defaultValue={row?.icon ?? "Package"} />
          <Field label="Tartib" name="sort_order" type="number" defaultValue={row?.sort_order ?? 0} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={row?.is_active ?? true} />Faol</label>
          <div className="flex justify-end gap-2 sm:col-span-2"><Btn type="submit">Saqlash</Btn></div>
        </form>
      </Modal>
    </div>
  );
}
