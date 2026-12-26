import type { OrderStatus } from "./types";

/** Russian source labels; pass through tr() to show them. */
export const ORDER_STATUS: Record<OrderStatus, string> = {
  new: "Новый",
  pending: "Ждёт подтверждения",
  confirmed: "Подтверждён",
  processing: "Готовится",
  ready: "Готов к отправке",
  shipped: "В доставке",
  delivered: "Доставлен",
  cancelled: "Отменён",
};

/** Statuses the buyer can still cancel from on the site. Keep in step with cancel_my_order in db/order-cancel.sql. */
export const CUSTOMER_CANCELLABLE: readonly OrderStatus[] = ["new", "pending", "confirmed"];

export const canCustomerCancel = (status: OrderStatus) => CUSTOMER_CANCELLABLE.includes(status);

export const isOrderStatus = (s: unknown): s is OrderStatus =>
  typeof s === "string" && s in ORDER_STATUS;

/** The server's status for each saved order, where it has one; other orders stay as they are. */
export function mergeOrderStatuses<
  T extends { id: string; status: OrderStatus; cancelledBy?: "customer" | "admin" },
>(orders: T[], fresh: { id: string; status: string; cancelled_by?: string | null }[]): T[] {
  const byId = new Map(fresh.map((f) => [f.id, f]));
  let changed = false;
  const next = orders.map((o) => {
    const f = byId.get(o.id);
    if (!f || !isOrderStatus(f.status)) return o;
    const cancelledBy =
      f.cancelled_by === "customer" || f.cancelled_by === "admin" ? f.cancelled_by : undefined;
    if (f.status === o.status && cancelledBy === o.cancelledBy) return o;
    changed = true;
    return { ...o, status: f.status, cancelledBy };
  });
  return changed ? next : orders;
}

/** Turns a cancel error from the server into what the buyer sees. */
export function cancelErrorKind(message: string): "too_late" | "not_found" | "other" {
  if (message.includes("order_not_cancellable")) return "too_late";
  if (message.includes("order_not_found")) return "not_found";
  return "other";
}
