import { useSyncExternalStore } from "react";
import { seedState } from "./seed";
import type { StoreState } from "./types";

/**
 * Local data layer (phase 1). All reads/writes go through this store and the
 * functions in services.ts, so swapping to a remote backend only touches services.
 */
const KEY = "nova-store-v1";
let state: StoreState = seedState;
let loaded = false;
const listeners = new Set<() => void>();

export function loadPersisted() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...seedState, ...JSON.parse(raw) };
  } catch { /* ignore corrupt storage */ }
  listeners.forEach((l) => l());
}

export function getState() { return state; }
export function setState(updater: (s: StoreState) => Partial<StoreState>) {
  state = { ...state, ...updater(state) };
  if (typeof window !== "undefined") localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

export function useStore<T>(selector: (s: StoreState) => T): T {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => selector(state),
    () => selector(seedState),
  );
}
