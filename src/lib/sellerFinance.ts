/**
 * A shop's income and expenses (db/seller-finance-support.sql). Sales and Nuqta's commission come from
 * the shop's real orders; everything else is what the seller types in. Nuqta sets no rates here:
 * tax, logistics and every other cost is the amount the seller enters.
 */

/** Costs the seller enters, in the order the form lists them. */
export const EXPENSE_CATEGORIES = [
  ["goods", "Закупка товаров"],
  ["logistics", "Логистика и доставка"],
  ["tax", "Налоги"],
  ["marketing", "Маркетинг и реклама"],
  ["rent", "Аренда"],
  ["salary", "Зарплаты"],
  ["packaging", "Упаковка"],
  ["fees", "Банк и платёжные сборы"],
  ["other", "Прочие расходы"],
] as const;

/** Income outside Nuqta orders that the seller enters. */
export const INCOME_CATEGORIES = [
  ["offline_sales", "Продажи вне Nuqta"],
  ["other_income", "Прочий доход"],
] as const;

/** Lines that come from orders, not from the seller's entries. */
export const AUTO_LABELS = {
  sales: "Продажи на Nuqta",
  commission: "Комиссия Nuqta",
} as const;

export type Direction = "income" | "expense";

/** Russian label (translate it with tr()) for any category, entered or automatic. */
export function categoryLabel(category: string): string {
  for (const [k, l] of [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]) if (k === category) return l;
  return AUTO_LABELS[category as keyof typeof AUTO_LABELS] ?? category;
}

export function categoriesFor(direction: Direction) {
  return direction === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

/** One row of seller_finance_months(). */
export type FinanceRow = {
  seller_id: string;
  month: string; // first day of the month, YYYY-MM-DD
  kind: string; // 'sales' | 'income' | 'expense'
  category: string; // for sales: 'received' | 'open'
  amount: number | string;
  commission: number | string;
  items: number;
  cnt: number;
};

export type MonthFigures = { month: string; income: number; expenses: number; profit: number };
export type CategoryFigure = { category: string; amount: number; share: number };

export type FinanceSummary = {
  sales: number;
  salesReceived: number;
  salesOpen: number;
  orders: number;
  items: number;
  avgOrder: number;
  commission: number;
  otherIncome: number;
  income: number;
  entered: number;
  expenses: number;
  profit: number;
  /** Profit as a share of income, in percent; null when there is no income. */
  margin: number | null;
  byExpense: CategoryFigure[];
  byIncome: CategoryFigure[];
  months: MonthFigures[];
};

const num = (v: number | string | null | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** Every month from the one holding `from` to the one holding `to`, as YYYY-MM-01. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const endY = Number(to.slice(0, 4));
  const endM = Number(to.slice(5, 7));
  if (!y || !m || !endY || !endM) return out;
  while ((y < endY || (y === endY && m <= endM)) && out.length < 240) {
    out.push(`${y}-${String(m).padStart(2, "0")}-01`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

function shares(map: Map<string, number>): CategoryFigure[] {
  const total = [...map.values()].reduce((a, b) => a + b, 0);
  return [...map.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([category, amount]) => ({ category, amount, share: total ? (amount / total) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

/** Sums the rows of one or many shops for the period from..to (dates as YYYY-MM-DD). */
export function summarizeFinance(rows: FinanceRow[], from: string, to: string): FinanceSummary {
  let salesReceived = 0;
  let salesOpen = 0;
  let orders = 0;
  let items = 0;
  let commission = 0;
  const income = new Map<string, number>();
  const expense = new Map<string, number>();
  const months = new Map(monthsBetween(from, to).map((m) => [m, { income: 0, expenses: 0 }]));
  const month = (m: string) => {
    const key = `${m.slice(0, 7)}-01`;
    let v = months.get(key);
    if (!v) {
      v = { income: 0, expenses: 0 };
      months.set(key, v);
    }
    return v;
  };
  for (const r of rows) {
    const amount = num(r.amount);
    const m = month(r.month);
    if (r.kind === "sales") {
      const c = num(r.commission);
      if (r.category === "received") salesReceived += amount;
      else salesOpen += amount;
      orders += num(r.cnt);
      items += num(r.items);
      commission += c;
      m.income += amount;
      m.expenses += c;
    } else if (r.kind === "income") {
      income.set(r.category, (income.get(r.category) ?? 0) + amount);
      m.income += amount;
    } else if (r.kind === "expense") {
      expense.set(r.category, (expense.get(r.category) ?? 0) + amount);
      m.expenses += amount;
    }
  }
  const sales = salesReceived + salesOpen;
  const otherIncome = [...income.values()].reduce((a, b) => a + b, 0);
  const entered = [...expense.values()].reduce((a, b) => a + b, 0);
  const totalIncome = sales + otherIncome;
  const expenses = entered + commission;
  const profit = totalIncome - expenses;
  const incomeMap = new Map<string, number>([["sales", sales], ...income]);
  const expenseMap = new Map<string, number>([["commission", commission], ...expense]);
  return {
    sales,
    salesReceived,
    salesOpen,
    orders,
    items,
    avgOrder: orders ? Math.round(sales / orders) : 0,
    commission,
    otherIncome,
    income: totalIncome,
    entered,
    expenses,
    profit,
    margin: totalIncome > 0 ? Math.round((profit / totalIncome) * 1000) / 10 : null,
    byExpense: shares(expenseMap),
    byIncome: shares(incomeMap),
    months: [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, v]) => ({
        month: m,
        income: v.income,
        expenses: v.expenses,
        profit: v.income - v.expenses,
      })),
  };
}

/** The same summary for each shop in the rows, for the admin's overview. */
export function summarizeBySeller(
  rows: FinanceRow[],
  from: string,
  to: string,
): Map<string, FinanceSummary> {
  const groups = new Map<string, FinanceRow[]>();
  for (const r of rows) {
    const list = groups.get(r.seller_id) ?? [];
    list.push(r);
    groups.set(r.seller_id, list);
  }
  return new Map([...groups.entries()].map(([id, list]) => [id, summarizeFinance(list, from, to)]));
}

/** Today in Tashkent as YYYY-MM-DD (the shop works on Tashkent time). */
export function tashkentToday(now: Date = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });
}

export const PERIODS = [
  ["month", "Этот месяц"],
  ["last_month", "Прошлый месяц"],
  ["3m", "3 месяца"],
  ["6m", "6 месяцев"],
  ["year", "Этот год"],
  ["12m", "12 месяцев"],
] as const;
export type PeriodKey = (typeof PERIODS)[number][0];

const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** First and last day of a preset period that ends today (or of last month). */
export function periodRange(key: PeriodKey, today: string): { from: string; to: string } {
  const y = Number(today.slice(0, 4));
  const m = Number(today.slice(5, 7));
  const back = (n: number) => {
    let yy = y;
    let mm = m - n;
    while (mm < 1) {
      mm += 12;
      yy -= 1;
    }
    return iso(yy, mm, 1);
  };
  switch (key) {
    case "month":
      return { from: back(0), to: today };
    case "last_month": {
      const from = back(1);
      const fy = Number(from.slice(0, 4));
      const fm = Number(from.slice(5, 7));
      return { from, to: iso(fy, fm, lastDay(fy, fm)) };
    }
    case "3m":
      return { from: back(2), to: today };
    case "6m":
      return { from: back(5), to: today };
    case "year":
      return { from: iso(y, 1, 1), to: today };
    case "12m":
      return { from: back(11), to: today };
  }
}

/** Readable text for the errors raised by the finance and support functions. */
export function financeError(message: string): string {
  if (message.includes("seller_finance_entries_kind"))
    return "Эта статья не подходит к типу записи.";
  if (message.includes("invalid_date")) return "Проверьте дату.";
  if (message.includes("invalid_period")) return "Проверьте период.";
  if (message.includes("empty_message")) return "Напишите сообщение.";
  if (message.includes("message_too_long")) return "Сообщение длиннее 2000 знаков.";
  if (message.includes("too_many_messages"))
    return "Слишком много сообщений подряд. Подождите несколько минут.";
  if (message.includes("forbidden") || message.includes("row-level security"))
    return "Нет доступа.";
  return message;
}
