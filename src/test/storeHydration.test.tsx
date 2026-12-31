import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// The catalog request needs the network; these tests only check browser-saved data.
vi.mock("@/lib/db", () => ({
  fetchCatalog: () => new Promise(() => undefined),
  fetchQuantityTiers: () => new Promise(() => undefined),
}));

import { getState, loadPersisted, useStore } from "@/lib/store";

function FavCount() {
  const n = useStore((s) => s.favorites.length);
  return <span>{n}</span>;
}

describe("store and hydration", () => {
  it("keeps the server snapshot empty after saved data is loaded", () => {
    localStorage.setItem("nova-store-v1", JSON.stringify({ favorites: ["a", "b"], locale: "ru" }));
    loadPersisted();
    // The browser state has the saved favourites...
    expect(getState().favorites).toEqual(["a", "b"]);
    expect(getState().locale).toBe("ru");
    // ...but what React compares against the server HTML must stay as the server rendered it.
    expect(renderToString(<FavCount />)).toBe("<span>0</span>");
  });
});
