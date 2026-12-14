export const DELIVERY_STAGES = [
  ["china", "В Китае"], ["cargo", "На складе карго"], ["delivered", "Доставлен покупателю"],
] as const;
export const FINANCE_CATEGORIES = [
  ["income", "Income · Доход"], ["opex", "Opex · Операционные расходы"],
  ["marketing", "Marketing · Реклама"], ["logistic", "Logistic · Доставка"],
  ["purchase", "Закупка товаров"], ["other", "Другое"],
] as const;
export function estimatedArrival(departure: string | null): string | null {
  if (!departure) return null;
  const date = new Date(`${departure}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + 7);
  return date.toISOString().slice(0, 10);
}
export interface AnalyticsOrder { total: number; status: string; is_paid: boolean }
export interface FinanceEntry { amount: number; direction: string }
/** Statuses that mean the shop accepted the order (a sale, not just a request). */
export const CONFIRMED_STATUSES = ["confirmed", "processing", "ready", "shipped", "delivered"] as const;
export function isConfirmedStatus(status: string): boolean {
  return (CONFIRMED_STATUSES as readonly string[]).includes(status);
}
export function orderMetrics(orders: AnalyticsOrder[]) {
  const active = orders.filter((o) => o.status !== "cancelled");
  const confirmed = active.filter((o) => isConfirmedStatus(o.status));
  const sum = (list: AnalyticsOrder[]) => list.reduce((a, o) => a + Number(o.total), 0);
  const paid = active.filter((o) => o.is_paid);
  return { requests: sum(active), confirmed: sum(confirmed), paid: sum(paid), delivered: sum(active.filter((o) => o.status === "delivered")), average: confirmed.length ? sum(confirmed) / confirmed.length : 0, cancelled: orders.filter((o) => o.status === "cancelled").length };
}
export function financeMetrics(entries: FinanceEntry[]) {
  const income = entries.filter((e) => e.direction === "income").reduce((a, e) => a + Number(e.amount), 0);
  const expenses = entries.filter((e) => e.direction === "expense").reduce((a, e) => a + Number(e.amount), 0);
  return { income, expenses, balance: income - expenses };
}