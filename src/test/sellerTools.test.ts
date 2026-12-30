import { Blob as NodeBlob } from "node:buffer";
import { describe, expect, it } from "vitest";
import {
  instagramLinks,
  isLowStock,
  normalizeInstagram,
  parseCsv,
  parseMoveQty,
  readXlsx,
  reasonsFor,
  rowsFromTable,
  showMoneyPage,
  stockOptions,
  trialDaysLeft,
} from "@/lib/sellerTools";
import { SELLER_IMPORT_XLSX_BASE64 } from "./fixtures/sellerImportXlsx";

describe("mini stock", () => {
  it("lists every size × colour, or one empty option", () => {
    expect(stockOptions(["M", "L"], ["Qora"])).toEqual([
      { size: "M", color: "Qora" },
      { size: "L", color: "Qora" },
    ]);
    expect(stockOptions([], [])).toEqual([{ size: null, color: null }]);
    expect(stockOptions(["M", " M "], null)).toEqual([{ size: "M", color: null }]);
  });
  it("offers arrivals for «+» and sales for «−»", () => {
    expect(reasonsFor(1).map((r) => r.key)).toEqual(["incoming", "return"]);
    expect(reasonsFor(-1).map((r) => r.key)).toEqual(["sale_shop", "sale_instagram", "write_off"]);
  });
  it("warns at or under the threshold", () => {
    expect(isLowStock(2, 2)).toBe(true);
    expect(isLowStock(3, 2)).toBe(false);
    expect(isLowStock(0, 0)).toBe(true);
  });
  it("takes whole quantities 1…10 000 only", () => {
    expect(parseMoveQty("3")).toBe(3);
    expect(parseMoveQty("0")).toBeNull();
    expect(parseMoveQty("-2")).toBeNull();
    expect(parseMoveQty("1.5")).toBeNull();
    expect(parseMoveQty("10001")).toBeNull();
  });
});

describe("trial and money", () => {
  it("hides «Деньги» in the trial and for own shops", () => {
    expect(
      showMoneyPage({ is_own: false, commission_free_until: "2027-03-31" }, "2027-01-02"),
    ).toBe(false);
    expect(
      showMoneyPage({ is_own: false, commission_free_until: "2027-03-31" }, "2027-04-01"),
    ).toBe(true);
    expect(showMoneyPage({ is_own: true, commission_free_until: null }, "2027-01-02")).toBe(false);
    expect(showMoneyPage({ is_own: false, commission_free_until: null }, "2027-01-02")).toBe(true);
  });
  it("counts the days left", () => {
    expect(trialDaysLeft("2027-04-01", "2027-01-01")).toBe(90);
    expect(trialDaysLeft("2027-01-01", "2027-01-05")).toBe(0);
    expect(trialDaysLeft(null)).toBeNull();
  });
});

describe("import", () => {
  it("reads a semicolon CSV with quotes", () => {
    expect(parseCsv('Название;Цена\n"Куртка; зимняя";450 000\r\n')).toEqual([
      ["Название", "Цена"],
      ["Куртка; зимняя", "450 000"],
    ]);
  });
  it("maps Russian and Uzbek headers and splits lists", () => {
    const { rows, missing } = rowsFromTable([
      ["Nomi", "Narxi", "Razmer", "Ranglar", "Rasm", "Ignored"],
      ["Ko'ylak", "150000", "M, L", "Oq; Qora", "https://a/1.jpg http://b/2.jpg", "x"],
      ["", "", "", "", "", ""],
    ]);
    expect(missing).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      name: "Ko'ylak",
      price: "150000",
      sizes: ["M", "L"],
      colors: ["Oq", "Qora"],
      images: ["https://a/1.jpg"],
    });
  });
  it("names missing columns", () => {
    expect(rowsFromTable([["Цвет"], ["Qora"]]).missing).toEqual(["Название", "Цена"]);
  });
  it("reads the first sheet of an .xlsx", async () => {
    // jsdom's Blob has no stream(); the browser's and Node's do.
    const JsdomBlob = globalThis.Blob;
    globalThis.Blob = NodeBlob as unknown as typeof Blob;
    try {
      await checkXlsx();
    } finally {
      globalThis.Blob = JsdomBlob;
    }
  });
  async function checkXlsx() {
    const bytes = Uint8Array.from(atob(SELLER_IMPORT_XLSX_BASE64), (c) => c.charCodeAt(0));
    const table = await readXlsx(bytes);
    expect(table[0]).toEqual(["Название", "Цена", "Размеры", "Цвета", "Остаток"]);
    expect(table[1]).toEqual(["Куртка & шарф", "450000", "M, L", "Чёрный", "6"]);
    expect(table[2]).toEqual(["Shim", "200000", "", "", "2"]);
    const { rows } = rowsFromTable(table);
    expect(rows[0]).toMatchObject({ name: "Куртка & шарф", sizes: ["M", "L"], stock: "6" });
  }
  it("keeps only Instagram post and reel links", () => {
    expect(normalizeInstagram("instagram.com/p/C1abcDEF23/?igsh=xyz")).toBe(
      "https://www.instagram.com/p/C1abcDEF23/",
    );
    expect(normalizeInstagram("https://www.instagram.com/emeralds.uz/reel/Dx_9-aa/")).toBe(
      "https://www.instagram.com/reel/Dx_9-aa/",
    );
    expect(normalizeInstagram("https://evil.example/p/C1abcDEF23")).toBeNull();
    expect(
      instagramLinks("https://instagram.com/p/AAAA1/ https://www.instagram.com/p/AAAA1/\nfoo"),
    ).toEqual(["https://www.instagram.com/p/AAAA1/"]);
  });
});

describe("telegram group links", () => {
  it("adds the bot to a group with the code", async () => {
    const { telegramGroupLink, telegramGroupCommand } = await import("@/lib/sellerTools");
    expect(telegramGroupLink("0123456789abcdef", "@nuqtamarket_bot")).toBe(
      "https://t.me/nuqtamarket_bot?startgroup=seller_0123456789abcdef",
    );
    expect(telegramGroupLink("0123456789abcdef", "")).toBeNull();
    expect(telegramGroupLink("bad", "nuqtamarket_bot")).toBeNull();
    expect(telegramGroupCommand("0123456789abcdef", "nuqtamarket_bot")).toBe(
      "/start@nuqtamarket_bot seller_0123456789abcdef",
    );
    expect(telegramGroupCommand("0123456789abcdef", "")).toBe("/start seller_0123456789abcdef");
  });
});
