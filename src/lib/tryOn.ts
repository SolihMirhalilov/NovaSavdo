/**
 * AI try-on: the shopper's own photo dressed in the look's clothes.
 * Pure helpers shared by the browser and the /api/try-on route (no secrets here).
 */

export type TryOnKind = "hat" | "outer" | "top" | "set" | "bottom" | "shoes";

export interface TryOnItem {
  kind: TryOnKind;
  /** Product name, only used to describe the item to the model. */
  name: string;
  /** PNG or JPEG as a data: URL. */
  image: string;
}

export interface TryOnRequest {
  /** The shopper's photo as a JPEG data: URL. */
  person: string;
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

const KIND_ORDER: TryOnKind[] = ["set", "outer", "top", "bottom", "shoes", "hat"];

/** The order items go to the model, most important first, cut to the provider's limit. */
export function pickItems<T extends { kind: TryOnKind }>(items: T[], maxItems: number): T[] {
  return [...items]
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
    .slice(0, Math.max(0, maxItems));
}

const KIND_WORDS: Record<TryOnKind, string> = {
  hat: "a hat or cap, worn on the head",
  outer: "an outer layer (jacket, coat or cardigan), worn open or closed over the top",
  top: "a top (shirt, T-shirt or sweater)",
  set: "a matching set, top and bottom together",
  bottom: "trousers or a skirt",
  shoes: "a pair of shoes",
};

/**
 * The instruction for the model. Images are numbered from `firstIndex`: the person first, then each item.
 * Gemini counts images from 1 in plain words; Workers AI FLUX.2 names them input image 0, 1, 2...
 */
export function buildPrompt(items: Pick<TryOnItem, "kind" | "name">[], firstIndex: 0 | 1): string {
  const n = (i: number) => i + firstIndex;
  const lines = items.map((item, i) => `- Image ${n(i + 1)}: ${KIND_WORDS[item.kind]} ("${item.name.replace(/["\n]/g, " ").slice(0, 80)}").`);
  return [
    `Image ${n(0)} is a photo of a real person. The other images are clothing items from an online shop, shown on their own:`,
    ...lines,
    "Dress the person from the first image in exactly these clothing items, replacing what they wear in those places. Keep each item's exact colour, fabric, pattern, print, logo and cut.",
    "Do not change the person: keep the same face, facial features, expression, skin tone, hair, body shape, height and pose.",
    "Keep the same background, lighting, camera angle and framing as the first image, with the person the same size and in the same place.",
    "Output one photorealistic photo. No text, no extra people, no collage.",
  ].join("\n");
}

const DATA_URL = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/;

export function parseDataUrl(value: unknown): { mime: string; base64: string } | null {
  if (typeof value !== "string") return null;
  const match = DATA_URL.exec(value);
  return match ? { mime: match[1]!, base64: match[2]! } : null;
}

const KINDS = new Set<TryOnKind>(KIND_ORDER);

/** Checks a request body; returns an error code instead of throwing so the route can answer 400. */
export function validateRequest(body: unknown, maxItems: number): { ok: true; value: TryOnRequest } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "bad_body" };
  const { person, items } = body as Partial<TryOnRequest>;
  if (!parseDataUrl(person)) return { ok: false, error: "bad_person" };
  if (!Array.isArray(items) || !items.length) return { ok: false, error: "no_items" };
  if (items.length > maxItems) return { ok: false, error: "too_many_items" };
  for (const item of items) {
    if (!item || !KINDS.has(item.kind) || typeof item.name !== "string" || !parseDataUrl(item.image)) return { ok: false, error: "bad_item" };
  }
  const aspect = (body as Partial<TryOnRequest>).aspect;
  const cleanAspect = typeof aspect === "number" && Number.isFinite(aspect) && aspect > 0 ? aspect : undefined;
  return { ok: true, value: { person: person!, items, aspect: cleanAspect } };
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
export function faceSwapBoxes(source: Box, target: Box, grow = 0.35): { from: Box; to: Box } | null {
  if (source.width <= 0 || target.width <= 0) return null;
  const ratio = (target.width / target.height) / (source.width / source.height);
  if (ratio < 0.6 || ratio > 1.6) return null;
  const expand = (box: Box): Box => {
    const dx = box.width * grow;
    const dyTop = box.height * (grow + 0.15);
    const dyBottom = box.height * grow * 0.6;
    return { x: box.x - dx, y: box.y - dyTop, width: box.width + 2 * dx, height: box.height + dyTop + dyBottom };
  };
  return { from: expand(source), to: expand(target) };
}
