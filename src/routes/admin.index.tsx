import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Card, ErrorBox, Field, Loading, PageHeader, Select, statusLabel } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { isConfirmedStatus, orderMetrics } from "@/lib/adminAnalytics";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/admin/")({ head: () => meta("Обзор магазина", "Основные показатели и заказы Nova Savdo"), component: Dashboard });

function range(p: string, from: string, to: string): [string, string] {
  // Whole days only: a range ending at "now" changes every render and the query never settles.
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setHours(23, 59, 59, 999);
  if (p === "week") start.setDate(start.getDate() - 6);
  if (p === "month") start.setDate(start.getDate() - 29);
  if (p === "custom" && from) return [new Date(from + "T00:00:00").toISOString(), new Date((to || from) + "T23:59:59.999").toISOString()];
  return [start.toISOString(), end.toISOString()];
}

function Dashboard() {
  const [period, setPeriod] = useState("month");
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [start, end] = range(period, from, to);
  const q = useQuery({
    queryKey: ["dashboard", start, end],
    queryFn: async () => {
      const [products, cats, customers, inv, orders, items] = await Promise.all([
        supabase.from("products").select("id", { count: "exact", head: true }),
        supabase.from("categories").select("id", { count: "exact", head: true }),
        supabase.from("customers").select("id", { count: "exact", head: true }),
        supabase.from("inventory").select("quantity, products(name_ru, sku)"),
        supabase.from("orders").select("id, number, customer_name, phone, total, status, is_paid, created_at").gte("created_at", start).lte("created_at", end).order("created_at", { ascending: false }),
        supabase.from("order_items").select("name, quantity, price, orders!inner(created_at, status)").gte("orders.created_at", start).lte("orders.created_at", end),
      ]);
      const e = products.error || cats.error || customers.error || inv.error || orders.error || items.error;
      if (e) throw new Error(e.message);
      const os = orders.data ?? [];
      const best = new Map<string, { qty: number; sum: number }>();
      for (const i of items.data ?? []) {
        // Best sellers count only accepted orders, not unconfirmed requests.
        if (!isConfirmedStatus((i.orders as { status: string }).status)) continue;
        const b = best.get(i.name) ?? { qty: 0, sum: 0 }; b.qty += i.quantity; b.sum += i.quantity * Number(i.price); best.set(i.name, b);
      }
      return {
        products: products.count ?? 0, categories: cats.count ?? 0, customers: customers.count ?? 0,
        low: (inv.data ?? []).filter((r) => r.quantity > 0 && r.quantity <= 5), out: (inv.data ?? []).filter((r) => r.quantity === 0),
        orders: os, best: [...best.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5),
      };
    },
  });
  return (
    <div className="space-y-5">
      <PageHeader title="Boshqaruv paneli" actions={
        <div className="flex flex-wrap items-end gap-2">
          <Select value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Davr"><option value="today">Bugun</option><option value="week">Hafta</option><option value="month">Oy</option><option value="custom">Tanlangan davr</option></Select>
          {period === "custom" && <><Field label="Dan" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="Gacha" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></>}
        </div>} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : q.data && (() => {
        const d = q.data; const os = d.orders;
        const by = (s: string[]) => os.filter((o) => s.includes(o.status)).length;
        const metrics = orderMetrics(os);
        const stats: [string, string | number][] = [
          ["Tasdiqlangan buyurtmalar summasi", formatUZS(metrics.confirmed)], ["Barcha arizalar summasi", formatUZS(metrics.requests)], ["To'langan buyurtmalar summasi", formatUZS(metrics.paid)], ["Jami buyurtmalar", os.length], ["Kutilayotgan", by(["new", "pending"])], ["Tasdiqlangan", by(["confirmed", "processing", "ready"])],
          ["Yakunlangan", by(["delivered"])], ["Bekor qilingan", by(["cancelled"])], ["Mahsulotlar", d.products], ["Kategoriyalar", d.categories],
          ["Mijozlar", d.customers], ["Kam qolgan", d.low.length], ["Tugagan", d.out.length],
        ];
        return (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{stats.map(([l, v]) => <Card key={l}><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-xl font-extrabold">{v}</p></Card>)}</div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card><h2 className="mb-3 font-bold">So'nggi buyurtmalar</h2>
                {os.length ? <ul className="divide-y text-sm">{os.slice(0, 8).map((o) => <li key={o.id} className="flex justify-between gap-2 py-2"><span className="min-w-0 truncate">№{o.number} · {o.customer_name}</span><span className="shrink-0 text-muted-foreground">{statusLabel(o.status)} · {formatUZS(Number(o.total))}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Bu davrda buyurtma yo'q</p>}
                <Link to="/admin/orders" className="mt-2 inline-block text-sm text-primary">Barchasi →</Link>
              </Card>
              <Card><h2 className="mb-3 font-bold">Eng ko'p sotilganlar</h2>
                {d.best.length ? <ul className="divide-y text-sm">{d.best.map(([n, b]) => <li key={n} className="flex justify-between gap-2 py-2"><span className="min-w-0 truncate">{n}</span><span className="shrink-0">{b.qty} dona · {formatUZS(b.sum)}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">Hali sotuv yo'q</p>}
              </Card>
              <Card className="lg:col-span-2"><h2 className="mb-3 font-bold">Ombor ogohlantirishlari</h2>
                {[...d.out, ...d.low].length ? <ul className="grid gap-1 text-sm sm:grid-cols-2">{[...d.out, ...d.low].map((r, i) => <li key={i} className="flex justify-between gap-2 rounded-lg bg-muted px-3 py-1.5"><span className="truncate">{r.products?.name_ru}</span><b className={r.quantity === 0 ? "text-destructive" : "text-accent-foreground"}>{r.quantity === 0 ? "Tugagan" : `${r.quantity} dona`}</b></li>)}</ul> : <p className="text-sm text-muted-foreground">Hammasi joyida</p>}
              </Card>
            </div>
          </>
        );
      })()}
    </div>
  );
}
