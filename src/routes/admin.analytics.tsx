import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Card, Empty, ErrorBox, Field, Loading, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { FINANCE_CATEGORIES, financeMetrics, orderMetrics } from "@/lib/adminAnalytics";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";

export const Route = createFileRoute("/admin/analytics")({ head: () => meta("Аналитика", "Заказы, продажи, доставка и расходы Nova Savdo"), component: Analytics });
function Analytics() {
  const [from, setFrom] = useState(() => new Date().toISOString().slice(0, 7) + "-01");
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const q = useQuery({ queryKey: ["admin-analytics", from, to], queryFn: async () => {
    let orders = supabase.from("orders").select("id, total, status, is_paid, customer_contacted, created_at, order_items(name, quantity, price, delivery_stage)").order("created_at", { ascending: false });
    let finance = supabase.from("finance_entries").select("*");
    if (from) { orders = orders.gte("created_at", `${from}T00:00:00+05:00`); finance = finance.gte("entry_date", from); }
    if (to) { orders = orders.lte("created_at", `${to}T23:59:59.999+05:00`); finance = finance.lte("entry_date", to); }
    const [os, fs] = await Promise.all([orders, finance]);
    if (os.error || fs.error) throw new Error(os.error?.message ?? fs.error?.message);
    return { orders: os.data ?? [], finance: fs.data ?? [] };
  } });
  const os = q.data?.orders ?? []; const fs = q.data?.finance ?? [];
  const m = orderMetrics(os); const money = financeMetrics(fs);
  const daily = new Map<string, { count: number; paid: number }>();
  const best = new Map<string, { quantity: number; total: number }>();
  const stages = { china: 0, cargo: 0, delivered: 0 };
  for (const o of os) {
    const day = new Date(o.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });
    const row = daily.get(day) ?? { count: 0, paid: 0 }; row.count++; if (o.is_paid && o.status !== "cancelled") row.paid += Number(o.total); daily.set(day, row);
    if (o.status === "cancelled") continue;
    for (const i of o.order_items) {
      if (i.delivery_stage === "china" || i.delivery_stage === "cargo" || i.delivery_stage === "delivered") stages[i.delivery_stage] += i.quantity;
      if (!["confirmed", "processing", "ready", "shipped", "delivered"].includes(o.status)) continue;
      const b = best.get(i.name) ?? { quantity: 0, total: 0 }; b.quantity += i.quantity; b.total += Number(i.price) * i.quantity; best.set(i.name, b);
    }
  }
  const stats: [string, string | number][] = [["Всего заказов", os.length], ["Сумма заявок (без отменённых)", formatUZS(m.requests)], ["Подтверждённые заказы", formatUZS(m.confirmed)], ["Оплаченные заказы", formatUZS(m.paid)], ["Доставленные заказы", formatUZS(m.delivered)], ["Средний подтверждённый заказ", formatUZS(m.average)], ["Не обзвонены", os.filter((o) => !o.customer_contacted && o.status !== "cancelled").length], ["Отменено", m.cancelled], ["Доходы по учёту", formatUZS(money.income)], ["Расходы по учёту", formatUZS(money.expenses)], ["Баланс по учёту", formatUZS(money.balance)]];
  return <div className="space-y-5"><PageHeader title="Аналитика" actions={<Link to="/admin/finance" className="text-sm text-primary">Доходы и расходы →</Link>} /><div className="flex flex-wrap gap-3"><Field label="С даты" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Field label="По дату" type="date" min={from} value={to} onChange={(e) => setTo(e.target.value)} /></div>
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} /> : <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stats.map(([label, value]) => <Card key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 break-words text-xl font-extrabold">{value}</p></Card>)}</div>
      <section><h2 className="mb-3 text-lg font-bold">Доставка · товары в заказах</h2><div className="grid gap-3 sm:grid-cols-3">{[["В Китае", stages.china], ["На складе карго", stages.cargo], ["У покупателя", stages.delivered]].map(([label, value]) => <Card key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-bold">{value} шт.</p></Card>)}</div></section>
      <section><h2 className="mb-3 text-lg font-bold">Заказы по дням</h2>{!daily.size ? <Empty text="Заказов в этом периоде нет" /> : <Table><thead><tr><Th>Дата (Узбекистан)</Th><Th>Заказы</Th><Th>Оплачено</Th></tr></thead><tbody>{[...daily.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([day, value]) => <tr key={day}><Td>{day}</Td><Td>{value.count}</Td><Td>{formatUZS(value.paid)}</Td></tr>)}</tbody></Table>}</section>
      <section><h2 className="mb-3 text-lg font-bold">Популярные товары · подтверждённые заказы</h2>{!best.size ? <Empty text="Подтверждённых продаж пока нет" /> : <Table><thead><tr><Th>Товар</Th><Th>Количество</Th><Th>Сумма</Th></tr></thead><tbody>{[...best.entries()].sort((a, b) => b[1].quantity - a[1].quantity).slice(0, 10).map(([name, value]) => <tr key={name}><Td>{name}</Td><Td>{value.quantity}</Td><Td>{formatUZS(value.total)}</Td></tr>)}</tbody></Table>}</section>
      <section><h2 className="mb-3 text-lg font-bold">Расходы по категориям</h2>{!fs.some((e) => e.direction === "expense") ? <Empty text="Расходы пока не внесены" /> : <Table><thead><tr><Th>Категория</Th><Th>Расходы</Th></tr></thead><tbody>{FINANCE_CATEGORIES.map(([key, label]) => <tr key={key}><Td>{label}</Td><Td>{formatUZS(fs.filter((e) => e.direction === "expense" && e.category === key).reduce((a, e) => a + Number(e.amount), 0))}</Td></tr>)}</tbody></Table>}</section>
    </>}
  </div>;
}