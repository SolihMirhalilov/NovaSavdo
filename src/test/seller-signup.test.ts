import { describe, expect, it } from "vitest";
import { applicationError, missingProfile } from "@/lib/sellerSignup";
import { tr } from "@/lib/tr";

describe("seller sign-up helpers", () => {
  it("lists what the shop profile still needs", () => {
    expect(missingProfile({ logo: null, description: null, instagram: null, tg_channel: null })).toEqual([
      "логотип",
      "описание",
      "Instagram или Telegram-канал",
    ]);
    expect(missingProfile({ logo: "x", description: "d", instagram: null, tg_channel: "ch" })).toEqual([]);
  });

  it("turns database errors into readable text with translations", () => {
    for (const code of ["not_signed_in", "already_seller", "need_social", "invalid_phone", "too_many", "not_found"]) {
      const ru = applicationError(`ERROR: ${code}`);
      expect(ru).not.toContain(code);
      expect(tr(ru)).toBeTruthy();
    }
    expect(applicationError("something else")).toBe("something else");
  });
});
