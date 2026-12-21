import { describe, expect, it } from "vitest";
import { indexOutfitPngs, parseOutfitCsv, pickOutfitPng } from "@/lib/productImport";

describe("outfit PNG import", () => {
  const index = indexOutfitPngs([
    "odezhda/photo_58@16-11-2026_21-01-14.png",
    "komplekty/photo_58_verh.png",
    "komplekty/photo_225_komplekt.png",
    "komplekty/photo_225_verh.png",
    "komplekty/photo_225_niz.png",
    "komplekty/obrazy/photo_92@17-11-2026_19-24-16.png",
    "odezhda/photo_160@21-11-2026_12-13-33.png",
    "odezhda/readme.txt",
  ]);

  it("indexes photo numbers and kinds, leaving out flat-lay layouts", () => {
    expect(index.get(58)).toEqual({ single: "odezhda/photo_58@16-11-2026_21-01-14.png", verh: "komplekty/photo_58_verh.png" });
    expect(index.get(225)?.komplekt).toBe("komplekty/photo_225_komplekt.png");
    expect(index.has(92)).toBe(false);
  });

  it("reads the manifest", () => {
    const rows = parseOutfitCsv("sku,outfit_category,type,photos,name\nERK-099,tops,set,225 226 227,Zip Set\nERK-071,bottoms,item,158 159 160,Shim\n");
    expect(rows).toEqual([
      { sku: "ERK-099", outfit_category: "tops", type: "set", photos: [225, 226, 227] },
      { sku: "ERK-071", outfit_category: "bottoms", type: "item", photos: [158, 159, 160] },
    ]);
  });

  it("reads an optional color column", () => {
    const rows = parseOutfitCsv("sku,outfit_category,type,photos,color\nERK-020,extras,item,42,qora\nERK-076,outerwear,item,169,\n");
    expect(rows).toEqual([
      { sku: "ERK-020", outfit_category: "extras", type: "item", photos: [42], color: "qora" },
      { sku: "ERK-076", outfit_category: "outerwear", type: "item", photos: [169] },
    ]);
  });

  it("picks the whole set picture for a set and the first single picture for an item", () => {
    expect(pickOutfitPng({ sku: "a", outfit_category: "tops", type: "set", photos: [224, 225] }, index)).toBe("komplekty/photo_225_komplekt.png");
    expect(pickOutfitPng({ sku: "b", outfit_category: "bottoms", type: "item", photos: [158, 159, 160] }, index)).toBe("odezhda/photo_160@21-11-2026_12-13-33.png");
    // A set whose photo was kept as one item falls back to that picture.
    expect(pickOutfitPng({ sku: "c", outfit_category: "tops", type: "set", photos: [58] }, index)).toBe("odezhda/photo_58@16-11-2026_21-01-14.png");
    expect(pickOutfitPng({ sku: "d", outfit_category: "shoes", type: "item", photos: [225] }, index)).toBeUndefined();
    expect(pickOutfitPng({ sku: "e", outfit_category: "bottoms", type: "item", photos: [225] }, index)).toBe("komplekty/photo_225_niz.png");
  });
});
