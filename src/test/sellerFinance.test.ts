import { describe, expect, it } from "vitest";
import {
  categoriesFor,
  categoryLabel,
  financeError,
  monthsBetween,
  periodRange,
  summarizeBySeller,
  summarizeFinance,
  tashkentToday,
  type FinanceRow,
} from "@/lib/sellerFinance";

const row = (p: Partial<FinanceRow>): FinanceRow => ({
  seller_id: "s1",
  month: "2026-12-01",
  kind: "expense",
  category: "goods",
  amount: 0,
  commission: 0,
  items: 0,
  cnt: 1,
  ...p,
});

describe("seller finance summary", () => {
  const rows: FinanceRow[] = [
    row({
      kind: "sales",
      category: "received",
      amount: "200000",
      commission: "20000",
      items: 2,
      cnt: 1,
    }),
    row({
      kind: "sales",
      category: "open",
      amount: 100000,
      commission: 0,
      items: 1,
      cnt: 1,
      month: "2026-11-01",
    }),
    row({ kind: "expense", category: "goods", amount: 50000 }),
    row({ kind: "expense", category: "tax", amount: 9000 }),
    row({ kind: "income", category: "offline_sales", amount: 30000 }),
  ];
  const s = summarizeFinance(rows, "2026-11-01", "2026-12-31");

  it("takes sales and commission from orders and adds entered figures", () => {
    expect(s.sales).toBe(300000);
    expect(s.salesReceived).toBe(200000);
    expect(s.salesOpen).toBe(100000);
    expect(s.commission).toBe(20000);
    expect(s.otherIncome).toBe(30000);
    expect(s.income).toBe(330000);
    expect(s.entered).toBe(59000);
    expect(s.expenses).toBe(79000);
    expect(s.profit).toBe(251000);
    expect(s.margin).toBe(76.1);
    expect(s.orders).toBe(2);
    expect(s.items).toBe(3);
    expect(s.avgOrder).toBe(150000);
  });

  it("lists expenses by size with the commission among them", () => {
    expect(s.byExpense.map((c) => c.category)).toEqual(["goods", "commission", "tax"]);
    expect(Math.round(s.byExpense.reduce((a, c) => a + c.share, 0))).toBe(100);
    expect(s.byIncome[0]).toMatchObject({ category: "sales", amount: 300000 });
  });

  it("fills every month of the period, empty ones too", () => {
    const e = summarizeFinance(
      [row({ month: "2026-12-01", amount: 5 })],
      "2026-10-15",
      "2026-12-31",
    );
    expect(e.months.map((m) => m.month)).toEqual(["2026-10-01", "2026-11-01", "2026-12-01"]);
    expect(e.months[2]).toEqual({ month: "2026-12-01", income: 0, expenses: 5, profit: -5 });
    expect(s.months).toEqual([
      { month: "2026-11-01", income: 100000, expenses: 0, profit: 100000 },
      { month: "2026-12-01", income: 230000, expenses: 79000, profit: 151000 },
    ]);
  });

  it("has no margin without income and ignores unknown kinds", () => {
    const e = summarizeFinance(
      [row({ amount: 10 }), row({ kind: "odd", amount: 99 })],
      "2026-12-01",
      "2026-12-31",
    );
    expect(e.margin).toBeNull();
    expect(e.profit).toBe(-10);
    expect(e.byExpense).toEqual([{ category: "goods", amount: 10, share: 100 }]);
  });

  it("splits rows by shop for the admin", () => {
    const m = summarizeBySeller(
      [...rows, row({ seller_id: "s2", amount: 7 })],
      "2026-11-01",
      "2026-12-31",
    );
    expect(m.get("s1")?.profit).toBe(251000);
    expect(m.get("s2")?.expenses).toBe(7);
  });
});

describe("periods and months", () => {
  it("counts months across a year end", () => {
    expect(monthsBetween("2026-11-20", "2027-02-01")).toEqual([
      "2026-11-01",
      "2026-12-01",
      "2027-01-01",
      "2027-02-01",
    ]);
    expect(monthsBetween("2027-02-01", "2026-11-01")).toEqual([]);
  });
  it("builds preset periods from today", () => {
    expect(periodRange("month", "2027-01-15")).toEqual({ from: "2027-01-01", to: "2027-01-15" });
    expect(periodRange("last_month", "2027-01-15")).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(periodRange("last_month", "2028-03-02")).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
    expect(periodRange("6m", "2027-01-15")).toEqual({ from: "2026-08-01", to: "2027-01-15" });
    expect(periodRange("12m", "2027-01-15")).toEqual({ from: "2026-02-01", to: "2027-01-15" });
    expect(periodRange("year", "2027-01-15")).toEqual({ from: "2027-01-01", to: "2027-01-15" });
  });
  it("uses Tashkent time for today", () => {
    expect(tashkentToday(new Date("2026-12-31T20:30:00Z"))).toBe("2027-01-01");
  });
});

describe("labels and errors", () => {
  it("names every category", () => {
    expect(categoryLabel("commission")).toBe("Комиссия Nuqta");
    expect(categoryLabel("offline_sales")).toBe("Продажи вне Nuqta");
    expect(categoriesFor("income").map(([k]) => k)).toEqual(["offline_sales", "other_income"]);
    expect(categoriesFor("expense")).toHaveLength(9);
  });
  it("explains database errors", () => {
    expect(financeError('new row violates check constraint "seller_finance_entries_kind"')).toMatch(
      /не подходит/,
    );
    expect(financeError("too_many_messages")).toMatch(/Подождите/);
  });
});
