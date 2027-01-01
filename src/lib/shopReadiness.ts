import { supabase } from "@/integrations/supabase/client";

/** What a shop has filled in, from the database (its members and the admin can read it). */
export interface Readiness {
  seller_id: string;
  products: number;
  active_products: number;
  with_photo: number;
  in_stock: number;
  has_logo: boolean;
  has_description: boolean;
  has_phone: boolean;
  telegram_linked: boolean;
}

export interface ReadinessItem {
  /** Russian source text for tr(); the admin shows it as is. */
  label: string;
  done: boolean;
  /** Where the seller fixes it. */
  to: "/seller/profile" | "/seller/products";
  /** Recommended, but the shop can be published without it. */
  optional?: boolean;
}

/** The checklist a shop goes through before Nuqta publishes it. */
export function readinessItems(r: Readiness): ReadinessItem[] {
  return [
    { label: "Логотип", done: r.has_logo, to: "/seller/profile" },
    { label: "Описание магазина (от 20 знаков)", done: r.has_description, to: "/seller/profile" },
    { label: "Телефон для связи", done: r.has_phone, to: "/seller/profile" },
    {
      label: "Хотя бы один товар с фото и в наличии",
      done: r.in_stock > 0 && r.with_photo > 0,
      to: "/seller/products",
    },
    { label: "Группа Telegram для заказов", done: r.telegram_linked, to: "/seller/profile", optional: true },
  ];
}

/** Required items done, out of all required ones. */
export function readinessScore(r: Readiness): { done: number; total: number; ready: boolean } {
  const req = readinessItems(r).filter((i) => !i.optional);
  const done = req.filter((i) => i.done).length;
  return { done, total: req.length, ready: done === req.length };
}

/** Readiness of several shops by id; [] when the database doesn't have the function yet. */
export async function fetchReadiness(ids: string[]): Promise<Record<string, Readiness>> {
  if (!ids.length) return {};
  const { data, error } = await supabase.rpc("shop_readiness", { _sellers: ids });
  if (error || !data) return {};
  return Object.fromEntries(data.map((r) => [r.seller_id, r]));
}
