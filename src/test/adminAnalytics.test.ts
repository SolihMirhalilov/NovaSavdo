import { describe, expect, it } from "vitest";
import { estimatedArrival, financeMetrics, isConfirmedStatus, orderMetrics } from "@/lib/adminAnalytics";

describe("Admin tracking and accounting", () => {
  it("estimates arrival seven days after departure from China", () => {
    expect(estimatedArrival("2026-12-28")).toBe("2027-01-04");
    expect(estimatedArrival(null)).toBeNull();
  });
  it("keeps unconfirmed order requests out of confirmed revenue", () => {
    const result = orderMetrics([{ total: 100, status: "new", is_paid: false }, { total: 200, status: "confirmed", is_paid: true }, { total: 300, status: "delivered", is_paid: false }, { total: 400, status: "cancelled", is_paid: true }]);
    expect(result.requests).toBe(600);
    expect(result.confirmed).toBe(500);
    expect(result.paid).toBe(200);
    expect(result.delivered).toBe(300);
    expect(result.average).toBe(250);
  });
  it("treats only accepted orders as sales for best sellers", () => {
    expect(isConfirmedStatus("new")).toBe(false);
    expect(isConfirmedStatus("pending")).toBe(false);
    expect(isConfirmedStatus("cancelled")).toBe(false);
    expect(isConfirmedStatus("confirmed")).toBe(true);
    expect(isConfirmedStatus("delivered")).toBe(true);
  });
  it("subtracts expenses from income without mixing order totals into the ledger", () => {
    expect(financeMetrics([{ amount: 1000, direction: "income" }, { amount: 200, direction: "expense" }, { amount: 50, direction: "expense" }])).toEqual({ income: 1000, expenses: 250, balance: 750 });
  });
});