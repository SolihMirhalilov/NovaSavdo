import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn(), from: vi.fn() } }));

import { bringBy, isPartLate, parseBoardParts, safeMapUrl } from "@/lib/assembly";

describe("assembly point", () => {
  const created = "2027-01-10T08:00:00Z";

  it("gives shops 24 hours", () => {
    expect(bringBy(created).toISOString()).toBe("2027-01-11T08:00:00.000Z");
  });

  it("marks late only shop parts not yet received", () => {
    const after = new Date("2027-01-11T09:00:00Z");
    const before = new Date("2027-01-10T20:00:00Z");
    expect(
      isPartLate(created, { isOwn: false, receivedAt: null, status: "confirmed" }, after),
    ).toBe(true);
    expect(
      isPartLate(created, { isOwn: false, receivedAt: null, status: "confirmed" }, before),
    ).toBe(false);
    expect(isPartLate(created, { isOwn: true, receivedAt: null, status: "new" }, after)).toBe(
      false,
    );
    expect(
      isPartLate(
        created,
        { isOwn: false, receivedAt: "2027-01-10T12:00:00Z", status: "handed_over" },
        after,
      ),
    ).toBe(false);
  });

  it("shows only https map links", () => {
    expect(safeMapUrl("https://yandex.uz/maps/-/abc")).toBe("https://yandex.uz/maps/-/abc");
    expect(safeMapUrl("javascript:alert(1)")).toBeNull();
    expect(safeMapUrl("http://example.com")).toBeNull();
    expect(safeMapUrl("")).toBeNull();
  });

  it("reads the board's parts defensively", () => {
    expect(
      parseBoardParts([
        { partId: "p1", shop: "A", isOwn: false, status: "new", items: 2, receivedAt: null },
        { bad: 1 },
        null,
      ]),
    ).toEqual([
      { partId: "p1", shop: "A", isOwn: false, status: "new", items: 2, receivedAt: null },
    ]);
    expect(parseBoardParts("x")).toEqual([]);
  });
});
