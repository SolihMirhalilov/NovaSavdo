import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Select, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin/promotions")({ component: Page });
type P = Database["public"]["Tables"]["promotions"]["Row"];
type Cat = { id: string; name_ru: string };

function Page() {
  const [rows, setRows] = useState<P[] | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<P | "new" | null>(null);
  const load = async () => {
    const [r, c] = await Promise.all([supabase.from("promotions").select("*").order("starts_at", { ascending: false }), supabase.from("categories").select("id, name_ru").order("sort_order")]);
    if (r.error) setErr(r.error); else setRows(r.data); setCats(c.data ?? []);
  };
  useEffect(() => { void load(); }, []);
  const del = async (p: P) => { if (!confirm("O'chirilsinmi?")) return; const r = await supabase.from("promotions").delete().eq("id", p.id); if (r.error) toast.error(r.error.message); void load(); };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) ?? "").trim();
    const p = { name: g("name"), discount_percent: Math.min(99, Math.max(1, Number(g("discount_percent")))), category_id: g("category_id") || null, starts_at: g("starts_at"), ends_at: g("ends_at"), is_active: f.get("is_active") === "on" };
    if (p.ends_at < p.starts_at) { toast.error("Tugash sanasi boshlanishdan oldin"); return; }
    const r = edit && edit !== "new" ? await supabase.from("promotions").update(p).eq("id", edit.id) : await supabase.from("promotions").insert(p);
    if (r.error) { toast.error(r.error.message); return; }
    toast.success("Saqlandi"); setEdit(null); void load();
  };
  const row = edit && edit !== "new" ? edit : null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div>
      <PageHeader title="Aksiyalar" actions={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Qo'shish</Btn>} />
      <p className="mb-3 text-sm text-muted-foreground">Bosh sahifadagi aksiya bannerlarini «Bosh sahifa» bo'limida o'zgartiring.</p>
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !rows.length ? <Empty text="Aksiyalar yo'q" /> : (
        <Table><thead><tr><Th>Nomi</Th><Th>Chegirma</Th><Th>Kategoriya</Th><Th>Muddat</Th><Th>Faol</Th><Th /></tr></thead><tbody>
          {rows.map((p) => <tr key={p.id}><Td className="font-medium">{p.name}</Td><Td>{p.discount_percent}%</Td><Td>{cats.find((c) => c.id === p.category_id)?.name_ru ?? "Barchasi"}</Td><Td className="text-xs">{p.starts_at} — {p.ends_at}</Td><Td>{p.is_active ? "✓" : "—"}</Td>
            <Td className="whitespace-nowrap"><Btn variant="ghost" onClick={() => setEdit(p)} aria-label="Tahrirlash"><Pencil className="h-4 w-4" /></Btn><Btn variant="ghost" onClick={() => del(p)} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn></Td></tr>)}
        </tbody></Table>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={row ? "Tahrirlash" : "Yangi aksiya"}>
        <form key={row?.id ?? "new"} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Nomi *" name="name" required defaultValue={row?.name} />
          <Field label="Chegirma % *" name="discount_percent" type="number" min={1} max={99} required defaultValue={row?.discount_percent ?? 10} />
          <Select label="Kategoriya" name="category_id" defaultValue={row?.category_id ?? ""}><option value="">Barchasi</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.name_ru}</option>)}</Select>
          <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="is_active" defaultChecked={row?.is_active ?? true} />Faol</label>
          <Field label="Boshlanish *" name="starts_at" type="date" required defaultValue={row?.starts_at ?? today} />
          <Field label="Tugash *" name="ends_at" type="date" required defaultValue={row?.ends_at ?? today} />
          <div className="flex justify-end gap-2 sm:col-span-2"><Btn type="submit">Saqlash</Btn></div>
        </form>
      </Modal>
    </div>
  );
}
