import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type SupportMessage = Database["public"]["Tables"]["support_messages"]["Row"];
export type SupportThread =
  Database["public"]["Functions"]["admin_support_threads"]["Returns"][number];

/** How often an open chat and the unread badges look for new messages. */
export const CHAT_POLL_MS = 8_000;
export const BADGE_POLL_MS = 30_000;

/** Fired after a chat marks messages read, so the menu badge updates at once. */
export const SUPPORT_READ_EVENT = "support-read";

/** Runs `fn` now and every `ms` while the tab is visible. */
export function usePolling(fn: () => void, ms: number, enabled = true) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      if (typeof document === "undefined" || document.visibilityState === "visible") ref.current();
    };
    tick();
    const id = setInterval(tick, ms);
    const onVisible = () => document.visibilityState === "visible" && ref.current();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [ms, enabled]);
}

/**
 * One shop's conversation with Nuqta. `asAdmin` says which side reads it: the admin reads the
 * seller's messages, a shop member reads the admin's answers. Opening the chat marks them read.
 */
export function useSupportChat(sellerId: string | null, asAdmin: boolean) {
  const [messages, setMessages] = useState<SupportMessage[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback(async () => {
    if (!sellerId) return;
    const r = await supabase
      .from("support_messages")
      .select("*")
      .eq("seller_id", sellerId)
      .order("created_at", { ascending: false })
      .limit(200);
    if (r.error) {
      setError(r.error);
      return;
    }
    setError(null);
    const list = (r.data ?? []).reverse();
    setMessages(list);
    if (list.some((m) => m.from_admin !== asAdmin && !m.read_at)) {
      const mark = await supabase.rpc("support_mark_read", {
        _seller: sellerId,
        _as_admin: asAdmin,
      });
      if (!mark.error) window.dispatchEvent(new Event(SUPPORT_READ_EVENT));
    }
  }, [sellerId, asAdmin]);
  useEffect(() => {
    setMessages(null);
  }, [sellerId]);
  usePolling(() => void load(), CHAT_POLL_MS, !!sellerId);
  return { messages, error, reload: load };
}

/** Unread messages for a menu badge: answers from Nuqta for a shop, or messages from all shops for the admin. */
export function useSupportUnread(opts: {
  sellerId?: string;
  asAdmin?: boolean;
  enabled?: boolean;
}) {
  const { sellerId, asAdmin = false, enabled = true } = opts;
  const [count, setCount] = useState(0);
  const load = useCallback(async () => {
    let q = supabase
      .from("support_messages")
      .select("id", { count: "exact", head: true })
      .is("read_at", null)
      .eq("from_admin", !asAdmin);
    if (sellerId) q = q.eq("seller_id", sellerId);
    const r = await q;
    setCount(r.error ? 0 : (r.count ?? 0));
  }, [sellerId, asAdmin]);
  usePolling(() => void load(), BADGE_POLL_MS, enabled && (asAdmin || !!sellerId));
  useEffect(() => {
    if (!enabled) return;
    const on = () => void load();
    window.addEventListener(SUPPORT_READ_EVENT, on);
    return () => window.removeEventListener(SUPPORT_READ_EVENT, on);
  }, [load, enabled]);
  return count;
}

/** Messages of one day go under one date line. */
export function groupByDay(messages: SupportMessage[], timeZone = "Asia/Tashkent") {
  const out: { day: string; items: SupportMessage[] }[] = [];
  for (const m of messages) {
    const day = new Date(m.created_at).toLocaleDateString("en-CA", { timeZone });
    const last = out[out.length - 1];
    if (last && last.day === day) last.items.push(m);
    else out.push({ day, items: [m] });
  }
  return out;
}

export function timeOf(iso: string, timeZone = "Asia/Tashkent") {
  return new Date(iso).toLocaleTimeString("ru-RU", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  });
}
