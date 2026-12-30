import { describe, expect, it } from "vitest";
import {
  instagramHandle,
  telegramHandle,
  validateApplication,
  type ApplicationInput,
} from "@/lib/sellerApplication";

const ok: ApplicationInput = {
  shopName: "Selfie Store",
  contactName: "Dilnoza",
  phone: "90 123 45 67",
  instagram: "@selfie.store",
  telegram: "",
  categories: ["women"],
  itemsRange: "20-100",
  comment: "",
};

describe("seller application", () => {
  it("reads the Instagram handle from a link, @name or bare name", () => {
    expect(instagramHandle("https://www.instagram.com/Selfie.Store/?igsh=abc")).toBe(
      "selfie.store",
    );
    expect(instagramHandle("instagram.com/selfie_store")).toBe("selfie_store");
    expect(instagramHandle(" @Selfie.Store ")).toBe("selfie.store");
    expect(instagramHandle("selfie.store")).toBe("selfie.store");
  });

  it("reads the Telegram handle from a link or @name", () => {
    expect(telegramHandle("https://t.me/selfie_tg")).toBe("selfie_tg");
    expect(telegramHandle("@selfie_tg")).toBe("selfie_tg");
    expect(telegramHandle("")).toBe("");
  });

  it("accepts a complete form", () => {
    expect(validateApplication(ok)).toEqual({});
  });

  it("names every field that needs fixing", () => {
    const e = validateApplication({
      ...ok,
      shopName: "A",
      contactName: " ",
      phone: "12345",
      instagram: "",
      telegram: "x y",
      comment: "a".repeat(501),
    });
    expect(Object.keys(e).sort()).toEqual([
      "comment",
      "contactName",
      "instagram",
      "phone",
      "shopName",
      "telegram",
    ]);
  });

  it("takes the phone with or without +998", () => {
    expect(validateApplication({ ...ok, phone: "+998 (90) 123-45-67" })).toEqual({});
    expect(validateApplication({ ...ok, phone: "998901234567" })).toEqual({});
    expect(validateApplication({ ...ok, phone: "+7 900 123 45 67" }).phone).toBe("phone");
  });
});
