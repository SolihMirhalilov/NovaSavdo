import { useSyncExternalStore } from "react";
import type { TryOnConfig, TryOnItem, TryOnKind, TryOnSubject } from "./tryOn";
import {
  addRoomBelow,
  garmentToDataUrl,
  garmentsToDataUrl,
  keepOwnFace,
  photoToDataUrl,
  roomForFeet,
} from "./tryOnBrowser";

/**
 * One AI try-on running in the background. It lives outside any component, so the shopper can close
 * the window, scroll or open other pages while it works; the page shows a placeholder where the
 * picture will appear, and the picture fades in when it's ready.
 */
export type TryOnJob =
  | { status: "idle" }
  | { status: "running"; subject: TryOnSubject; aspect: number; startedAt: number }
  | {
      status: "done";
      subject: TryOnSubject;
      aspect: number;
      image: string;
      faceKept: boolean;
      seen: boolean;
    }
  | { status: "error"; subject: TryOnSubject; aspect: number; error: string };

/** The shop's black display mannequin (1512x2688 original, served at 576x1024). */
export const MANNEQUIN_SRC = "/tryon/maneken.jpg";
export const MANNEQUIN_THUMB = "/tryon/maneken-small.jpg";
const MANNEQUIN_ASPECT = 576 / 1024;

/** What the look goes on: a photo the shopper picked, or the mannequin. */
export type TryOnSource = { kind: "photo"; file: File } | { kind: "mannequin" };

// The same look on the mannequin always gives the same kind of picture, so it is made once per visit.
const mannequinCache = new Map<string, string>();

export interface TryOnGarment {
  kind: TryOnKind;
  name: string;
  src: string;
}

/** One picture sent to the AI: a single item, or two that share a picture (see packItems). */
export interface TryOnSlot {
  garments: TryOnGarment[];
  layout: "row" | "column";
}

/** Shopper-facing text for the error codes the try-on route answers with (Russian keys for tr()). */
export const TRYON_ERRORS: Record<string, string> = {
  rate_limited: "Слишком много примерок подряд. Попробуйте через 10 минут.",
  too_big: "Фото слишком большое. Попробуйте другое.",
  disabled: "Примерка сейчас недоступна.",
};

let job: TryOnJob = { status: "idle" };
let runId = 0;
const listeners = new Set<() => void>();

function set(next: TryOnJob) {
  job = next;
  listeners.forEach((listener) => listener());
}

export function getTryOnJob(): TryOnJob {
  return job;
}

export function subscribeTryOnJob(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const idle: TryOnJob = { status: "idle" };
export function useTryOnJob(): TryOnJob {
  return useSyncExternalStore(subscribeTryOnJob, getTryOnJob, () => idle);
}

/** The shopper has looked at the finished picture, so the little "ready" badge can go. */
export function markTryOnSeen(): void {
  if (job.status === "done" && !job.seen) set({ ...job, seen: true });
}

export function clearTryOn(): void {
  runId++;
  set({ status: "idle" });
}

function aspectOf(url: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img.naturalWidth / Math.max(1, img.naturalHeight));
    img.onerror = () => resolve(0.75);
    img.src = url;
  });
}

function slotsKey(slots: TryOnSlot[]): string {
  return JSON.stringify(slots.map((s) => [s.layout, s.garments.map((g) => [g.kind, g.src])]));
}

async function garmentItems(slots: TryOnSlot[], config: TryOnConfig): Promise<TryOnItem[]> {
  return Promise.all(
    slots.map(async ({ garments, layout }) => ({
      kind: garments[0]!.kind,
      name: garments[0]!.name,
      image: await garmentsToDataUrl(
        garments.map((g) => g.src),
        layout,
        config.maxSide,
      ),
      ...(garments.length > 1
        ? { parts: garments.map((g) => ({ kind: g.kind, name: g.name })), layout }
        : {}),
    })),
  );
}

async function askAi(body: {
  person: string;
  subject: TryOnSubject;
  items: TryOnItem[];
  aspect: number;
}): Promise<string> {
  const response = await fetch("/api/try-on", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as { image?: string; error?: string };
  if (!response.ok || !data.image) throw new Error(data.error || "ai_failed");
  return data.image;
}

/** Starts a try-on and returns at once; the result arrives through useTryOnJob. */
export async function startTryOn(
  source: TryOnSource,
  slots: TryOnSlot[],
  config: TryOnConfig,
): Promise<void> {
  const id = ++runId;
  if (source.kind === "mannequin") return runMannequin(id, slots, config);
  const file = source.file;
  const subject: TryOnSubject = "person";
  set({ status: "running", subject, aspect: 0.75, startedAt: Date.now() });
  let aspect = 0.75;
  try {
    // A small copy goes to the AI; a sharper one stays in the browser for putting the face back.
    const [small, sharpPhoto] = await Promise.all([
      photoToDataUrl(file, config.maxSide),
      photoToDataUrl(file, 1600),
    ]);
    // A photo cut off above the feet gets an empty band below, so the AI has room to draw the shoes.
    const room = await roomForFeet(sharpPhoto).catch(() => 0);
    const [person, sharp] = await Promise.all([
      addRoomBelow(small, room),
      addRoomBelow(sharpPhoto, room),
    ]);
    aspect = await aspectOf(person);
    if (id !== runId) return;
    set({ status: "running", subject, aspect, startedAt: Date.now() });
    const items = await garmentItems(slots, config);
    const ai = await askAi({ person, subject, items, aspect });
    // If putting the real head back fails in this browser, still show the picture, with the warning.
    const { image, kept } = await keepOwnFace(sharp, ai).catch(() => ({
      image: ai,
      kept: false,
    }));
    if (id !== runId) return;
    set({ status: "done", subject, aspect, image, faceKept: kept, seen: false });
  } catch (e) {
    if (id !== runId) return;
    set({ status: "error", subject, aspect, error: e instanceof Error ? e.message : "ai_failed" });
  }
}

/** The look on the shop's mannequin: no photo from the shopper, no face to keep, full length already. */
async function runMannequin(id: number, slots: TryOnSlot[], config: TryOnConfig): Promise<void> {
  const subject: TryOnSubject = "mannequin";
  const aspect = MANNEQUIN_ASPECT;
  const key = slotsKey(slots);
  const cached = mannequinCache.get(key);
  if (cached) {
    set({ status: "done", subject, aspect, image: cached, faceKept: true, seen: false });
    return;
  }
  set({ status: "running", subject, aspect, startedAt: Date.now() });
  try {
    const [person, items] = await Promise.all([
      garmentToDataUrl(MANNEQUIN_SRC, config.maxSide),
      garmentItems(slots, config),
    ]);
    const image = await askAi({ person, subject, items, aspect });
    mannequinCache.set(key, image);
    if (id !== runId) return;
    set({ status: "done", subject, aspect, image, faceKept: true, seen: false });
  } catch (e) {
    if (id !== runId) return;
    set({ status: "error", subject, aspect, error: e instanceof Error ? e.message : "ai_failed" });
  }
}
