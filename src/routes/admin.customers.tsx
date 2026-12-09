import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, Modal, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { OrderTracking, type TrackedOrder } from "@/components/admin/OrderTracking";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin/customers")({ head: () => meta("Клиенты и покупки", "Клиенты, заказанные товары и доставка Nova Savdo"), component: Page });
type C = Database["public"]["Tables"]["customers"]["Row"];

function Page() {
  const [rows, setRows] = useState<C[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<C | null>(null);
  const [orders, setOrders] = useState<TrackedOrder[] | null>(null);
  const [orderError, setOrderError] = useState<unknown>(null);
  const loadOrders = async (customer: C) => {
    const result = await supabase.from("orders").select("*, order_items(*)").eq("customer_id", customer.id).order("created_at", { ascending: false });
    if (result.error) setOrderError(new Error(result.error.message)); else { setOrderError(null); setOrders(result.data); }
  };
  const load = async () => { const r = await supabase.from("customers").select("*, orders(count)").order("created_at", { ascending: false }).limit(500); if (r.error) setErr(r.error); else setRows(r.data.map(({ orders, ...c }) => ({ ...c, orders_count: orders[0]?.count ?? 0 }))); };
  useEffect(() => { void load(); }, []);
  const del = async (c: C) => { if (!confirm("O'chirilsinmi?")) return; const r = await supabase.from("customers").delete().eq("id", c.id); if (r.error) toast.error("Mijozning buyurtmalari bor, o'chirib bo'lmaydi"); void load(); };
  const list = (rows ?? []).filter((c) => !q || `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase()));
  const seg = (n: number) => (n >= 5 ? "VIP" : n >= 2 ? "Qaytgan" : "Yangi");
  return (
    <div>
      <PageHeader title="Mijozlar" actions={<Field label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} />} />
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !list.length ? <Empty text="Mijozlar yo'q" /> : (
        <Table><thead><tr><Th>Ism</Th><Th>Telefon</Th><Th>Manzil</Th><Th>Buyurtmalar</Th><Th>Guruh</Th><Th>Sana</Th><Th /></tr></thead><tbody>
          {list.map((c) => <tr key={c.id}><Td className="font-medium"><Btn variant="ghost" onClick={() => { setSelected(c); setOrders(null); setOrderError(null); void loadOrders(c); }}>{c.name}</Btn></Td><Td><a className="text-primary" href={`tel:${c.phone}`}>{c.phone}</a></Td><Td>{c.address ?? "—"}</Td><Td>{c.orders_count}</Td><Td>{seg(c.orders_count)}</Td><Td className="text-xs">{new Date(c.created_at).toLocaleDateString()}</Td>
            <Td><Btn variant="ghost" onClick={() => del(c)} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn></Td></tr>)}
        </tbody></Table>
      )}
      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected ? `Клиент: ${selected.name}` : "Клиент"}>
        {selected && <div className="space-y-4"><a href={`tel:${selected.phone}`} className="text-primary">{selected.phone}</a>{selected.address && <p className="text-sm">{selected.address}</p>}{orderError ? <ErrorBox error={orderError} /> : orders === null ? <Loading /> : !orders.length ? <Empty text="Заказов пока нет" /> : <div className="divide-y">{orders.map((order) => <section key={order.id} className="py-4"><div className="mb-3 flex flex-wrap justify-between gap-2"><h3 className="font-bold">Заказ #{order.number}</h3><span className="text-sm">{formatUZS(Number(order.total))} · {new Date(order.created_at).toLocaleDateString()}</span></div><OrderTracking order={order} onChange={() => void loadOrders(selected)} /></section>)}</div>}</div>}
      </Modal>
    </div>
  );
}
