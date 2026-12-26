import { describe, expect, it } from "vitest";
import {
  BADGE_KEY,
  CARD_BADGE_LIMIT,
  isAutoNew,
  isBadgeSpecKey,
  parseBadges,
  productBadges,
  withBadges,
} from "@/lib/badges";

const NOW = Date.parse("2027-01-10T12:00:00+05:00");
const base = {
  price: 100_000,
  specs: {} as Record<string, string>,
  createdAt: "2026-12-20T10:00:00Z",
};
const ids = (p: Parameters<typeof productBadges>[0], limit?: number) =>
  productBadges(p, { now: NOW, limit }).map((b) => b.def.id);

describe("badges", () => {
  it("parses the admin list in display order and drops unknown words", () => {
    expect(parseBadges("premium, hit,foo")).toEqual(["hit", "premium"]);
    expect(parseBadges(undefined)).toEqual([]);
  });

  it("writes and removes the badge key without touching other specs", () => {
    expect(withBadges({ look_style: "classic" }, ["premium"])).toEqual({
      look_style: "classic",
      [BADGE_KEY]: "premium",
    });
    expect(withBadges({ look_style: "classic", [BADGE_KEY]: "hit" }, [])).toEqual({
      look_style: "classic",
    });
    expect(isBadgeSpecKey(BADGE_KEY)).toBe(true);
  });

  it("shows nothing for a plain product", () => {
    expect(ids(base)).toEqual([]);
  });

  it("adds Sale with the percent when there is an old price", () => {
    const list = productBadges({ ...base, oldPrice: 125_000 }, { now: NOW });
    expect(list.map((b) => b.def.id)).toEqual(["sale"]);
    expect(list[0]?.percent).toBe(20);
  });

  it("drops Premium when Sale is on", () => {
    expect(ids({ ...base, specs: { [BADGE_KEY]: "premium" }, oldPrice: 150_000 })).toEqual([
      "sale",
    ]);
    expect(ids({ ...base, specs: { [BADGE_KEY]: "premium,sale" } })).toEqual(["sale"]);
    expect(ids({ ...base, specs: { [BADGE_KEY]: "premium" } })).toEqual(["premium"]);
  });

  it("marks products added after launch as New for 14 days, not the first import", () => {
    expect(isAutoNew("2026-12-20T10:00:00Z", NOW)).toBe(false);
    expect(isAutoNew("2027-01-05T10:00:00Z", NOW)).toBe(true);
    expect(isAutoNew("2026-12-26T10:00:00Z", NOW)).toBe(false);
    expect(isAutoNew(undefined, NOW)).toBe(false);
  });

  it("keeps cards to the two most important badges", () => {
    const all = {
      ...base,
      createdAt: "2027-01-08T10:00:00Z",
      oldPrice: 200_000,
      specs: { [BADGE_KEY]: "hit,premium" },
    };
    expect(ids(all)).toEqual(["sale", "new", "hit"]);
    expect(ids(all, CARD_BADGE_LIMIT)).toEqual(["sale", "new"]);
    expect(ids({ ...base, specs: { [BADGE_KEY]: "hit,premium" } }, CARD_BADGE_LIMIT)).toEqual([
      "hit",
      "premium",
    ]);
  });
});
