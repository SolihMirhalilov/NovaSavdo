import { describe, expect, it } from "vitest";
import { buildPrompt, faceSwapBoxes, outputSize, parseDataUrl, pickItems, validateRequest } from "@/lib/tryOn";

const png = "data:image/png;base64,iVBORw0KGgo=";
const jpg = "data:image/jpeg;base64,/9j/4AAQ";

describe("try-on helpers", () => {
  it("orders items most important first and cuts to the limit", () => {
    const items = [{ kind: "shoes" as const }, { kind: "hat" as const }, { kind: "top" as const }, { kind: "bottom" as const }];
    expect(pickItems(items, 3).map((i) => i.kind)).toEqual(["top", "bottom", "shoes"]);
  });

  it("numbers images from 1 for Gemini and from 0 for Workers AI", () => {
    const items = [{ kind: "top" as const, name: "Futbolka" }, { kind: "bottom" as const, name: 'Shim "Klassik"' }];
    const gemini = buildPrompt(items, 1);
    expect(gemini).toContain("Image 1 is a photo of a real person");
    expect(gemini).toContain("Image 3: trousers");
    expect(gemini).not.toContain('"Klassik"');
    expect(buildPrompt(items, 0)).toContain("Image 0 is a photo");
    expect(gemini).toMatch(/same face/);
  });

  it("accepts only image data URLs", () => {
    expect(parseDataUrl(png)?.mime).toBe("image/png");
    expect(parseDataUrl("https://example.com/a.png")).toBeNull();
    expect(parseDataUrl("data:text/html;base64,PGI+")).toBeNull();
  });

  it("validates the request body", () => {
    expect(validateRequest({ person: jpg, items: [{ kind: "top", name: "a", image: png }] }, 3).ok).toBe(true);
    expect(validateRequest({ person: "x", items: [] }, 3)).toEqual({ ok: false, error: "bad_person" });
    expect(validateRequest({ person: jpg, items: [] }, 3)).toEqual({ ok: false, error: "no_items" });
    const four = Array.from({ length: 4 }, () => ({ kind: "top", name: "a", image: png }));
    expect(validateRequest({ person: jpg, items: four }, 3)).toEqual({ ok: false, error: "too_many_items" });
    expect(validateRequest({ person: jpg, items: [{ kind: "bag", name: "a", image: png }] }, 3)).toEqual({ ok: false, error: "bad_item" });
  });

  it("places the face patch over the AI face, grown for forehead and chin", () => {
    const boxes = faceSwapBoxes({ x: 100, y: 100, width: 100, height: 100 }, { x: 50, y: 60, width: 50, height: 50 })!;
    expect(boxes.to.width).toBeCloseTo(85);
    expect(boxes.to.y).toBeLessThan(60);
    expect(boxes.from.x).toBeCloseTo(65);
  });

  it("skips the face patch when the faces have very different shapes", () => {
    expect(faceSwapBoxes({ x: 0, y: 0, width: 100, height: 100 }, { x: 0, y: 0, width: 200, height: 60 })).toBeNull();
  });
});

describe("outputSize", () => {
  it("keeps the photo's shape with the long side 1024", () => {
    expect(outputSize(0.75)).toEqual({ width: 768, height: 1024 });
    expect(outputSize(9 / 16)).toEqual({ width: 576, height: 1024 });
    expect(outputSize(4 / 3)).toEqual({ width: 1024, height: 768 });
    expect(outputSize(undefined)).toEqual({ width: 768, height: 1024 });
    expect(outputSize(0.2)).toEqual({ width: 512, height: 1024 });
  });
});
