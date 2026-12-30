import { createContext, useContext, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Seller = Database["public"]["Tables"]["sellers"]["Row"];
export type SellerOrder = Database["public"]["Tables"]["seller_orders"]["Row"];

/** Statuses of one shop's part of an order. The seller sets the first four; "cancelled" follows the whole order. */
export const PART_STATUSES = ["new", "confirmed", "handed_over", "rejected", "cancelled"] as const;
export type PartStatus = (typeof PART_STATUSES)[number];
export const PART_STATUS_LABEL: Record<PartStatus, string> = {
  new: "Новый",
  confirmed: "Подтверждён",
  handed_over: "Передан на склад",
  rejected: "Нет в наличии",
  cancelled: "Отменён",
};
export const PART_STATUS_CLASS: Record<PartStatus, string> = {
  new: "bg-primary/10 text-primary",
  confirmed: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  handed_over: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};
export const partLabel = (s: string) => PART_STATUS_LABEL[s as PartStatus] ?? s;
export const partClass = (s: string) => PART_STATUS_CLASS[s as PartStatus] ?? "bg-muted";

/** Readable text for errors raised by the seller functions in db/sellers.sql. */
export function sellerError(message: string): string {
  if (message.includes("account_not_found"))
    return "Аккаунт с такой почтой не найден. Пусть продавец сначала зарегистрируется на сайте.";
  if (message.includes("part_cancelled")) return "Заказ отменён, статус менять нельзя.";
  if (message.includes("part_not_found")) return "Часть заказа не найдена.";
  if (message.includes("stock_by_size"))
    return "Остаток этого товара ведётся по размерам: измените его на странице «Склад».";
  if (message.includes("invalid_quantity")) return "Остаток должен быть от 0 до 100 000.";
  if (message.includes("seller_not_found")) return "Продавец не найден.";
  if (message.includes("sellers_slug_key")) return "Такой адрес магазина уже занят.";
  if (message.includes("sellers_sku_prefix_key")) return "Такой префикс артикула уже занят.";
  if (message.includes("forbidden") || message.includes("row-level security"))
    return "Нет доступа.";
  return message;
}

/** The shops linked to the signed-in account (read through seller_members, never from client storage). */
export function useSellerAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const load = async (s: Session | null) => {
      setSession(s);
      if (!s) {
        setSellers([]);
        setLoading(false);
        return;
      }
      const m = await supabase.from("seller_members").select("seller_id").eq("user_id", s.user.id);
      const ids = (m.data ?? []).map((r) => r.seller_id);
      const r = ids.length
        ? await supabase.from("sellers").select("*").in("id", ids).order("name")
        : { data: [] as Seller[] };
      setSellers(r.data ?? []);
      setLoading(false);
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (
        event === "SIGNED_IN" ||
        event === "SIGNED_OUT" ||
        event === "INITIAL_SESSION" ||
        event === "USER_UPDATED"
      )
        void load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [version]);
  return { session, sellers, loading, reload: () => setVersion((v) => v + 1) };
}

/** Next free article for a shop: PREFIX-0001, PREFIX-0002… (the seller can still type their own). */
export async function nextSellerSku(seller: Pick<Seller, "id" | "sku_prefix">): Promise<string> {
  const r = await supabase
    .from("products")
    .select("sku")
    .eq("seller_id", seller.id)
    .ilike("sku", `${seller.sku_prefix}-%`);
  const max = (r.data ?? []).reduce((m, p) => {
    const n = Number(p.sku.slice(seller.sku_prefix.length + 1));
    return Number.isInteger(n) && n > m ? n : m;
  }, 0);
  return `${seller.sku_prefix}-${String(max + 1).padStart(4, "0")}`;
}

/** The shop the seller cabinet is working on (an account may run more than one). */
export const SellerContext = createContext<{ seller: Seller; reload: () => void } | null>(null);
export function useCurrentSeller() {
  const v = useContext(SellerContext);
  if (!v) throw new Error("useCurrentSeller outside the seller cabinet");
  return v;
}

export type SellerPayout = Database["public"]["Tables"]["seller_payouts"]["Row"];
export type SellerBalance = Database["public"]["Functions"]["seller_balances"]["Returns"][number];

/** The commission a shop pays on new orders today, in words. Old orders keep the rate they were placed with. */
export function commissionLabel(
  s: Pick<Seller, "is_own" | "commission_percent" | "commission_free_until">,
  today: string = new Date().toISOString().slice(0, 10),
): string {
  if (s.is_own) return "свой магазин, без комиссии";
  if (s.commission_free_until && s.commission_free_until >= today)
    return `0% до ${s.commission_free_until}, потом ${Number(s.commission_percent)}%`;
  return `${Number(s.commission_percent)}%`;
}

/** A payout amount typed by the admin: whole sum, spaces allowed. Null when it is not a positive number. */
export function parsePayoutAmount(text: string): number | null {
  const n = Number(text.replace(/[\s\u00a0]/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0 || n > 10_000_000_000) return null;
  return Math.round(n);
}
