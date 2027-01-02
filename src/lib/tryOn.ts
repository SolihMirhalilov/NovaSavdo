/**
 * AI try-on: the shopper's own photo dressed in the look's clothes.
 * Pure helpers shared by the browser and the /api/try-on route (no secrets here).
 */

export type TryOnKind = "hat" | "outer" | "top" | "set" | "bottom" | "shoes" | "bag";

export interface TryOnPart {
  kind: TryOnKind;
  name: string;
}

export interface TryOnItem {
  kind: TryOnKind;
  /** Product name, only used to describe the item to the model. */
  name: string;
  /** PNG or JPEG as a data: URL. */
  image: string;
  /**
   * When the model takes fewer pictures than the look has items, two items share one picture:
   * these are the items in it, in order, and how they are laid out.
   */
  parts?: TryOnPart[];
  layout?: "row" | "column";
}

/** Who wears the look: the shopper's own photo, or the shop's black display mannequin. */
export type TryOnSubject = "person" | "mannequin";

export interface TryOnRequest {
  /** The shopper's photo (or the mannequin photo) as a JPEG data: URL. */
  person: string;
  /** "mannequin" when the look goes on the shop's mannequin instead of the shopper's photo. */
  subject?: TryOnSubject;
  items: TryOnItem[];
  /** Width divided by height of the shopper's photo, so the AI picture keeps the same framing. */
  aspect?: number;
}

export type TryOnProvider = "gemini" | "workers-ai";

export interface TryOnConfig {
  enabled: boolean;
  provider: TryOnProvider | null;
  /** Longest side, in pixels, the browser should shrink every image to before sending. */
  maxSide: number;
  /** How many clothing images one try-on can take. */
  maxItems: number;
}

export const PROVIDER_LIMITS: Record<TryOnProvider, { maxSide: number; maxItems: number }> = {
  gemini: { maxSide: 1024, maxItems: 5 },
  // Workers AI FLUX.2 takes at most 4 images (person + 3 items), each under 512x512.
  "workers-ai": { maxSide: 511, maxItems: 3 },
};

/** Biggest request body the route accepts. */
export const MAX_BODY_BYTES = 8 * 1024 * 1024;

const KIND_ORDER: TryOnKind[] = ["set", "outer", "top", "bottom", "shoes", "bag", "hat"];

/** The order items go to the model, most important first, cut to the provider's limit. */
export function pickItems<T extends { kind: TryOnKind }>(items: T[], maxItems: number): T[] {
  return [...items]
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
    .slice(0, Math.max(0, maxItems));
}

// Which items sit well together in one picture when the model has too few slots, best first.
const PAIRS: [TryOnKind, TryOnKind, "row" | "column"][] = [
  ["bottom", "shoes", "column"],
  ["set", "shoes", "column"],
  ["outer", "top", "row"],
  ["top", "hat", "column"],
  ["outer", "hat", "column"],
  ["hat", "bag", "column"],
];

/**
 * Fits the look into the model's picture slots without leaving anything out: items go most important first,
 * and when there are more items than slots, natural pairs share a picture (trousers above shoes, a jacket
 * beside the top). Only if that is still too many is the least important item dropped.
 */
export function packItems<T extends { kind: TryOnKind }>(
  items: T[],
  slots: number,
): { items: T[]; layout: "row" | "column" }[] {
  const sorted = [...items].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  let groups: { items: T[]; layout: "row" | "column" }[] = sorted.map((item) => ({
    items: [item],
    layout: "column",
  }));
  while (groups.length > Math.max(0, slots)) {
    let merged = false;
    for (const [a, b, layout] of PAIRS) {
      const i = groups.findIndex((g) => g.items.length === 1 && g.items[0]!.kind === a);
      const j = groups.findIndex((g) => g.items.length === 1 && g.items[0]!.kind === b);
      if (i >= 0 && j >= 0) {
        groups[i] = { items: [groups[i]!.items[0]!, groups[j]!.items[0]!], layout };
        groups = groups.filter((_, k) => k !== j);
        merged = true;
        break;
      }
    }
    if (!merged) groups = groups.slice(0, Math.max(0, slots));
  }
  return groups;
}

const KIND_WORDS: Record<TryOnKind, string> = {
  hat: "a hat or cap, worn on the head",
  outer: "an outer layer (jacket, coat or cardigan), worn open or closed over the top",
  top: "a top (shirt, T-shirt or sweater)",
  set: "a matching set, top and bottom together",
  bottom: "trousers or a skirt",
  shoes: "a pair of shoes, worn on the feet",
  bag: "a bag or backpack, carried in one hand or on the shoulder",
};

/**
 * The instruction for the model. Images are numbered from `firstIndex`: the person first, then each item.
 * Gemini counts images from 1 in plain words; Workers AI FLUX.2 names them input image 0, 1, 2...
 */
export function buildPrompt(
  items: Pick<TryOnItem, "kind" | "name" | "parts" | "layout">[],
  firstIndex: 0 | 1,
  subject: TryOnSubject = "person",
): string {
  const n = (i: number) => i + firstIndex;
  const word = (part: TryOnPart) =>
    `${KIND_WORDS[part.kind]} ("${part.name.replace(/["\n]/g, " ").slice(0, 80)}")`;
  const lines = items.map((item, i) =>
    item.parts && item.parts.length > 1
      ? `- Image ${n(i + 1)}: ${item.parts.length} separate items shown together, ${item.layout === "row" ? "side by side, left to right" : "from top to bottom"}: ${item.parts.map(word).join("; then ")}. Use every one of them.`
      : `- Image ${n(i + 1)}: ${word(item)}.`,
  );
  if (subject === "mannequin")
    return [
      `Image ${n(0)} is a studio photo of a matte black, faceless male display mannequin standing straight on a flat black base in front of a plain light grey wall. The other images are clothing items from an online shop, shown on their own:`,
      ...lines,
      "Dress the mannequin from the first image in exactly these clothing items, like a shop window display. Keep each item's exact colour, fabric, pattern, print, logo and cut, worn the natural way with a realistic fit and folds.",
      "Keep the mannequin itself unchanged: the same smooth matte black faceless head, the same black hands, the same straight standing pose facing the camera. Do not add a face, hair, skin or a real person.",
      "Show the whole mannequin from the top of the head down to the base, with the shoes on its feet fully visible. Nothing may be cut off at the edges.",
      "Keep the plain light grey background, the black base, the soft studio lighting and the same camera angle, with the mannequin the same size and in the same place.",
      "Output one photorealistic product photo. No text, no people, no collage.",
    ].join("\n");
  return [
    `Image ${n(0)} is a photo of a real person. The other images are clothing items from an online shop, shown on their own:`,
    ...lines,
    "Dress the person from the first image in exactly these clothing items, replacing what they wear in those places. Keep each item's exact colour, fabric, pattern, print, logo and cut.",
    "Do not touch the head: leave the face, facial features, expression, skin, hair and head position exactly as in the first image, pixel for pixel. Only the clothes change. Keep the same body shape, height and pose.",
    "Show the whole person from the top of the head down to the feet, with the shoes fully visible on the floor. Nothing may be cut off at the edges.",
    "If the bottom of the first image is a plain empty band, it is free space: continue the floor and background there and draw the legs down to the feet in the shoes.",
    "Keep the same background, lighting and camera angle as the first image, with the head the same size and in the same place.",
    "Output one photorealistic photo. No text, no extra people, no collage.",
  ].join("\n");
}

/**
 * Where to draw the AI picture over the shopper's own photo so that the AI body sits under the shopper's
 * real head. Returns a scale and offset in photo pixels. When the AI's face can't be found, or sits in a
 * very different place or size, the AI picture is simply stretched over the photo, since it keeps the
 * photo's shape.
 */
export function alignResult(
  source: Box,
  target: Box | null,
  photo: { width: number; height: number },
  result: { width: number; height: number },
): { scale: number; x: number; y: number } {
  const stretch = photo.width / result.width;
  const plain = { scale: stretch, x: 0, y: (photo.height - result.height * stretch) / 2 };
  if (!target || target.width <= 0) return plain;
  const scale = source.width / target.width;
  if (scale < stretch * 0.8 || scale > stretch * 1.25) return plain;
  const x = source.x + source.width / 2 - (target.x + target.width / 2) * scale;
  const y = source.y + source.height / 2 - (target.y + target.height / 2) * scale;
  if (Math.abs(x) > photo.width * 0.15 || Math.abs(y) > photo.height * 0.15) return plain;
  return { scale, x, y };
}

/** The shopper's head (hair, face, chin) as an oval in photo pixels, from the face box. */
export function headOval(face: Box): { cx: number; cy: number; rx: number; ry: number } {
  const top = face.y - face.height * 0.75;
  const bottom = face.y + face.height * 1.12;
  return {
    cx: face.x + face.width / 2,
    cy: (top + bottom) / 2,
    rx: face.width * 0.95,
    ry: (bottom - top) / 2,
  };
}

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

export function parseDataUrl(value: unknown): { mime: string; base64: string } | null {
  if (typeof value !== "string") return null;
  const match = DATA_URL.exec(value);
  return match ? { mime: match[1]!, base64: match[2]! } : null;
}

const KINDS = new Set<TryOnKind>(KIND_ORDER);

/** Checks a request body; returns an error code instead of throwing so the route can answer 400. */
export function validateRequest(
  body: unknown,
  maxItems: number,
): { ok: true; value: TryOnRequest } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "bad_body" };
  const { person, items } = body as Partial<TryOnRequest>;
  if (!parseDataUrl(person)) return { ok: false, error: "bad_person" };
  if (!Array.isArray(items) || !items.length) return { ok: false, error: "no_items" };
  if (items.length > maxItems) return { ok: false, error: "too_many_items" };
  for (const item of items) {
    if (
      !item ||
      !KINDS.has(item.kind) ||
      typeof item.name !== "string" ||
      !parseDataUrl(item.image)
    )
      return { ok: false, error: "bad_item" };
    if (item.parts !== undefined) {
      const ok =
        Array.isArray(item.parts) &&
        item.parts.length <= 3 &&
        item.parts.every((p) => p && KINDS.has(p.kind) && typeof p.name === "string");
      if (!ok || (item.layout !== undefined && item.layout !== "row" && item.layout !== "column"))
        return { ok: false, error: "bad_item" };
    }
  }
  const aspect = (body as Partial<TryOnRequest>).aspect;
  const cleanAspect =
    typeof aspect === "number" && Number.isFinite(aspect) && aspect > 0 ? aspect : undefined;
  const clean = items.map((item) => ({
    kind: item.kind,
    name: item.name,
    image: item.image,
    ...(item.parts
      ? {
          parts: item.parts.map((p) => ({ kind: p.kind, name: p.name })),
          layout: item.layout ?? "column",
        }
      : {}),
  }));
  const subject: TryOnSubject =
    (body as Partial<TryOnRequest>).subject === "mannequin" ? "mannequin" : "person";
  return { ok: true, value: { person: person!, subject, items: clean, aspect: cleanAspect } };
}

/**
 * The AI picture's size for a photo of this shape: the long side 1024, both sides multiples of 16 and at
 * least 512, so the person stays where they were and the face lines up for pasting back.
 */
export function outputSize(aspect: number | undefined): { width: number; height: number } {
  const a = Math.min(2, Math.max(0.5, aspect && Number.isFinite(aspect) ? aspect : 0.75));
  const snap = (n: number) => Math.max(512, Math.min(1024, Math.round(n / 16) * 16));
  return a <= 1 ? { width: snap(1024 * a), height: 1024 } : { width: 1024, height: snap(1024 / a) };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Where to paste the shopper's own face back onto the AI picture so it never changes:
 * the source box is the face found in their photo, grown a little to take in the forehead and chin;
 * the target is the face the AI drew, grown the same way. Returns null when the two faces are too
 * different in place or size to blend cleanly (then the AI picture is shown as it is).
 */
export function faceSwapBoxes(
  source: Box,
  target: Box,
  grow = 0.35,
): { from: Box; to: Box } | null {
  if (source.width <= 0 || target.width <= 0) return null;
  const ratio = target.width / target.height / (source.width / source.height);
  if (ratio < 0.6 || ratio > 1.6) return null;
  const expand = (box: Box): Box => {
    const dx = box.width * grow;
    const dyTop = box.height * (grow + 0.15);
    const dyBottom = box.height * grow * 0.6;
    return {
      x: box.x - dx,
      y: box.y - dyTop,
      width: box.width + 2 * dx,
      height: box.height + dyTop + dyBottom,
    };
  };
  return { from: expand(source), to: expand(target) };
}
