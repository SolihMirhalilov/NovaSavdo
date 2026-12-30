import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: vi.fn() } }));

import { buyerTelegramEnabled, orderStartLink } from "@/lib/buyerTelegram";

describe("order steps in Telegram", () => {
  it("stays hidden until the bot is named", () => {
    expect(buyerTelegramEnabled("")).toBe(false);
    expect(buyerTelegramEnabled("nuqta_bot")).toBe(true);
    expect(buyerTelegramEnabled("bad name")).toBe(false);
  });

  it("builds the start link only for a real code", () => {
    expect(orderStartLink("0123456789abcdef", "nuqta_bot")).toBe(
      "https://t.me/nuqta_bot?start=order_0123456789abcdef",
    );
    expect(orderStartLink("0123456789ABCDEF", "nuqta_bot")).toBeNull();
    expect(orderStartLink("abc", "nuqta_bot")).toBeNull();
    expect(orderStartLink("0123456789abcdef", "")).toBeNull();
  });
});
