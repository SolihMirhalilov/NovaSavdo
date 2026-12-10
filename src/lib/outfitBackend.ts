import { supabase } from "@/integrations/supabase/client";
import type { OutfitDiscountRule, OutfitSelection } from "./outfit";

export interface OutfitQuoteItem extends OutfitSelection {
  quantity: number;
  originalPrice: number;
  unitPrice: number;
}

export interface OutfitQuote {
  items: OutfitQuoteItem[];
  originalTotal: number;
  total: number;
  savings: number;
  ruleId: string | null;
  discountPercentage: number;
}

export async function fetchOutfitRules(): Promise<OutfitDiscountRule[]> {
  const { data, error } = await supabase
    .from("outfit_discount_rules")
    .select("*")
    .order("discount_percentage")
    .order("priority", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((rule) => ({
    id: rule.id,
    name: rule.name,
    discountPercentage: rule.discount_percentage,
    requiredCategories: rule.required_categories,
    requiredProductIds: rule.required_product_ids,
    additionalCategories: rule.additional_categories,
    minimumQuantity: rule.minimum_quantity,
    scope: rule.discount_scope,
    priority: rule.priority,
    startDate: rule.starts_at,
    endDate: rule.ends_at,
    isActive: rule.is_active,
  }));
}

export async function quoteOutfit(items: (OutfitSelection & { quantity: number })[]): Promise<OutfitQuote> {
  const { data, error } = await supabase.rpc("quote_outfit", { _items: items });
  if (error) throw new Error(error.message);
  return data as unknown as OutfitQuote;
}

export interface SavedOutfit {
  id: string;
  name: string;
  items: OutfitSelection[];
  updatedAt: string;
}

export async function listSavedOutfits(): Promise<SavedOutfit[]> {
  const { data, error } = await supabase
    .from("saved_outfits")
    .select("id,name,selected_items,updated_at")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    items: row.selected_items as unknown as OutfitSelection[],
    updatedAt: row.updated_at,
  }));
}

export async function saveOutfit(name: string, items: OutfitSelection[], composition: unknown): Promise<void> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error("Войдите в аккаунт, чтобы сохранить образ");
  const { error } = await supabase.from("saved_outfits").insert({
    user_id: auth.user.id,
    name,
    selected_items: items,
    composition_data: composition,
  });
  if (error) throw new Error(error.message);
}

export async function deleteSavedOutfit(id: string): Promise<void> {
  const { error } = await supabase.from("saved_outfits").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
