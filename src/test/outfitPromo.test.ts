import { describe, expect, it } from "vitest";
import { maxOutfitPercent } from "@/lib/db";

describe("maxOutfitPercent", () => {
  it("picks the biggest active look discount", () => {
    expect(maxOutfitPercent([8, 10, 12, 15])).toBe(15);
  });
  it("is 0 when there are no rules or only odd values", () => {
    expect(maxOutfitPercent([])).toBe(0);
    expect(maxOutfitPercent([null, undefined, 0, -5, 100, Number.NaN])).toBe(0);
  });
  it("rounds down fractional percents", () => {
    expect(maxOutfitPercent([7.9, 5])).toBe(7);
  });
});
