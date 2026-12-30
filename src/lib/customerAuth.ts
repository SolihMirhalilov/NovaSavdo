import { isDeliveryStage } from "./orderStages";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { CustomerProfile, Locale, Order, OrderStatus } from "./types";

/**
 * Shopper sign-in with Google (Supabase Auth). Signing in is optional: guests still buy as before.
 * A new Google user gets a profiles row and the 'customer' role from the database trigger
 * handle_new_user, and place_order links orders to auth.uid() by itself.
 */

/** Only paths on this site, so a link can't send the shopper elsewhere after signing in. */
export function safeNext(next: unknown, fallback = "/account"): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

export async function signInWithGoogle(next?: string) {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}${safeNext(next)}`, queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
}

/** The site's Google client (public by design). The same one is set in Supabase > Auth > Google. */
export const GOOGLE_CLIENT_ID = "722838059839-am7gv3o7fmnt7ll19elqncbj7vl733em.apps.googleusercontent.com";

const hex = (bytes: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

/** A one-time nonce: Google gets its SHA-256, Supabase gets the raw value and checks the two match. */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = hex(crypto.getRandomValues(new Uint8Array(16)));
  const hashed = hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw)));
  return { raw, hashed };
}

/** Finish a sign-in from Google's own button: Google gave this page an ID token, Supabase turns it into a session. */
export async function signInWithGoogleIdToken(token: string, nonce: string) {
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce });
  if (error) throw error;
}

export interface GoogleIdApi {
  initialize(config: Record<string, unknown>): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
  cancel(): void;
}

let gisLoading: Promise<GoogleIdApi> | null = null;

/** Loads Google Identity Services once. Rejects if the script is blocked or slow, so the page can fall back. */
export function loadGoogleIdentity(timeoutMs = 8000): Promise<GoogleIdApi> {
  const ready = () => (window as unknown as { google?: { accounts?: { id?: GoogleIdApi } } }).google?.accounts?.id;
  if (ready()) return Promise.resolve(ready()!);
  if (gisLoading) return gisLoading;
  gisLoading = new Promise<GoogleIdApi>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("gis timeout")), timeoutMs);
    const done = () => {
      window.clearTimeout(timer);
      const api = ready();
      if (api) resolve(api); else reject(new Error("gis missing"));
    };
    let script = document.querySelector<HTMLScriptElement>('script[src="https://accounts.google.com/gsi/client"]');
    if (!script) {
      script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", done, { once: true });
    script.addEventListener("error", () => { window.clearTimeout(timer); reject(new Error("gis blocked")); }, { once: true });
  }).catch((e) => { gisLoading = null; throw e; });
  return gisLoading;
}

/** Google's button speaks these languages; Uzbek, Russian and English are all among them. */
export function gisLocale(locale: Locale): string {
  return locale === "uz" ? "uz" : locale === "en" ? "en" : "ru";
}

export async function signOutCustomer() {
  await supabase.auth.signOut();
}

/** The signed-in shopper, or null. `ready` turns true once the browser session has been read. */
export function useCustomer() {
  const [state, setState] = useState<{ user: User | null; ready: boolean }>({ user: null, ready: false });
  useEffect(() => {
    let alive = true;
    // Reading the session also finishes a Google sign-in that just came back to this page.
    void supabase.auth.getSession().then(({ data }) => {
      if (alive) setState({ user: data.session?.user ?? null, ready: true });
    }).catch(() => alive && setState({ user: null, ready: true }));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) setState({ user: session?.user ?? null, ready: true });
    });
    return () => {
      alive = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return state;
}

/** Error text that Supabase puts in the address when a Google sign-in fails or is cancelled. */
export function oauthErrorFromUrl(href: string): string | null {
  try {
    const url = new URL(href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const err = url.searchParams.get("error") ?? hash.get("error");
    if (!err) return null;
    return url.searchParams.get("error_description") ?? hash.get("error_description") ?? err;
  } catch {
    return null;
  }
}

type Meta = { full_name?: unknown; name?: unknown; avatar_url?: unknown; picture?: unknown };

export function customerName(user: Pick<User, "email" | "user_metadata">): string {
  const m = (user.user_metadata ?? {}) as Meta;
  const name = typeof m.full_name === "string" && m.full_name.trim() ? m.full_name : typeof m.name === "string" ? m.name : "";
  return name.trim() || user.email || "";
}

export function customerAvatar(user: Pick<User, "user_metadata">): string | null {
  const m = (user.user_metadata ?? {}) as Meta;
  const url = typeof m.avatar_url === "string" ? m.avatar_url : typeof m.picture === "string" ? m.picture : "";
  return url.startsWith("https://") ? url : null;
}

export interface ServerProfile {
  full_name: string | null;
  phone: string | null;
  address: string | null;
}

/** Fills only the empty fields of the profile on this device, so nothing the shopper typed is lost. */
export function fillProfile(local: CustomerProfile, server: ServerProfile | null, fallbackName: string): CustomerProfile {
  return {
    name: local.name || server?.full_name?.trim() || fallbackName,
    phone: local.phone || server?.phone?.trim() || "",
    address: local.address || server?.address?.trim() || "",
  };
}

export async function loadServerProfile(userId: string): Promise<ServerProfile | null> {
  const { data, error } = await supabase.from("profiles").select("full_name, phone, address").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function saveServerProfile(userId: string, p: CustomerProfile, locale?: Locale) {
  const row = { id: userId, full_name: p.name, phone: p.phone, address: p.address, ...(locale ? { preferred_locale: locale } : {}) };
  const { error } = await supabase.from("profiles").upsert(row);
  if (error) throw new Error(error.message);
}

interface ServerOrderRow {
  id: string;
  number: number | string;
  customer_name: string;
  phone: string;
  address: string | null;
  comment: string | null;
  total: number | string;
  /** Present once db/delivery-fee.sql has run. */
  delivery_fee?: number | string | null;
  status: string;
  cancelled_by?: string | null;
  created_at: string;
  order_items?: { product_id: string | null; name: string; price: number | string; quantity: number; size: string | null; color: string | null; delivery_stage?: string | null; china_departed_at?: string | null }[] | null;
}

export function mapServerOrder(r: ServerOrderRow): Order {
  return {
    id: r.id,
    number: Number(r.number),
    customerName: r.customer_name,
    phone: r.phone,
    address: r.address ?? undefined,
    comment: r.comment ?? undefined,
    total: Number(r.total),
    deliveryFee: r.delivery_fee === null || r.delivery_fee === undefined ? undefined : Number(r.delivery_fee),
    status: r.status as OrderStatus,
    cancelledBy: r.cancelled_by === "customer" || r.cancelled_by === "admin" ? r.cancelled_by : undefined,
    createdAt: r.created_at,
    items: (r.order_items ?? []).map((i) => ({
      productId: i.product_id ?? "",
      name: i.name,
      price: Number(i.price),
      quantity: i.quantity,
      size: i.size ?? undefined,
      color: i.color ?? undefined,
      deliveryStage: isDeliveryStage(i.delivery_stage) ? i.delivery_stage : undefined,
      chinaDepartedAt: i.china_departed_at ?? undefined,
    })),
  };
}

/** Orders placed while signed in, from any device. The filter matters: an admin can read every order. */
export async function fetchMyAccountOrders(userId: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as ServerOrderRow[]).map(mapServerOrder);
}

/** This device's orders plus the account's, once each, newest first; the server's copy wins. */
export function mergeOrders(local: Order[], server: Order[]): Order[] {
  const byId = new Map<string, Order>();
  for (const o of local) byId.set(o.id, o);
  for (const o of server) {
    const mine = byId.get(o.id);
    // Keep the device copy's item details (discounts) but take the server's status.
    // Item stages come from the server too, matched by product, size and colour.
    byId.set(o.id, mine ? { ...mine, status: o.status, cancelledBy: o.cancelledBy, items: mine.items.map((i) => {
      const s = o.items.find((x) => x.productId === i.productId && (x.size ?? "") === (i.size ?? "") && (x.color ?? "") === (i.color ?? ""));
      return s ? { ...i, deliveryStage: s.deliveryStage, chinaDepartedAt: s.chinaDepartedAt } : i;
    }) } : o);
  }
  return [...byId.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export type InAppBrowser = "telegram" | "instagram" | "facebook" | "tiktok" | "other";

/**
 * Google refuses sign-in inside apps' built-in browsers (error "disallowed_useragent"),
 * so the button offers to open the site in Chrome or Safari there. Normal browsers on
 * phones, tablets and computers get null.
 */
export function inAppBrowser(ua: string, w?: { TelegramWebview?: unknown; TelegramWebviewProxy?: unknown }): InAppBrowser | null {
  if (w?.TelegramWebview !== undefined || w?.TelegramWebviewProxy !== undefined || /Telegram/i.test(ua)) return "telegram";
  if (/Instagram/i.test(ua)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS|Messenger/i.test(ua)) return "facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(ua)) return "tiktok";
  if (/\bLine\/|MicroMessenger|; wv\)/i.test(ua)) return "other";
  return null;
}

/** A link that asks the phone to open this page in its real browser, or null where none works. */
export function openInBrowserHref(href: string, ua: string): string | null {
  const url = new URL(href);
  if (/Android/i.test(ua)) return `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url.href)};end`;
  if (/iPhone|iPad|iPod/i.test(ua)) return `x-safari-${url.href}`;
  return null;
}
