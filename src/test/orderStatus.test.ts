import { describe, expect, it } from "vitest";
import {
  ORDER_STATUS,
  canCustomerCancel,
  cancelErrorKind,
  mergeOrderStatuses,
} from "@/lib/orderStatus";
import type { Order } from "@/lib/types";

const order = (id: string, status: Order["status"]): Order => ({
  id,
  number: 1,
  customerName: "A",
  phone: "+998901112233",
  items: [],
  total: 0,
  status,
  createdAt: "",
});

describe("order cancellation", () => {
  it("lets the buyer cancel only before the shop starts preparing", () => {
    expect(
      ["new", "pending", "confirmed"].every((s) => canCustomerCancel(s as Order["status"])),
    ).toBe(true);
    expect(
      ["processing", "ready", "shipped", "delivered", "cancelled"].some((s) =>
        canCustomerCancel(s as Order["status"]),
      ),
    ).toBe(false);
  });

  it("has a label for every status the database knows", () => {
    for (const s of [
      "new",
      "pending",
      "confirmed",
      "processing",
      "ready",
      "shipped",
      "delivered",
      "cancelled",
    ])
      expect(ORDER_STATUS[s as Order["status"]]).toBeTruthy();
  });

  it("takes the server's status and who cancelled", () => {
    const list = [order("a", "new"), order("b", "new"), order("c", "confirmed")];
    const next = mergeOrderStatuses(list, [
      { id: "a", status: "cancelled", cancelled_by: "admin" },
      { id: "b", status: "new", cancelled_by: null },
      { id: "x", status: "shipped" },
      { id: "c", status: "bogus" },
    ]);
    expect(next.map((o) => o.status)).toEqual(["cancelled", "new", "confirmed"]);
    expect(next[0]?.cancelledBy).toBe("admin");
    expect(next[1]).toBe(list[1]);
  });

  it("keeps the same list when nothing changed", () => {
    const list = [order("a", "new")];
    expect(mergeOrderStatuses(list, [{ id: "a", status: "new" }])).toBe(list);
  });

  it("reads the server's cancel errors", () => {
    expect(cancelErrorKind("order_not_cancellable:processing")).toBe("too_late");
    expect(cancelErrorKind("order_not_found")).toBe("not_found");
    expect(cancelErrorKind("Failed to fetch")).toBe("other");
  });
});
