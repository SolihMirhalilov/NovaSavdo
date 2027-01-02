import type React from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Area,
  Btn,
  Card,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  Select,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatUZS } from "@/lib/format";
import {
  PERIODS,
  categoriesFor,
  categoryLabel,
  financeError,
  periodRange,
  summarizeFinance,
  tashkentToday,
  type Direction,
  type FinanceRow,
  type FinanceSummary,
  type PeriodKey,
} from "@/lib/sellerFinance";
import { tr, trf } from "@/lib/tr";
import { cn } from "@/lib/utils";

type Entry = Database["public"]["Tables"]["seller_finance_entries"]["Row"];

const MONTHS: Record<string, [string, string, string]> = {
  "01": ["янв", "yan", "Jan"],
  "02": ["фев", "fev", "Feb"],
  "03": ["мар", "mar", "Mar"],
  "04": ["апр", "apr", "Apr"],
  "05": ["май", "may", "May"],
  "06": ["июн", "iyn", "Jun"],
  "07": ["июл", "iyl", "Jul"],
  "08": ["авг", "avg", "Aug"],
  "09": ["сен", "sen", "Sep"],
  "10": ["окт", "okt", "Oct"],
  "11": ["ноя", "noy", "Nov"],
  "12": ["дек", "dek", "Dec"],
};
/** "дек 2026" in the current language (tr() of the Russian word picks uz/en). */
function monthName(month: string, locale: string) {
  const m = MONTHS[month.slice(5, 7)] ?? ["", "", ""];
  const i = locale === "uz" ? 1 : locale === "en" ? 2 : 0;
  return `${m[i]} ${month.slice(0, 4)}`;
}

const money = (n: number) => formatUZS(n);
/** The same figure without the currency, for the narrow month table on a phone. */
const plain = (n: number) =>
  new Intl.NumberFormat("ru-RU").format(Math.round(n)).replace(/\u00a0/g, " ");
/** Full amount on wider screens, the bare number on a phone (the table says the currency once). */
function Amount({ n }: { n: number }) {
  return (
    <>
      <span className="sm:hidden">{plain(n)}</span>
      <span className="hidden sm:inline">{money(n)}</span>
    </>
  );
}

/**
 * A shop's finances for a period: income from its orders and its own entries, expenses by category,
 * profit, a chart by month and the list of entries. `editable` lets the shop's members add and change
 * entries; the admin reads it without changing anything.
 */
export function FinanceDashboard({
  sellerId,
  editable,
  locale,
}: {
  sellerId: string;
  editable: boolean;
  locale: string;
}) {
  const [period, setPeriod] = useState<PeriodKey | "custom">("6m");
  const today = tashkentToday();
  const preset = period === "custom" ? null : periodRange(period, today);
  const [customFrom, setCustomFrom] = useState(periodRange("6m", today).from);
  const [customTo, setCustomTo] = useState(today);
  const from = preset?.from ?? customFrom;
  const to = preset?.to ?? customTo;
  const [rows, setRows] = useState<FinanceRow[] | null>(null);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<Entry | "new" | null>(null);
  const [kind, setKind] = useState<"" | Direction>("");

  const load = useCallback(async () => {
    if (!from || !to || to < from) return;
    setErr(null);
    const [m, e] = await Promise.all([
      supabase.rpc("seller_finance_months", { _sellers: [sellerId], _from: from, _to: to }),
      supabase
        .from("seller_finance_entries")
        .select("*")
        .eq("seller_id", sellerId)
        .gte("entry_date", from)
        .lte("entry_date", to)
        .order("entry_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(300),
    ]);
    if (m.error || e.error) {
      setErr(m.error ?? e.error);
      return;
    }
    setRows((m.data ?? []) as FinanceRow[]);
    setEntries(e.data ?? []);
  }, [sellerId, from, to]);
  useEffect(() => {
    void load();
  }, [load]);

  const summary = useMemo(() => (rows ? summarizeFinance(rows, from, to) : null), [rows, from, to]);

  const remove = async (entry: Entry) => {
    if (!confirm(tr("Удалить запись?"))) return;
    const { error } = await supabase.from("seller_finance_entries").delete().eq("id", entry.id);
    if (error) toast.error(tr(financeError(error.message)));
    else {
      toast.success(tr("Запись удалена"));
      void load();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-2">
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
              {tr(label)}
            </button>
          ))}
        </div>
        {editable && (
          <Btn className="ml-auto" onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" />
            {tr("Добавить запись")}
          </Btn>
        )}
      </div>
      {period === "custom" && (
        <div className="flex flex-wrap gap-3">
          <Field
            label={tr("С даты")}
            type="date"
            value={customFrom}
            max={customTo}
            onChange={(e) => setCustomFrom(e.target.value)}
          />
          <Field
            label={tr("По дату")}
            type="date"
            value={customTo}
            min={customFrom}
            onChange={(e) => setCustomTo(e.target.value)}
          />
        </div>
      )}
      {err ? (
        <ErrorBox error={err} />
      ) : !summary || !entries ? (
        <Loading />
      ) : (
        <>
          <Totals s={summary} />
          <MonthChart s={summary} locale={locale} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Breakdown
              title={tr("Расходы по статьям")}
              items={summary.byExpense}
              total={summary.expenses}
              empty={tr("Расходов за этот период нет")}
              barClass="bg-amber-500"
            />
            <Breakdown
              title={tr("Доход по источникам")}
              items={summary.byIncome}
              total={summary.income}
              empty={tr("Дохода за этот период нет")}
              barClass="bg-primary"
              extra={
                summary.sales > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {trf("Из продаж на Nuqta покупатель уже получил {received}, в пути {open}.", {
                      received: money(summary.salesReceived),
                      open: money(summary.salesOpen),
                    })}
                  </p>
                ) : null
              }
            />
          </div>
          <section>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">{tr("Записи")}</h2>
              <Select
                value={kind}
                onChange={(e) => setKind(e.target.value as "" | Direction)}
                aria-label={tr("Тип записи")}
              >
                <option value="">{tr("Все записи")}</option>
                <option value="expense">{tr("Расходы")}</option>
                <option value="income">{tr("Доходы")}</option>
              </Select>
            </div>
            <EntryList
              entries={entries.filter((e) => !kind || e.direction === kind)}
              editable={editable}
              onEdit={setEdit}
              onRemove={(e) => void remove(e)}
            />
          </section>
          <p className="text-xs text-muted-foreground">
            {tr(
              "Продажи и комиссия Nuqta берутся из ваших заказов сами, без отменённых и тех, что были «Нет в наличии». Остальное впишите сами: закупку, доставку, налоги, рекламу. Nuqta не считает налог за вас: впишите сумму, которую платите.",
            )}
          </p>
        </>
      )}
      {editable && (
        <EntryForm
          sellerId={sellerId}
          entry={edit}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function Totals({ s }: { s: FinanceSummary }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Stat
        label={tr("Доход")}
        value={money(s.income)}
        hint={
          s.otherIncome
            ? trf("в том числе вне Nuqta {sum}", { sum: money(s.otherIncome) })
            : undefined
        }
      />
      <Stat
        label={tr("Расходы")}
        value={money(s.expenses)}
        hint={
          s.commission
            ? trf("в том числе комиссия Nuqta {sum}", { sum: money(s.commission) })
            : undefined
        }
      />
      <Stat
        label={tr("Прибыль")}
        value={money(s.profit)}
        tone={s.profit < 0 ? "bad" : s.profit > 0 ? "good" : undefined}
        hint={s.margin !== null ? trf("{percent}% от дохода", { percent: s.margin }) : undefined}
      />
      <Stat
        label={tr("Заказы на Nuqta")}
        value={String(s.orders)}
        hint={
          s.orders
            ? trf("средний чек {sum}, вещей {count}", { sum: money(s.avgOrder), count: s.items })
            : undefined
        }
      />
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "good" | "bad";
}) {
  return (
    <Card>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={cn(
          "mt-1 break-words text-lg font-bold sm:text-xl",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
          tone === "bad" && "text-destructive",
        )}
      >
        {value}
      </div>
      {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
}

/** Income and expenses side by side for each month; the table under it gives the exact figures. */
function MonthChart({ s, locale }: { s: FinanceSummary; locale: string }) {
  const max = Math.max(1, ...s.months.flatMap((m) => [m.income, m.expenses]));
  const [hover, setHover] = useState<string | null>(null);
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{tr("По месяцам")}</h2>
        <div className="flex gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-primary" />
            {tr("Доход")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
            {tr("Расходы")}
          </span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div
          className="flex h-44 min-w-fit items-end gap-3 border-b px-1"
          role="img"
          aria-label={tr("Доход и расходы по месяцам")}
        >
          {s.months.map((m) => (
            <div
              key={m.month}
              className="relative flex h-full min-w-10 flex-1 flex-col justify-end"
              onMouseEnter={() => setHover(m.month)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setHover(hover === m.month ? null : m.month)}
            >
              {hover === m.month && (
                <div className="absolute bottom-full left-1/2 z-10 mb-1 w-max -translate-x-1/2 rounded-lg border bg-popover px-2 py-1 text-xs shadow">
                  <div className="font-semibold">{monthName(m.month, locale)}</div>
                  <div>
                    {tr("Доход")}: {money(m.income)}
                  </div>
                  <div>
                    {tr("Расходы")}: {money(m.expenses)}
                  </div>
                  <div>
                    {tr("Прибыль")}: {money(m.profit)}
                  </div>
                </div>
              )}
              <div className="flex h-full items-end justify-center gap-0.5">
                <div
                  className="w-3 rounded-t bg-primary sm:w-4"
                  style={{ height: `${(m.income / max) * 100}%` }}
                />
                <div
                  className="w-3 rounded-t bg-amber-500 sm:w-4"
                  style={{ height: `${(m.expenses / max) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="flex min-w-fit gap-3 px-1 pt-1">
          {s.months.map((m) => (
            <div
              key={m.month}
              className="min-w-10 flex-1 text-center text-[11px] text-muted-foreground"
            >
              {monthName(m.month, locale)}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-xs sm:text-sm">
          <thead className="text-left text-xs text-muted-foreground">
            <tr>
              <th className="py-1 pr-2 sm:pr-3 font-medium">{tr("Месяц")}</th>
              <th className="py-1 pr-2 sm:pr-3 text-right font-medium">{tr("Доход")}</th>
              <th className="py-1 pr-2 sm:pr-3 text-right font-medium">{tr("Расходы")}</th>
              <th className="py-1 text-right font-medium">{tr("Прибыль")}</th>
            </tr>
          </thead>
          <tbody>
            {[...s.months].reverse().map((m) => (
              <tr key={m.month} className="border-t">
                <td className="py-1.5 pr-2 sm:pr-3 whitespace-nowrap">
                  {monthName(m.month, locale)}
                </td>
                <td className="py-1.5 pr-2 sm:pr-3 text-right whitespace-nowrap">
                  <Amount n={m.income} />
                </td>
                <td className="py-1.5 pr-2 sm:pr-3 text-right whitespace-nowrap">
                  <Amount n={m.expenses} />
                </td>
                <td
                  className={cn(
                    "py-1.5 text-right font-semibold whitespace-nowrap",
                    m.profit < 0 && "text-destructive",
                  )}
                >
                  <Amount n={m.profit} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground sm:hidden">
          {tr("Суммы в таблице указаны в сумах.")}
        </p>
      </div>
    </Card>
  );
}

function Breakdown({
  title,
  items,
  total,
  empty,
  barClass,
  extra,
}: {
  title: string;
  items: FinanceSummary["byExpense"];
  total: number;
  empty: string;
  barClass: string;
  extra?: React.ReactNode;
}) {
  return (
    <Card className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-sm font-semibold">{money(total)}</span>
      </div>
      {!items.length ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((c) => (
            <li key={c.category} className="text-sm">
              <div className="flex justify-between gap-2">
                <span>{tr(categoryLabel(c.category))}</span>
                <span className="whitespace-nowrap font-medium">
                  {money(c.amount)}{" "}
                  <span className="text-xs text-muted-foreground">· {Math.round(c.share)}%</span>
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                <div
                  className={cn("h-full rounded-full", barClass)}
                  style={{ width: `${Math.max(2, c.share)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {extra}
    </Card>
  );
}

function EntryList({
  entries,
  editable,
  onEdit,
  onRemove,
}: {
  entries: Entry[];
  editable: boolean;
  onEdit: (e: Entry) => void;
  onRemove: (e: Entry) => void;
}) {
  if (!entries.length)
    return (
      <Empty
        text={
          editable
            ? tr("Записей за этот период нет. Добавьте первую: например, закупку товара.")
            : tr("Записей за этот период нет")
        }
      />
    );
  return (
    <ul className="divide-y rounded-2xl border bg-card">
      {entries.map((e) => (
        <li key={e.id} className="flex items-center gap-2 px-3 py-2.5 text-sm sm:gap-3 sm:px-4">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{tr(categoryLabel(e.category))}</div>
            <div className="line-clamp-2 break-words text-xs text-muted-foreground">
              {e.entry_date}
              {e.note ? ` · ${e.note}` : ""}
            </div>
          </div>
          <div
            className={cn(
              "whitespace-nowrap font-semibold",
              e.direction === "income" ? "text-emerald-600 dark:text-emerald-400" : "",
            )}
          >
            {e.direction === "income" ? "+" : "−"}
            {money(Number(e.amount))}
          </div>
          {editable && (
            <div className="flex shrink-0">
              <Btn variant="ghost" aria-label={tr("Изменить")} onClick={() => onEdit(e)}>
                <Pencil className="h-4 w-4" />
              </Btn>
              <Btn variant="ghost" aria-label={tr("Удалить")} onClick={() => onRemove(e)}>
                <Trash2 className="h-4 w-4" />
              </Btn>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

function EntryForm({
  sellerId,
  entry,
  onClose,
  onSaved,
}: {
  sellerId: string;
  entry: Entry | "new" | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const current = entry && entry !== "new" ? entry : null;
  const [direction, setDirection] = useState<Direction>(
    (current?.direction as Direction) ?? "expense",
  );
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDirection((current?.direction as Direction) ?? "expense");
  }, [current]);
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const f = new FormData(event.currentTarget);
    const amount = Math.round(Number(String(f.get("amount")).replace(/\s/g, "")));
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error(tr("Введите сумму больше нуля"));
      return;
    }
    const value = {
      entry_date: String(f.get("date")),
      direction,
      category: String(f.get("category")),
      amount,
      note: String(f.get("note") ?? "").trim() || null,
    };
    setBusy(true);
    const r = current
      ? await supabase
          .from("seller_finance_entries")
          .update(value)
          .eq("id", current.id)
          .select("id")
          .single()
      : await supabase
          .from("seller_finance_entries")
          .insert({ ...value, seller_id: sellerId })
          .select("id")
          .single();
    setBusy(false);
    if (r.error) {
      toast.error(tr(financeError(r.error.message)));
      return;
    }
    toast.success(tr("Запись сохранена"));
    onSaved();
  };
  const cats = categoriesFor(direction);
  return (
    <Modal
      open={entry !== null}
      title={current ? tr("Изменить запись") : tr("Новая запись")}
      onClose={() => !busy && onClose()}
    >
      <form
        key={`${current?.id ?? "new"}-${direction}`}
        onSubmit={(e) => void save(e)}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-2">
          {(["expense", "income"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDirection(d)}
              className={cn(
                "rounded-xl border px-3 py-2.5 text-sm font-medium",
                direction === d ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted",
              )}
            >
              {d === "expense" ? tr("Расход") : tr("Доход")}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label={tr("Статья")}
            name="category"
            defaultValue={
              current && current.direction === direction ? current.category : cats[0][0]
            }
          >
            {cats.map(([k, label]) => (
              <option key={k} value={k}>
                {tr(label)}
              </option>
            ))}
          </Select>
          <Field
            label={tr("Сумма, сум")}
            name="amount"
            type="number"
            inputMode="numeric"
            min="1"
            max="100000000000"
            step="1"
            required
            defaultValue={current?.amount}
          />
          <Field
            label={tr("Дата")}
            name="date"
            type="date"
            required
            defaultValue={current?.entry_date ?? tashkentToday()}
          />
        </div>
        <Area
          label={tr("Комментарий")}
          name="note"
          maxLength={300}
          rows={2}
          defaultValue={current?.note ?? ""}
        />
        <div className="flex justify-end gap-2">
          <Btn type="button" variant="outline" onClick={onClose} disabled={busy}>
            {tr("Отмена")}
          </Btn>
          <Btn type="submit" disabled={busy}>
            {busy ? tr("Сохранение…") : tr("Сохранить")}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
