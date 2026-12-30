import { createFileRoute } from "@tanstack/react-router";
import { Ban, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, Modal, ORDER_STATUSES, PageHeader, Select, Table, Td, Th, Area, statusLabel } from "@/components/admin/ui";
import { OrderTracking } from "@/components/admin/OrderTracking";
import { meta } from "@/lib/meta";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatUZS } from "@/lib/format";

export const Route = createFileRoute("/admin/orders")({ head: () => meta("Заказы и доставка", "Товары клиентов, оплата и доставка Nuqta"), component: Page });
type O = Database["public"]["Tables"]["orders"]["Row"] & { order_items: Database["public"]["Tables"]["order_items"]["Row"][] };
type St = Database["public"]["Enums"]["order_status"];

function Page() {
  const [rows, setRows] = useState<O[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<O | null>(null);
  const load = async () => {
    let q = supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(200);
    if (filter) q = q.eq("status", filter as St);
    const r = await q; if (r.error) setErr(r.error); else { setErr(null); setRows(r.data as O[]); setOpen((previous) => previous ? (r.data as O[]).find((o) => o.id === previous.id) ?? null : null); }
  };
  useEffect(() => { void load(); }, [filter]);
  const setStatus = async (o: O, status: St) => {
    if (status === o.status) return;
    if (status === "cancelled" && !confirm(`Buyurtma #${o.number} bekor qilinsinmi? Mahsulotlar omborga qaytadi.`)) { void load(); return; }
    if (o.status === "cancelled" && !confirm(`Buyurtma #${o.number} qayta ochilsinmi? Mahsulotlar ombordan yana olinadi.`)) { void load(); return; }
    const r = await supabase.from("orders").update({ status }).eq("id", o.id);
    if (r.error) toast.error(stockError(r.error.message)); else toast.success(status === "cancelled" ? "Buyurtma bekor qilindi, mahsulotlar omborga qaytdi" : "Saqlandi");
    void load();
  };
  const del = async (o: O) => { if (!confirm("Buyurtma o'chirilsinmi?")) return; const r = await supabase.from("orders").delete().eq("id", o.id); if (r.error) toast.error(r.error.message); setOpen(null); void load(); };
  const saveNote = async (o: O, note: string) => { const r = await supabase.from("orders").update({ internal_note: note || null }).eq("id", o.id); if (r.error) toast.error(r.error.message); else toast.success("Saqlandi"); void load(); };
  const list = (rows ?? []).filter((o) => `${o.number} ${o.customer_name} ${o.phone} ${o.order_items.map((i) => i.name).join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div>
      <PageHeader title="Buyurtmalar" actions={<><Field label="Клиент, телефон, товар или №" value={search} onChange={(e) => setSearch(e.target.value)} /><Select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">Barchasi</option>{ORDER_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></>} />
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !list.length ? <Empty text="Buyurtmalar yo'q" /> : (
        <Table><thead><tr><Th>№</Th><Th>Sana</Th><Th>Mijoz</Th><Th>Telefon</Th><Th>Summa</Th><Th>Оплата / звонок</Th><Th>Holat</Th><Th /></tr></thead><tbody>
          {list.map((o) => <tr key={o.id} className={o.status === "cancelled" ? "cursor-pointer opacity-60" : "cursor-pointer"} onClick={() => setOpen(o)}>
            <Td className="font-semibold">#{o.number}</Td><Td className="text-xs">{new Date(o.created_at).toLocaleString()}</Td><Td>{o.customer_name}</Td>
            <Td><a href={`tel:${o.phone}`} onClick={(e) => e.stopPropagation()} className="text-primary">{o.phone}</a></Td><Td>{formatUZS(Number(o.total))}</Td>
             <Td><div className="whitespace-nowrap text-xs">{o.is_paid ? "Оплачен" : "Не оплачен"}<br />{o.customer_contacted ? "Связались" : "Не обзвонен"}</div></Td>
            <Td><span onClick={(e) => e.stopPropagation()}><Select value={o.status} onChange={(e) => setStatus(o, e.target.value as St)}>{ORDER_STATUSES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></span>{o.status === "cancelled" && o.cancelled_by === "customer" && <div className="mt-1 text-xs font-semibold text-destructive">Mijoz bekor qildi</div>}</Td>
            <Td><Btn variant="ghost" onClick={(e) => { e.stopPropagation(); void del(o); }} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn></Td></tr>)}
        </tbody></Table>
      )}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? `Buyurtma #${open.number} — ${statusLabel(open.status)}` : ""}>
        {open && <div className="space-y-3 text-sm">
          <p><b>{open.customer_name}</b> · <a className="text-primary" href={`tel:${open.phone}`}>{open.phone}</a></p>
          {open.address && <p>Manzil: {open.address}</p>}{open.comment && <p>Izoh: {open.comment}</p>}
          {open.status === "cancelled" ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 font-semibold text-destructive">{cancelledLine(open)}</p>
          ) : (
            <div className="flex justify-end"><Btn variant="outline" className="text-destructive" onClick={() => void setStatus(open, "cancelled")}><Ban className="h-4 w-4" />Buyurtmani bekor qilish</Btn></div>
          )}
          <OrderTracking order={open} onChange={() => void load()} />
          <QuantityDiscountLine items={open.order_items} />
          <DeliveryLines order={open} />
          <form onSubmit={(e) => { e.preventDefault(); void saveNote(open, String(new FormData(e.currentTarget).get("note") ?? "")); }} className="space-y-2">
            <Area label="Ichki izoh" name="note" defaultValue={open.internal_note ?? ""} /><div className="flex justify-end"><Btn type="submit">Saqlash</Btn></div>
          </form>
        </div>}
      </Modal>
    </div>
  );
}

/** Goods, delivery and what the buyer pays. delivery_fee comes from db/delivery-fee.sql; older orders have 0. */
function DeliveryLines({ order }: { order: O }) {
  const raw = (order as O & { delivery_fee?: number | string | null }).delivery_fee;
  const fee = raw === null || raw === undefined ? 0 : Number(raw);
  const goods = Number(order.total);
  if (!fee) return <p className="text-right text-base font-bold">Jami: {formatUZS(goods)}{raw !== null && raw !== undefined && <span className="block text-xs font-normal text-muted-foreground">Доставка бесплатная</span>}</p>;
  return (
    <div className="space-y-0.5 text-right">
      <p className="text-xs text-muted-foreground">Товары: {formatUZS(goods)} · Доставка: {formatUZS(fee)}</p>
      <p className="text-base font-bold">К оплате: {formatUZS(goods + fee)}</p>
    </div>
  );
}

/** "out_of_stock:Name" from the database when a cancelled order is reopened without stock. */
function stockError(message: string) {
  const m = message.match(/out_of_stock:(.+)/);
  return m ? `Omborda yetarli emas: ${m[1]}` : message;
}

function cancelledLine(o: O) {
  const who = o.cancelled_by === "customer" ? "Mijoz saytda bekor qildi" : "Bekor qilindi";
  return o.cancelled_at ? `${who} · ${new Date(o.cancelled_at).toLocaleString()}` : who;
}

/** Shows the "more items, bigger discount" the order got, and how much it saved, next to the total. */
function QuantityDiscountLine({ items }: { items: O["order_items"] }) {
  const percent = Math.max(0, ...items.map((i) => i.quantity_discount_percent ?? 0));
  if (!percent) return null;
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const saved = items.reduce((s, i) => s + (i.quantity_discount_percent ? (Number(i.original_price ?? i.price) - Number(i.price)) * i.quantity : 0), 0);
  return <p className="text-right text-sale">Скидка за количество ({count} шт.): −{percent}% · −{formatUZS(saved)}</p>;
}
