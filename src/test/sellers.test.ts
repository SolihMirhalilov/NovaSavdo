import { describe, expect, it } from "vitest";
import { commissionLabel, parsePayoutAmount } from "@/lib/sellers";

describe("commissionLabel", () => {
  const base = { is_own: false, commission_percent: 15, commission_free_until: null };
  it("own shops pay nothing", () => {
    expect(commissionLabel({ ...base, is_own: true })).toBe("свой магазин, без комиссии");
  });
  it("free period shows the date and the rate after it", () => {
    expect(commissionLabel({ ...base, commission_free_until: "2027-03-01" }, "2027-01-02")).toBe(
      "0% до 2027-03-01, потом 15%",
    );
  });
  it("the last free day still counts as free", () => {
    expect(commissionLabel({ ...base, commission_free_until: "2027-01-02" }, "2027-01-02")).toMatch(
      /^0%/,
    );
  });
  it("after the free period the rate applies", () => {
    expect(commissionLabel({ ...base, commission_free_until: "2026-12-01" }, "2027-01-02")).toBe(
      "15%",
    );
  });
});

describe("parsePayoutAmount", () => {
  it("reads sums with spaces", () => {
    expect(parsePayoutAmount("1 250 000")).toBe(1250000);
    expect(parsePayoutAmount("85000")).toBe(85000);
  });
  it("refuses zero, negative and text", () => {
    expect(parsePayoutAmount("0")).toBeNull();
    expect(parsePayoutAmount("-5")).toBeNull();
    expect(parsePayoutAmount("abc")).toBeNull();
    expect(parsePayoutAmount("")).toBeNull();
  });
});
