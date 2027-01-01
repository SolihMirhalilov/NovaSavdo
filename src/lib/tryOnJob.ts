import { useSyncExternalStore } from "react";
import type { TryOnConfig, TryOnItem, TryOnKind } from "./tryOn";
import {
  addRoomBelow,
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
  | { status: "running"; aspect: number; startedAt: number }
  | { status: "done"; aspect: number; image: string; faceKept: boolean; seen: boolean }
  | { status: "error"; aspect: number; error: string };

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

/** Starts a try-on and returns at once; the result arrives through useTryOnJob. */
export async function startTryOn(
  file: File,
  slots: TryOnSlot[],
  config: TryOnConfig,
): Promise<void> {
  const id = ++runId;
  set({ status: "running", aspect: 0.75, startedAt: Date.now() });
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
    set({ status: "running", aspect, startedAt: Date.now() });
    const items: TryOnItem[] = await Promise.all(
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
    const response = await fetch("/api/try-on", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ person, items, aspect }),
    });
    const data = (await response.json().catch(() => ({}))) as { image?: string; error?: string };
    if (!response.ok || !data.image) throw new Error(data.error || "ai_failed");
    // If putting the real head back fails in this browser, still show the picture, with the warning.
    const { image, kept } = await keepOwnFace(sharp, data.image).catch(() => ({
      image: data.image!,
      kept: false,
    }));
    if (id !== runId) return;
    set({ status: "done", aspect, image, faceKept: kept, seen: false });
  } catch (e) {
    if (id !== runId) return;
    set({ status: "error", aspect, error: e instanceof Error ? e.message : "ai_failed" });
  }
}
