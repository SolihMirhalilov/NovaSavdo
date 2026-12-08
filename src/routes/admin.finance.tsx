import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Area, Btn, Card, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Select, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { FINANCE_CATEGORIES, financeMetrics } from "@/lib/adminAnalytics";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/admin/finance")({ head: () => meta("Финансы", "Учёт доходов и расходов магазина Nova Savdo"), component: Finance });
type Entry = Database["public"]["Tables"]["finance_entries"]["Row"];
const today = () => new Date().toLocaleDateString("en-CA");
function Finance() {
  const client = useQueryClient();
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [direction, setDirection] = useState("");
  const [edit, setEdit] = useState<Entry | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["finance", from, to], queryFn: async () => {
    let request = supabase.from("finance_entries").select("*").order("entry_date", { ascending: false });
    if (from) request = request.gte("entry_date", from);
    if (to) request = request.lte("entry_date", to);
    const { data, error } = await request;
    if (error) throw new Error(error.message);
    return data;
  } });
  const refresh = () => { void client.invalidateQueries({ queryKey: ["finance"] }); void client.invalidateQueries({ queryKey: ["admin-analytics"] }); };
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (busy) return;
    const form = new FormData(event.currentTarget);
    const amount = Number(form.get("amount"));
    if (!Number.isFinite(amount) || amount <= 0) { toast.error("Введите сумму больше нуля"); return; }
    const value = { entry_date: String(form.get("date")), direction: String(form.get("direction")), category: String(form.get("category")), amount, note: String(form.get("note") ?? "").trim() };
    setBusy(true);
    const result = edit && edit !== "new" ? await supabase.from("finance_entries").update(value).eq("id", edit.id).select("id").single() : await supabase.from("finance_entries").insert(value).select("id").single();
    setBusy(false);
    if (result.error) { toast.error(result.error.message); return; }
    toast.success("Запись сохранена"); setEdit(null); refresh();
  };
  const remove = async (entry: Entry) => {
    if (!confirm("Удалить финансовую запись?")) return;
    const { error } = await supabase.from("finance_entries").delete().eq("id", entry.id);
    if (error) toast.error(error.message); else { toast.success("Запись удалена"); refresh(); }
  };
  const totals = financeMetrics(q.data ?? []);
  const rows = (q.data ?? []).filter((e) => !direction || e.direction === direction);
  const current = edit && edit !== "new" ? edit : null;
  return <div className="space-y-5">
    <PageHeader title="Доходы и расходы" actions={<Btn onClick={() => setEdit("new")}><Plus className="h-4 w-4" />Добавить запись</Btn>} />
    <div className="flex flex-wrap items-end gap-3"><Field label="С даты" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="По дату" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /><Select label="Тип" value={direction} onChange={(e) => setDirection(e.target.value)}><option value="">Все записи</option><option value="income">Доходы</option><option value="expense">Расходы</option></Select></div>
    <div className="grid gap-3 sm:grid-cols-3">{[["Доходы по учёту", totals.income], ["Расходы по учёту", totals.expenses], ["Баланс", totals.balance]].map(([label, value]) => <Card key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 break-words text-xl font-bold">{formatUZS(Number(value))}</p></Card>)}</div>
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : !rows.length ? <Empty text="Финансовых записей пока нет" /> : <Table><thead><tr><Th>Дата</Th><Th>Тип</Th><Th>Категория</Th><Th>Сумма</Th><Th>Комментарий</Th><Th>Действия</Th></tr></thead><tbody>{rows.map((e) => <tr key={e.id}><Td>{e.entry_date}</Td><Td>{e.direction === "income" ? "Доход" : "Расход"}</Td><Td>{FINANCE_CATEGORIES.find(([key]) => key === e.category)?.[1] ?? e.category}</Td><Td className={e.direction === "income" ? "text-primary font-semibold whitespace-nowrap" : "font-semibold whitespace-nowrap"}>{formatUZS(e.amount)}</Td><Td className="max-w-64 break-words">{e.note || "—"}</Td><Td><div className="flex gap-1"><Btn variant="ghost" aria-label="Изменить запись" onClick={() => setEdit(e)}><Pencil className="h-4 w-4" /></Btn><Btn variant="ghost" aria-label="Удалить запись" onClick={() => void remove(e)}><Trash2 className="h-4 w-4" /></Btn></div></Td></tr>)}</tbody></Table>}
    <Modal open={edit !== null} title={current ? "Изменить запись" : "Новая запись"} onClose={() => { if (!busy) setEdit(null); }}>
      <form key={current?.id ?? "new"} onSubmit={(e) => void save(e)} className="space-y-4"><div className="grid gap-4 sm:grid-cols-2"><Field label="Дата" name="date" type="date" required defaultValue={current?.entry_date ?? today()} /><Select label="Тип записи" name="direction" defaultValue={current?.direction ?? "expense"}><option value="income">Доход</option><option value="expense">Расход</option></Select><Select label="Категория" name="category" defaultValue={current?.category ?? "opex"}>{FINANCE_CATEGORIES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select><Field label="Сумма, UZS" name="amount" type="number" step="0.01" min="0.01" max="999999999999" required defaultValue={current?.amount} /></div><Area label="Комментарий" name="note" maxLength={2000} defaultValue={current?.note ?? ""} /><div className="flex justify-end"><Btn type="submit" disabled={busy}>{busy ? "Сохранение…" : "Сохранить"}</Btn></div></form>
    </Modal>
  </div>;
}