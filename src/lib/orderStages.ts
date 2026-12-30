import type { Order, OrderItem, OrderStatus } from "./types";

/** Where one item is, as the admin marks it on the order (order_items.delivery_stage). */
export type DeliveryStage = "china" | "cargo" | "delivered";

export const isDeliveryStage = (s: unknown): s is DeliveryStage =>
  s === "china" || s === "cargo" || s === "delivered";

/** The buyer's steps, in order (vision doc: подтверждён, выкуплен в Китае, в карго, доставлен). Russian source text. */
export const BUYER_STEPS = [
  "Принят",
  "Подтверждён",
  "Выкуплен в Китае",
  "В карго",
  "Доставлен",
] as const;
export type BuyerStep = 0 | 1 | 2 | 3 | 4;

/** Days from China to Tashkent, the same 7 the admin's estimate uses. */
const CHINA_TO_TASHKENT_DAYS = 7;

/** Which step one item has reached. A cancelled order has none (null). */
export function itemStep(
  status: OrderStatus,
  item: Pick<OrderItem, "deliveryStage" | "chinaDepartedAt">,
): BuyerStep | null {
  if (status === "cancelled") return null;
  if (status === "delivered" || item.deliveryStage === "delivered") return 4;
  if (item.deliveryStage === "cargo") return 3;
  if (item.chinaDepartedAt) return 2;
  if (status === "new" || status === "pending") return 0;
  return 1;
}

/** The order's step: the package goes out in one piece, so it is as far as its slowest item. */
export function orderStep(order: Pick<Order, "status" | "items">): BuyerStep | null {
  if (order.status === "cancelled") return null;
  if (order.status === "delivered") return 4;
  if (!order.items.length) return order.status === "new" || order.status === "pending" ? 0 : 1;
  let min: BuyerStep = 4;
  for (const i of order.items) {
    const s = itemStep(order.status, i);
    if (s !== null && s < min) min = s;
  }
  return min;
}

/** When an item that left China should reach Tashkent (YYYY-MM-DD), or null. */
export function expectedInTashkent(chinaDepartedAt: string | undefined): string | null {
  if (!chinaDepartedAt) return null;
  const d = new Date(`${chinaDepartedAt}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + CHINA_TO_TASHKENT_DAYS);
  return d.toISOString().slice(0, 10);
}

export interface ItemStageRow {
  order_id: string;
  product_id: string | null;
  size: string | null;
  color: string | null;
  delivery_stage: string | null;
  china_departed_at: string | null;
}

/**
 * Puts the server's item stages onto the device's saved orders. Items are matched by product,
 * size and colour; returns the same array when nothing changed so React does not re-render.
 */
export function mergeItemStages(orders: Order[], rows: ItemStageRow[]): Order[] {
  if (!rows.length) return orders;
  const key = (orderId: string, productId: string, size?: string | null, color?: string | null) =>
    `${orderId}|${productId}|${size ?? ""}|${color ?? ""}`;
  const byKey = new Map(rows.map((r) => [key(r.order_id, r.product_id ?? "", r.size, r.color), r]));
  let changed = false;
  const next = orders.map((o) => {
    let itemsChanged = false;
    const items = o.items.map((i) => {
      const r = byKey.get(key(o.id, i.productId, i.size, i.color));
      if (!r) return i;
      const deliveryStage = isDeliveryStage(r.delivery_stage) ? r.delivery_stage : undefined;
      const chinaDepartedAt = r.china_departed_at ?? undefined;
      if (deliveryStage === i.deliveryStage && chinaDepartedAt === i.chinaDepartedAt) return i;
      itemsChanged = true;
      return { ...i, deliveryStage, chinaDepartedAt };
    });
    if (!itemsChanged) return o;
    changed = true;
    return { ...o, items };
  });
  return changed ? next : orders;
}
