import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Btn,
  Card,
  Empty,
  ErrorBox,
  Field,
  Loading,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import { FinanceDashboard } from "@/components/seller/FinanceDashboard";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import {
  PERIODS,
  periodRange,
  summarizeBySeller,
  tashkentToday,
  type FinanceRow,
  type PeriodKey,
} from "@/lib/sellerFinance";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/seller-finance")({
  head: () => meta("Финансы продавцов", "Доходы, расходы и прибыль магазинов"),
  component: Page,
});

type Shop = { id: string; name: string; status: string; is_own: boolean };

/** Every shop's figures for a period, and one shop's full finances on a click. Read only. */
function Page() {
  const today = tashkentToday();
  const locale = useStore((st) => st.locale);
  const [period, setPeriod] = useState<PeriodKey | "custom">("month");
  const [customFrom, setCustomFrom] = useState(periodRange("month", today).from);
  const [customTo, setCustomTo] = useState(today);
  const range =
    period === "custom" ? { from: customFrom, to: customTo } : periodRange(period, today);
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [rows, setRows] = useState<FinanceRow[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [open, setOpen] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void supabase
      .from("sellers")
      .select("id,name,status,is_own")
      .order("name")
      .then((r) => (r.error ? setErr(r.error) : setShops((r.data ?? []) as Shop[])));
  }, []);
  useEffect(() => {
    if (!shops || !range.from || !range.to || range.to < range.from) return;
    setRows(null);
    void supabase
      .rpc("seller_finance_months", {
        _sellers: shops.map((s) => s.id),
        _from: range.from,
        _to: range.to,
      })
      .then((r) => (r.error ? setErr(r.error) : setRows((r.data ?? []) as FinanceRow[])));
  }, [shops, range.from, range.to]);

  const bySeller = useMemo(
    () => (rows ? summarizeBySeller(rows, range.from, range.to) : null),
    [rows, range.from, range.to],
  );
  const list = useMemo(
    () =>
      (shops ?? [])
        .map((s) => ({ shop: s, f: bySeller?.get(s.id) }))
        .sort(
          (a, b) =>
            (b.f?.income ?? 0) - (a.f?.income ?? 0) || a.shop.name.localeCompare(b.shop.name),
        ),
    [shops, bySeller],
  );
  const total = useMemo(() => {
    const t = { sales: 0, commission: 0, otherIncome: 0, entered: 0, profit: 0, orders: 0 };
    for (const { f } of list) {
      if (!f) continue;
      t.sales += f.sales;
      t.commission += f.commission;
      t.otherIncome += f.otherIncome;
      t.entered += f.entered;
      t.profit += f.profit;
      t.orders += f.orders;
    }
    return t;
  }, [list]);
  const openShop = shops?.find((s) => s.id === open);
  const show = (id: string) => {
    setOpen(id);
    setTimeout(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Финансы продавцов" />
      <p className="-mt-3 max-w-3xl text-sm text-muted-foreground">
        Продажи и комиссия взяты из заказов (без отменённых и «Нет в наличии»). Прочий доход и
        расходы магазины вписывают сами в кабинете, здесь их можно только смотреть.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[...PERIODS, ["custom", "Свой период"] as const].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setPeriod(k)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm",
              period === k
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-card hover:bg-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {period === "custom" && (
        <div className="flex flex-wrap gap-3">
          <Field
            label="С даты"
            type="date"
            value={customFrom}
            max={customTo}
            onChange={(e) => setCustomFrom(e.target.value)}
          />
          <Field
            label="По дату"
            type="date"
            value={customTo}
            min={customFrom}
            onChange={(e) => setCustomTo(e.target.value)}
          />
        </div>
      )}
      {err ? (
        <ErrorBox error={err} />
      ) : !shops || !bySeller ? (
        <Loading />
      ) : !shops.length ? (
        <Empty text="Магазинов пока нет" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Продажи магазинов на Nuqta", formatUZS(total.sales)],
              ["Комиссия Nuqta", formatUZS(total.commission)],
              ["Расходы, вписанные магазинами", formatUZS(total.entered)],
              ["Заказов", String(total.orders)],
            ].map(([label, value]) => (
              <Card key={label}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 break-words text-xl font-bold">{value}</p>
              </Card>
            ))}
          </div>
          <Table>
            <thead>
              <tr>
                <Th>Магазин</Th>
                <Th>Продажи</Th>
                <Th>Комиссия</Th>
                <Th>Прочий доход</Th>
                <Th>Расходы</Th>
                <Th>Прибыль</Th>
                <Th>Заказы</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {list.map(({ shop, f }) => (
                <tr key={shop.id} className={cn("border-t", open === shop.id && "bg-muted/60")}>
                  <Td className="font-medium">
                    {shop.name}
                    {shop.is_own && (
                      <span className="ml-1 text-xs text-muted-foreground">· свой</span>
                    )}
                    {shop.status !== "active" && (
                      <span className="ml-1 text-xs text-amber-600 dark:text-amber-400">
                        · {shop.status === "draft" ? "ждёт публикации" : "скрыт"}
                      </span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">{formatUZS(f?.sales ?? 0)}</Td>
                  <Td className="whitespace-nowrap">{formatUZS(f?.commission ?? 0)}</Td>
                  <Td className="whitespace-nowrap">{formatUZS(f?.otherIncome ?? 0)}</Td>
                  <Td className="whitespace-nowrap">{formatUZS(f?.entered ?? 0)}</Td>
                  <Td
                    className={cn(
                      "whitespace-nowrap font-semibold",
                      (f?.profit ?? 0) < 0 && "text-destructive",
                    )}
                  >
                    {formatUZS(f?.profit ?? 0)}
                  </Td>
                  <Td>{f?.orders ?? 0}</Td>
                  <Td>
                    <Btn variant="outline" onClick={() => show(shop.id)}>
                      Подробно
                    </Btn>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </>
      )}
      <div ref={detail}>
        {openShop && (
          <section className="space-y-3 border-t pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold">{openShop.name}</h2>
              <Btn variant="ghost" onClick={() => setOpen(null)}>
                Закрыть
              </Btn>
            </div>
            <FinanceDashboard
              key={openShop.id}
              sellerId={openShop.id}
              editable={false}
              locale={locale}
            />
          </section>
        )}
      </div>
    </div>
  );
}
