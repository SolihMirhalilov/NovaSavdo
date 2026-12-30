import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, Empty, ErrorBox, Loading, PageHeader } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { useCurrentSeller } from "@/lib/sellers";

export const Route = createFileRoute("/seller/report")({ component: Page });

type Report = {
  since: string;
  free_until: string | null;
  days_left: number | null;
  commission_percent: number;
  is_own: boolean;
  products: number;
  products_active: number;
  views: number;
  look_shows: number;
  saved_looks: number;
  orders: number;
  orders_cancelled: number;
  items_sold: number;
  revenue: number;
  top: { id: string; name: string; views: number; look_shows: number; sold: number }[];
};

function Page() {
  const { seller } = useCurrentSeller();
  const [r, setR] = useState<Report | null>(null);
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => {
    void supabase.rpc("seller_trial_report", { _seller: seller.id }).then((res) => {
      if (res.error) setErr(res.error);
      else setR(res.data as unknown as Report);
    });
  }, [seller.id]);
  if (err) return <ErrorBox error={err} />;
  if (!r) return <Loading />;
  const n = (v: number) => Number(v ?? 0).toLocaleString("ru-RU");
  const conv = r.views ? ((r.items_sold / r.views) * 100).toFixed(1) : null;
  return (
    <div className="max-w-4xl">
      <PageHeader title="Отчёт" />
      {!r.is_own && r.free_until && (
        <Card className="mb-4 text-sm">
          {r.days_left && r.days_left > 0 ? (
            <>
              <div className="text-2xl font-bold">{r.days_left} дн.</div>
              <div className="text-muted-foreground">
                осталось бесплатного периода, до {r.free_until}. Потом комиссия Nuqta{" "}
                {Number(r.commission_percent)}% с продаж.
              </div>
            </>
          ) : (
            <div>
              Бесплатный период закончился {r.free_until}. Комиссия {Number(r.commission_percent)}%.
            </div>
          )}
        </Card>
      )}
      <p className="mb-3 text-sm text-muted-foreground">С {r.since} по сегодня.</p>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Просмотры товаров" value={n(r.views)} />
        <Stat
          label="Показы в образах"
          value={n(r.look_shows)}
          hint="Сколько раз ваши вещи были в подобранных образах"
        />
        <Stat
          label="Сохранили образ"
          value={n(r.saved_looks)}
          hint="Покупатели сохранили образ с вашей вещью"
        />
        <Stat
          label="Заказы"
          value={n(r.orders)}
          hint={r.orders_cancelled ? `ещё отменено: ${r.orders_cancelled}` : undefined}
        />
        <Stat
          label="Продано вещей"
          value={n(r.items_sold)}
          hint={conv ? `${conv}% от просмотров` : undefined}
        />
        <Stat label="Выручка" value={formatUZS(Number(r.revenue))} />
        <Stat label="Товаров на сайте" value={`${n(r.products_active)} из ${n(r.products)}`} />
      </div>
      <h2 className="mb-2 font-semibold">Лучшие товары</h2>
      {!r.top.length ? (
        <Empty text="Пока нет просмотров и заказов" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Товар</th>
                <th className="px-3 py-2">Просмотры</th>
                <th className="px-3 py-2">В образах</th>
                <th className="px-3 py-2">Продано</th>
              </tr>
            </thead>
            <tbody>
              {r.top.map((t) => (
                <tr key={t.id} className="border-b last:border-0">
                  <td className="px-3 py-2">{t.name}</td>
                  <td className="px-3 py-2">{n(t.views)}</td>
                  <td className="px-3 py-2">{n(t.look_shows)}</td>
                  <td className="px-3 py-2">{n(t.sold)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Просмотры и показы в образах считаются с момента запуска этого отчёта.
      </p>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-bold">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}
