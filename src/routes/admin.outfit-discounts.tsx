import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin/outfit-discounts")({ component: Page });
type Rule = Database["public"]["Tables"]["outfit_discount_rules"]["Row"];

/** Same keys as OUTFIT_CATEGORIES in admin.products.tsx and outfit_category_matches() in the database. */
const CATEGORY_LABELS: Record<string, string> = {
  outerwear: "Верхняя одежда",
  tops: "Рубашки, футболки, свитера",
  bottoms: "Брюки и джинсы",
  shoes: "Обувь",
  hats: "Головные уборы",
  bags: "Сумки",
  accessory: "Аксессуары",
};

const isCountOnly = (r: Rule) => !r.required_categories.length && !r.additional_categories.length && !r.required_product_ids.length;

function conditionText(r: Rule): string {
  const cats = [...r.required_categories, ...r.additional_categories].map((c) => CATEGORY_LABELS[c] ?? c);
  const parts = [`от ${r.minimum_quantity} шт.`];
  if (cats.length) parts.push(`обязательно: ${cats.join(", ")}`);
  if (r.required_product_ids.length) parts.push(`товары: ${r.required_product_ids.length}`);
  return parts.join(" · ");
}

function Page() {
  const [rows, setRows] = useState<Rule[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<Rule | "new" | null>(null);
  const load = async () => {
    const r = await supabase.from("outfit_discount_rules").select("*").order("minimum_quantity").order("discount_percentage");
    if (r.error) setErr(r.error); else setRows(r.data);
  };
  useEffect(() => { void load(); }, []);

  const del = async (r: Rule) => {
    if (!confirm(`Удалить скидку «${r.name}»?`)) return;
    const res = await supabase.from("outfit_discount_rules").delete().eq("id", r.id);
    if (res.error) toast.error(res.error.message);
    void load();
  };
  const toggleActive = async (r: Rule) => {
    const res = await supabase.from("outfit_discount_rules").update({ is_active: !r.is_active }).eq("id", r.id);
    if (res.error) toast.error(res.error.message);
    void load();
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    const minimum = Math.round(Number(g("minimum_quantity")));
    const percent = Math.round(Number(g("discount_percentage")));
    if (!(minimum >= 1 && minimum <= 50)) { toast.error("Количество вещей: от 1 до 50"); return; }
    if (!(percent >= 1 && percent <= 90)) { toast.error("Скидка: от 1 до 90%"); return; }
    const categories = f.getAll("required_categories").map(String);
    const r = {
      name: g("name") || `${minimum} шт. — ${percent}%`,
      minimum_quantity: minimum,
      discount_percentage: percent,
      required_categories: categories,
      discount_scope: "entire",
      priority: minimum,
      starts_at: g("starts_at"),
      ends_at: g("ends_at"),
      is_active: f.get("is_active") === "on",
    };
    if (r.ends_at < r.starts_at) { toast.error("Дата окончания раньше даты начала"); return; }
    const res = edit && edit !== "new"
      ? await supabase.from("outfit_discount_rules").update(r).eq("id", edit.id)
      : await supabase.from("outfit_discount_rules").insert(r);
    if (res.error) { toast.error(res.error.message); return; }
    toast.success("Saqlandi");
    setEdit(null);
    void load();
  };

  const row = edit && edit !== "new" ? edit : null;
  const today = new Date().toISOString().slice(0, 10);
  const activeTiers = (rows ?? []).filter((r) => r.is_active && isCountOnly(r) && r.starts_at <= today && r.ends_at >= today);

  return (
    <div>
      <PageHeader title="Скидки за образ" actions={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Qo'shish</Btn>} />
      <div className="mb-4 space-y-1 text-sm text-muted-foreground">
        <p>Скидка даётся на весь образ из конструктора «Образ», в зависимости от количества вещей. Например: 2 вещи −5%, 3 вещи −8%, 4 вещи −10%, 5 вещей −13%.</p>
        <p>Если подходят несколько скидок, покупатель получает самую большую. Сумма в корзине и в заказе считается по этим правилам на сервере.</p>
        {activeTiers.length > 0 && <p className="font-semibold text-foreground">Сейчас на сайте: {activeTiers.map((r) => `${r.minimum_quantity} шт. −${r.discount_percentage}%`).join(" · ")}</p>}
      </div>
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !rows.length ? <Empty text="Скидок пока нет" /> : (
        <Table>
          <thead><tr><Th>Название</Th><Th>Условие</Th><Th>Скидка</Th><Th>Срок</Th><Th>Faol</Th><Th /></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium">{r.name}</Td>
                <Td className="text-xs">{conditionText(r)}</Td>
                <Td className="font-bold">{r.discount_percentage}%</Td>
                <Td className="text-xs">{r.starts_at} — {r.ends_at}</Td>
                <Td><input type="checkbox" checked={r.is_active} onChange={() => void toggleActive(r)} aria-label="Faol" /></Td>
                <Td className="whitespace-nowrap">
                  <Btn variant="ghost" onClick={() => setEdit(r)} aria-label="Tahrirlash"><Pencil className="h-4 w-4" /></Btn>
                  <Btn variant="ghost" onClick={() => void del(r)} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={row ? "Изменить скидку" : "Новая скидка за образ"}>
        <form key={row?.id ?? "new"} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Количество вещей в образе (от) *" name="minimum_quantity" type="number" min={1} max={50} required defaultValue={row?.minimum_quantity ?? 2} />
          <Field label="Скидка % *" name="discount_percentage" type="number" min={1} max={90} required defaultValue={row?.discount_percentage ?? 5} />
          <Field label="Название (необязательно)" name="name" defaultValue={row?.name ?? ""} placeholder="Например: 3 вещи — 8%" />
          <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" name="is_active" defaultChecked={row?.is_active ?? true} />Faol</label>
          <Field label="Начало *" name="starts_at" type="date" required defaultValue={row?.starts_at ?? today} />
          <Field label="Окончание *" name="ends_at" type="date" required defaultValue={row?.ends_at ?? "2099-12-31"} />
          <fieldset className="space-y-1 sm:col-span-2">
            <legend className="text-xs font-semibold text-muted-foreground">Обязательные разделы (необязательно; если ничего не отмечено, считается только количество)</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <label key={value} className="flex items-center gap-1.5 text-sm">
                  <input type="checkbox" name="required_categories" value={value} defaultChecked={row?.required_categories.includes(value) ?? false} />{label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex justify-end gap-2 sm:col-span-2"><Btn type="submit">Saqlash</Btn></div>
        </form>
      </Modal>
    </div>
  );
}
