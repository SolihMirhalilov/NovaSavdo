import { describe, expect, it } from "vitest";
import { changeLines } from "@/lib/activity";

describe("admin journal change lines", () => {
  it("shows each changed field as before → after", () => {
    expect(changeLines("update", { price: [120000, 99000], is_active: [true, false] })).toEqual([
      "narx: 120000 → 99000",
      "ko'rinadi: ha → yo'q",
    ]);
  });
  it("shows only the main fields of a new row", () => {
    expect(changeLines("insert", { id: "x", name_uz: "Ko'ylak", price: 150000, specs: {} })).toEqual([
      "nomi (uz): Ko'ylak",
      "narx: 150000",
    ]);
  });
  it("cuts long values and copes with empty input", () => {
    expect(changeLines("update", { description_uz: ["", "a".repeat(100)] })[0]).toMatch(/^tavsif \(uz\): — → a{60}…$/);
    expect(changeLines("update", null)).toEqual([]);
  });
});
