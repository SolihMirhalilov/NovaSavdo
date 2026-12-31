import { useSyncExternalStore } from "react";
import { seedState } from "./seed";
import type { StoreState } from "./types";

/**
 * Local data layer (phase 1). All reads/writes go through this store and the
 * functions in services.ts, so swapping to a remote backend only touches services.
 */
const KEY = "nova-store-v1";
const emptyState: StoreState = { ...seedState, categories: [], products: [], widgets: [], locale: "uz" };
let state: StoreState = emptyState;
let loaded = false;
const listeners = new Set<() => void>();

export function loadPersisted() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<StoreState>;
      // Build a new object: writing into `state` in place would also change `emptyState`
      // (they are the same object at this point), and React uses emptyState as the server
      // snapshot while it hydrates the page, which made every shop page fail hydration.
      const next = { ...state } as unknown as Record<string, unknown>;
      for (const k of PERSISTED) if (saved[k] !== undefined) next[k] = saved[k];
      state = next as unknown as StoreState;
    }
  } catch { /* ignore corrupt storage */ }
  listeners.forEach((l) => l());
  void refreshCatalog();
}

/** Catalog data always comes from the database; only shopper-owned data lives in the browser. */
const PERSISTED = ["cart", "favorites", "searchHistory", "profile", "locale", "orders", "mySizes"] as const;
export let catalogStatus: "loading" | "ready" | "error" = "loading";
export async function refreshCatalog() {
  const { fetchCatalog, fetchQuantityTiers } = await import("./db");
  // A retry after a failed load shows as loading again, so pages show their placeholder and not the error.
  if (catalogStatus === "error") { catalogStatus = "loading"; listeners.forEach((l) => l()); }
  try {
    const c = await fetchCatalog(state.locale);
    catalogStatus = "ready";
    setState((s) => ({ categories: c.categories, products: c.products, widgets: c.widgets, settings: c.settings ?? s.settings }));
    void fetchQuantityTiers().then((quantityTiers) => setState(() => ({ quantityTiers }))).catch(() => undefined);
  } catch (e) {
    console.error(e);
    catalogStatus = "error";
    listeners.forEach((l) => l());
  }
}

export function getState() { return state; }
export function setState(updater: (s: StoreState) => Partial<StoreState>) {
  state = { ...state, ...updater(state) };
  if (typeof window !== "undefined") {
    const out: Record<string, unknown> = {};
    for (const k of PERSISTED) out[k] = state[k];
    localStorage.setItem(KEY, JSON.stringify(out));
  }
  listeners.forEach((l) => l());
}

export function useStore<T>(selector: (s: StoreState) => T): T {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => selector(state),
    () => selector(emptyState),
  );
}

export function useCatalogStatus() {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => catalogStatus,
    () => "loading" as const,
  );
}
