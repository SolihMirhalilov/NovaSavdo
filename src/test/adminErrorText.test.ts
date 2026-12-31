import { describe, expect, it } from "vitest";
import { errorText } from "@/components/admin/ui";

describe("admin error text", () => {
  it("shows the message of a Supabase error object instead of [object Object]", () => {
    expect(errorText({ message: "JWT expired", code: "PGRST301" })).toBe("JWT expired");
    expect(errorText(new Error("boom"))).toBe("boom");
    expect(errorText("plain")).toBe("plain");
    expect(errorText(42)).toBe("Noma'lum xato");
  });
});
