import { describe, expect, it } from "vitest";
import {
  alignResult,
  buildPrompt,
  headOval,
  faceSwapBoxes,
  outputSize,
  packItems,
  parseDataUrl,
  pickItems,
  validateRequest,
} from "@/lib/tryOn";

const png = "data:image/png;base64,iVBORw0KGgo=";
const jpg = "data:image/jpeg;base64,/9j/4AAQ";

describe("try-on helpers", () => {
  it("orders items most important first and cuts to the limit", () => {
    const items = [
      { kind: "shoes" as const },
      { kind: "hat" as const },
      { kind: "top" as const },
      { kind: "bottom" as const },
    ];
    expect(pickItems(items, 3).map((i) => i.kind)).toEqual(["top", "bottom", "shoes"]);
  });

  it("numbers images from 1 for Gemini and from 0 for Workers AI", () => {
    const items = [
      { kind: "top" as const, name: "Futbolka" },
      { kind: "bottom" as const, name: 'Shim "Klassik"' },
    ];
    const gemini = buildPrompt(items, 1);
    expect(gemini).toContain("Image 1 is a photo of a real person");
    expect(gemini).toContain("Image 3: trousers");
    expect(gemini).not.toContain('"Klassik"');
    expect(buildPrompt(items, 0)).toContain("Image 0 is a photo");
    expect(gemini).toMatch(/Do not touch the head/);
  });

  it("accepts only image data URLs", () => {
    expect(parseDataUrl(png)?.mime).toBe("image/png");
    expect(parseDataUrl("https://example.com/a.png")).toBeNull();
    expect(parseDataUrl("data:text/html;base64,PGI+")).toBeNull();
  });

  it("validates the request body", () => {
    expect(
      validateRequest({ person: jpg, items: [{ kind: "top", name: "a", image: png }] }, 3).ok,
    ).toBe(true);
    expect(validateRequest({ person: "x", items: [] }, 3)).toEqual({
      ok: false,
      error: "bad_person",
    });
    expect(validateRequest({ person: jpg, items: [] }, 3)).toEqual({
      ok: false,
      error: "no_items",
    });
    const four = Array.from({ length: 4 }, () => ({ kind: "top", name: "a", image: png }));
    expect(validateRequest({ person: jpg, items: four }, 3)).toEqual({
      ok: false,
      error: "too_many_items",
    });
    expect(
      validateRequest({ person: jpg, items: [{ kind: "belt", name: "a", image: png }] }, 3),
    ).toEqual({ ok: false, error: "bad_item" });
  });

  it("places the face patch over the AI face, grown for forehead and chin", () => {
    const boxes = faceSwapBoxes(
      { x: 100, y: 100, width: 100, height: 100 },
      { x: 50, y: 60, width: 50, height: 50 },
    )!;
    expect(boxes.to.width).toBeCloseTo(85);
    expect(boxes.to.y).toBeLessThan(60);
    expect(boxes.from.x).toBeCloseTo(65);
  });

  it("skips the face patch when the faces have very different shapes", () => {
    expect(
      faceSwapBoxes(
        { x: 0, y: 0, width: 100, height: 100 },
        { x: 0, y: 0, width: 200, height: 60 },
      ),
    ).toBeNull();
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

describe("packItems", () => {
  const k = (...kinds: string[]) =>
    kinds.map(
      (kind) => ({ kind }) as { kind: "outer" | "top" | "bottom" | "shoes" | "hat" | "set" },
    );
  it("keeps one picture per item when there are enough slots", () => {
    expect(
      packItems(k("top", "bottom", "shoes"), 3).map((g) => g.items.map((i) => i.kind)),
    ).toEqual([["top"], ["bottom"], ["shoes"]]);
  });
  it("puts trousers above shoes in one picture so a four-piece look fits three slots", () => {
    const packed = packItems(k("shoes", "bottom", "top", "outer"), 3);
    expect(packed.map((g) => g.items.map((i) => i.kind))).toEqual([
      ["outer"],
      ["top"],
      ["bottom", "shoes"],
    ]);
    expect(packed[2]!.layout).toBe("column");
  });
  it("also pairs a jacket with the top when needed", () => {
    const packed = packItems(k("outer", "top", "bottom", "shoes", "hat"), 2);
    expect(packed.map((g) => g.items.map((i) => i.kind))).toEqual([
      ["outer", "top"],
      ["bottom", "shoes"],
    ]);
    expect(packed[0]!.layout).toBe("row");
  });
});

describe("prompt with a shared picture", () => {
  it("names both items and their order", () => {
    const prompt = buildPrompt(
      [
        {
          kind: "bottom",
          name: "Joggers",
          parts: [
            { kind: "bottom", name: "Joggers" },
            { kind: "shoes", name: "Sneakers" },
          ],
          layout: "column",
        },
      ],
      0,
    );
    expect(prompt).toContain("2 separate items shown together, from top to bottom");
    expect(prompt).toContain('("Joggers"); then a pair of shoes, worn on the feet ("Sneakers")');
  });
  it("accepts parts in a request and rejects bad ones", () => {
    const img = "data:image/png;base64,AAAA";
    const ok = validateRequest(
      {
        person: img,
        items: [
          {
            kind: "bottom",
            name: "J",
            image: img,
            parts: [
              { kind: "bottom", name: "J" },
              { kind: "shoes", name: "S" },
            ],
            layout: "column",
          },
        ],
      },
      3,
    );
    expect(ok.ok).toBe(true);
    const bad = validateRequest(
      {
        person: img,
        items: [{ kind: "bottom", name: "J", image: img, parts: [{ kind: "nope", name: "J" }] }],
      },
      3,
    );
    expect(bad.ok).toBe(false);
  });
});

describe("head stays the shopper's own", () => {
  const photo = { width: 1000, height: 2000 };
  const result = { width: 500, height: 1000 };
  const face = { x: 450, y: 200, width: 100, height: 120 };
  it("lines the AI body up under the real head when the AI moved it a little", () => {
    const place = alignResult(face, { x: 230, y: 105, width: 50, height: 60 }, photo, result);
    expect(place.scale).toBeCloseTo(2);
    expect(place.x).toBeCloseTo(-10);
    expect(place.y).toBeCloseTo(-10);
  });
  it("just stretches the AI picture when its face is missing or far off", () => {
    expect(alignResult(face, null, photo, result)).toEqual({ scale: 2, x: 0, y: 0 });
    expect(alignResult(face, { x: 20, y: 700, width: 50, height: 60 }, photo, result)).toEqual({
      scale: 2,
      x: 0,
      y: 0,
    });
  });
  it("covers hair above the face and stops near the chin", () => {
    const o = headOval(face);
    expect(o.cy - o.ry).toBeCloseTo(110);
    expect(o.cy + o.ry).toBeCloseTo(334.4);
  });
});

describe("try-on: bags and full length", () => {
  it("fits a five-piece look with a bag into three pictures", () => {
    const look = [
      { kind: "outer" as const },
      { kind: "top" as const },
      { kind: "bottom" as const },
      { kind: "shoes" as const },
      { kind: "bag" as const },
    ];
    const groups = packItems(look, 3);
    expect(groups).toHaveLength(3);
    expect(groups.flatMap((g) => g.items.map((i) => i.kind)).sort()).toEqual(
      ["bag", "bottom", "outer", "shoes", "top"].sort(),
    );
  });

  it("asks for the whole body with the shoes and describes the bag", () => {
    const prompt = buildPrompt([{ kind: "bag", name: "Ryukzak" }], 0);
    expect(prompt).toMatch(/down to the feet/);
    expect(prompt).toMatch(/Nothing may be cut off/);
    expect(prompt).toMatch(/bag or backpack/);
  });
});

describe("try-on on the shop's mannequin", () => {
  const img = "data:image/jpeg;base64,AAAA";
  it("keeps the mannequin faceless and shows it head to base", () => {
    const prompt = buildPrompt([{ kind: "top", name: "Hoodie" }], 0, "mannequin");
    expect(prompt).toMatch(/faceless male display mannequin/);
    expect(prompt).toMatch(/Do not add a face/);
    expect(prompt).toMatch(/down to the base/);
    expect(prompt).not.toMatch(/photo of a real person/);
  });
  it("passes the mannequin choice through and treats anything else as a photo", () => {
    const items = [{ kind: "top", name: "a", image: img }];
    const m = validateRequest({ person: img, subject: "mannequin", items }, 3);
    expect(m.ok && m.value.subject).toBe("mannequin");
    const p = validateRequest({ person: img, subject: "robot", items }, 3);
    expect(p.ok && p.value.subject).toBe("person");
  });
});
