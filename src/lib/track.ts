import { supabase } from "@/integrations/supabase/client";

/**
 * Anonymous counters for the shop's trial report: product page views and how often a product was shown
 * inside a suggested look. Each product counts once per browser per day for each kind, so a reload or a
 * swipe back and forth does not inflate the numbers. Sent in small batches; a failure is ignored.
 */

const SEEN_KEY = "nuqta.track.seen";
const isUuid = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

type Kind = "v" | "l";
const queue: Record<Kind, Set<string>> = { v: new Set(), l: new Set() };
let timer: ReturnType<typeof setTimeout> | null = null;

function seenToday(): { day: string; ids: string[] } {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null") as {
      day: string;
      ids: string[];
    } | null;
    if (raw && raw.day === day && Array.isArray(raw.ids)) return raw;
  } catch {
    // a broken value just starts a new day
  }
  return { day, ids: [] };
}

/** True the first time today; remembers the pair so later calls return false. */
export function firstToday(kind: Kind, id: string): boolean {
  if (typeof window === "undefined") return false;
  const s = seenToday();
  const key = `${kind}:${id}`;
  if (s.ids.includes(key)) return false;
  s.ids.push(key);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify({ day: s.day, ids: s.ids.slice(-2000) }));
  } catch {
    // private mode: still count once per page load
  }
  return true;
}

function flush() {
  timer = null;
  const views = [...queue.v].slice(0, 20);
  const looks = [...queue.l].slice(0, 40);
  views.forEach((id) => queue.v.delete(id));
  looks.forEach((id) => queue.l.delete(id));
  if (!views.length && !looks.length) return;
  void supabase.rpc("track_product_events", { _views: views, _looks: looks }).then(
    () => undefined,
    () => undefined,
  );
  if (queue.v.size || queue.l.size) schedule();
}

function schedule() {
  if (!timer) timer = setTimeout(flush, 2000);
}

function add(kind: Kind, ids: string[]) {
  for (const id of ids) if (isUuid(id) && firstToday(kind, id)) queue[kind].add(id);
  if (queue.v.size || queue.l.size) schedule();
}

export const trackProductView = (id: string) => add("v", [id]);
export const trackLookShown = (ids: string[]) => add("l", ids);
