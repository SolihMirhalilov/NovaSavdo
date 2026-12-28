import { describe, expect, it } from "vitest";
import { customerAvatar, customerName, fillProfile, mapServerOrder, mergeOrders, oauthErrorFromUrl, safeNext } from "@/lib/customerAuth";
import type { Order } from "@/lib/types";

const order = (id: string, createdAt: string, extra: Partial<Order> = {}): Order => ({
  id, number: 1001, customerName: "Ali", phone: "+998901234567", items: [], total: 100, status: "new", createdAt, ...extra,
});

describe("Google sign-in helpers", () => {
  it("returns only to paths on this site", () => {
    expect(safeNext("/cart")).toBe("/cart");
    expect(safeNext("/account?tab=orders")).toBe("/account?tab=orders");
    expect(safeNext(undefined)).toBe("/account");
    expect(safeNext("https://evil.example")).toBe("/account");
    expect(safeNext("//evil.example")).toBe("/account");
    expect(safeNext("/\\evil.example")).toBe("/account");
  });

  it("reads a failed or cancelled sign-in from the address", () => {
    expect(oauthErrorFromUrl("https://shop.uz/login?error=access_denied&error_description=Cancelled")).toBe("Cancelled");
    expect(oauthErrorFromUrl("https://shop.uz/account#error=server_error")).toBe("server_error");
    expect(oauthErrorFromUrl("https://shop.uz/account#access_token=abc")).toBeNull();
  });

  it("takes the name and picture Google gives, or the email", () => {
    expect(customerName({ email: "a@b.uz", user_metadata: { full_name: "Aziz Karimov" } })).toBe("Aziz Karimov");
    expect(customerName({ email: "a@b.uz", user_metadata: { name: "Aziz" } })).toBe("Aziz");
    expect(customerName({ email: "a@b.uz", user_metadata: {} })).toBe("a@b.uz");
    expect(customerAvatar({ user_metadata: { avatar_url: "https://lh3.googleusercontent.com/x" } })).toBe("https://lh3.googleusercontent.com/x");
    expect(customerAvatar({ user_metadata: { avatar_url: "javascript:alert(1)" } })).toBeNull();
  });

  it("fills only empty profile fields, keeping what the shopper typed", () => {
    expect(fillProfile({ name: "", phone: "", address: "" }, { full_name: "Aziz", phone: "+998901112233", address: "Toshkent" }, "Google Name"))
      .toEqual({ name: "Aziz", phone: "+998901112233", address: "Toshkent" });
    expect(fillProfile({ name: "Ali", phone: "+998907776655", address: "" }, { full_name: "Aziz", phone: null, address: null }, "G"))
      .toEqual({ name: "Ali", phone: "+998907776655", address: "" });
    expect(fillProfile({ name: "", phone: "", address: "" }, null, "Google Name")).toEqual({ name: "Google Name", phone: "", address: "" });
  });

  it("turns a database order into the shop's order", () => {
    const o = mapServerOrder({
      id: "o1", number: "1005", customer_name: "Ali", phone: "+998901234567", address: null, comment: "tez", total: "250000",
      status: "cancelled", cancelled_by: "customer", created_at: "2026-12-20T10:00:00Z",
      order_items: [{ product_id: null, name: "Ko'ylak", price: "125000", quantity: 2, size: "M", color: null }],
    });
    expect(o).toMatchObject({ id: "o1", number: 1005, total: 250000, status: "cancelled", cancelledBy: "customer", address: undefined, comment: "tez" });
    expect(o.items).toEqual([{ productId: "", name: "Ko'ylak", price: 125000, quantity: 2, size: "M", color: undefined }]);
  });

  it("shows each order once, newest first, with the server's status", () => {
    const local = [order("a", "2026-12-01T00:00:00Z", { items: [{ productId: "p", name: "x", price: 90, originalPrice: 100, quantity: 1 }] })];
    const server = [order("a", "2026-12-01T00:00:00Z", { status: "shipped" }), order("b", "2026-12-05T00:00:00Z")];
    const merged = mergeOrders(local, server);
    expect(merged.map((o) => o.id)).toEqual(["b", "a"]);
    expect(merged[1]).toMatchObject({ status: "shipped", items: [{ originalPrice: 100 }] });
  });
});
