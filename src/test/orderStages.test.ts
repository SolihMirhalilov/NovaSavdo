import { describe, expect, it } from "vitest";
import { expectedInTashkent, itemStep, mergeItemStages, orderStep } from "@/lib/orderStages";
import type { Order, OrderItem } from "@/lib/types";

const item = (extra: Partial<OrderItem> = {}): OrderItem => ({
  productId: "p1",
  name: "Куртка",
  price: 1,
  quantity: 1,
  ...extra,
});
const order = (status: Order["status"], items: OrderItem[]): Order => ({
  id: "o1",
  number: 1,
  customerName: "A",
  phone: "+998901112233",
  items,
  total: 1,
  status,
  createdAt: "2026-12-30T00:00:00Z",
});

describe("buyer order steps", () => {
  it("starts at received, moves to confirmed when the shop confirms", () => {
    expect(itemStep("new", item())).toBe(0);
    expect(itemStep("confirmed", item({ deliveryStage: "china" }))).toBe(1);
  });
  it("is bought in China once it left, then in cargo, then delivered", () => {
    expect(
      itemStep("processing", item({ deliveryStage: "china", chinaDepartedAt: "2027-01-03" })),
    ).toBe(2);
    expect(itemStep("processing", item({ deliveryStage: "cargo" }))).toBe(3);
    expect(itemStep("processing", item({ deliveryStage: "delivered" }))).toBe(4);
    expect(itemStep("delivered", item())).toBe(4);
  });
  it("has no step when cancelled", () => {
    expect(itemStep("cancelled", item({ deliveryStage: "cargo" }))).toBeNull();
    expect(orderStep(order("cancelled", [item()]))).toBeNull();
  });
  it("is as far as the slowest item, because the package goes out whole", () => {
    expect(
      orderStep(
        order("processing", [
          item({ deliveryStage: "cargo" }),
          item({ productId: "p2", deliveryStage: "china" }),
        ]),
      ),
    ).toBe(1);
    expect(
      orderStep(
        order("processing", [
          item({ deliveryStage: "cargo" }),
          item({ productId: "p2", deliveryStage: "delivered" }),
        ]),
      ),
    ).toBe(3);
    expect(orderStep(order("pending", []))).toBe(0);
  });
  it("expects an item in Tashkent 7 days after it left China", () => {
    expect(expectedInTashkent("2027-01-03")).toBe("2027-01-10");
    expect(expectedInTashkent(undefined)).toBeNull();
    expect(expectedInTashkent("bad")).toBeNull();
  });
  it("puts the server's stages on the saved order by product, size and colour", () => {
    const orders = [order("processing", [item({ size: "M" }), item({ productId: "p2" })])];
    const next = mergeItemStages(orders, [
      {
        order_id: "o1",
        product_id: "p1",
        size: "M",
        color: null,
        delivery_stage: "cargo",
        china_departed_at: "2027-01-03",
      },
      {
        order_id: "o1",
        product_id: "p2",
        size: null,
        color: null,
        delivery_stage: "nonsense",
        china_departed_at: null,
      },
    ]);
    expect(next[0]!.items[0]).toMatchObject({
      deliveryStage: "cargo",
      chinaDepartedAt: "2027-01-03",
    });
    expect(next[0]!.items[1]!.deliveryStage).toBeUndefined();
    expect(
      mergeItemStages(next, [
        {
          order_id: "o1",
          product_id: "p1",
          size: "M",
          color: null,
          delivery_stage: "cargo",
          china_departed_at: "2027-01-03",
        },
      ]),
    ).toBe(next);
    expect(mergeItemStages(orders, [])).toBe(orders);
  });
});
