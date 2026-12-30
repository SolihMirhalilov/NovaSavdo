import { describe, expect, it } from "vitest";
import {
  amountDue,
  DELIVERY_FEE,
  deliveryFee,
  FREE_DELIVERY_FROM,
  missingForFreeDelivery,
} from "@/lib/delivery";

describe("delivery rule (28 Dec: 25 000 per order, free from 700 000)", () => {
  it("charges 25 000 below the line", () => {
    expect(DELIVERY_FEE).toBe(25_000);
    expect(deliveryFee(200_000)).toBe(25_000);
    expect(deliveryFee(699_999)).toBe(25_000);
  });
  it("is free from exactly 700 000", () => {
    expect(FREE_DELIVERY_FROM).toBe(700_000);
    expect(deliveryFee(700_000)).toBe(0);
    expect(deliveryFee(1_500_000)).toBe(0);
  });
  it("charges nothing for an empty order", () => {
    expect(deliveryFee(0)).toBe(0);
    expect(deliveryFee(Number.NaN)).toBe(0);
  });
  it("says how much is missing for free delivery", () => {
    expect(missingForFreeDelivery(665_000)).toBe(35_000);
    expect(missingForFreeDelivery(700_000)).toBe(0);
    expect(missingForFreeDelivery(0)).toBe(0);
  });
  it("adds delivery to what the buyer pays", () => {
    expect(amountDue(200_000)).toBe(225_000);
    expect(amountDue(800_000)).toBe(800_000);
    expect(amountDue(200_000, 0)).toBe(200_000);
  });
});
