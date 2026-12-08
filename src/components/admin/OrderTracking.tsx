import { useState } from "react";
import { toast } from "sonner";
import { Field, Select } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { DELIVERY_STAGES, estimatedArrival } from "@/lib/adminAnalytics";
import { formatUZS } from "@/lib/format";

export type TrackedOrder = Database["public"]["Tables"]["orders"]["Row"] & { order_items: Database["public"]["Tables"]["order_items"]["Row"][] };
export function OrderTracking({ order, onChange }: { order: TrackedOrder; onChange: () => void }) {
  const [busy, setBusy] = useState(false);
  const flags = async (key: "is_paid" | "customer_contacted", value: boolean) => {
    setBusy(true);
    const patch = key === "is_paid" ? { is_paid: value } : { customer_contacted: value };
    const { error } = await supabase.from("orders").update(patch).eq("id", order.id).select("id").single();
    setBusy(false); if (error) toast.error(error.message); else { toast.success("Сохранено"); onChange(); }
  };
  const item = async (id: string, patch: { delivery_stage?: string; china_departed_at?: string | null }) => {
    setBusy(true);
    const { error } = await supabase.from("order_items").update(patch).eq("id", id).select("id").single();
    setBusy(false); if (error) toast.error(error.message); else { toast.success("Сохранено"); onChange(); }
  };
  return <section className="space-y-4">
    <div className="flex flex-wrap gap-5 border-y py-3">
      <label className="flex items-center gap-2 text-sm"><input className="h-4 w-4 accent-primary" type="checkbox" checked={order.is_paid} disabled={busy} onChange={(e) => void flags("is_paid", e.target.checked)} />Оплачен</label>
      <label className="flex items-center gap-2 text-sm"><input className="h-4 w-4 accent-primary" type="checkbox" checked={order.customer_contacted} disabled={busy} onChange={(e) => void flags("customer_contacted", e.target.checked)} />Связались с клиентом</label>
    </div>
    <h3 className="font-bold">Товары и доставка</h3>
    <div className="divide-y">{order.order_items.map((i) => {
      const arrival = estimatedArrival(i.china_departed_at);
      return <div key={i.id} className="space-y-3 py-3"><div className="flex flex-wrap justify-between gap-2"><p className="min-w-0 break-words font-medium">{i.name}{i.size ? ` · ${i.size}` : ""}{i.color ? ` · ${i.color}` : ""}</p><p className="text-muted-foreground">{i.quantity} шт. · {formatUZS(Number(i.price) * i.quantity)}</p></div>
        <div className="grid items-end gap-3 sm:grid-cols-2"><Select label="Где товар" value={i.delivery_stage} disabled={busy} onChange={(e) => void item(i.id, { delivery_stage: e.target.value })}>{DELIVERY_STAGES.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</Select><Field label="Отправлен из Китая" type="date" value={i.china_departed_at ?? ""} disabled={busy} onChange={(e) => void item(i.id, { china_departed_at: e.target.value || null })} /></div>
        {arrival && <p className="text-xs text-muted-foreground">Ориентировочно в Узбекистане: {arrival} · обычно 7 дней</p>}
      </div>;
    })}</div>
  </section>;
}