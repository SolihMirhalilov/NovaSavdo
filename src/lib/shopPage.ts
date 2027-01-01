import { supabase } from "@/integrations/supabase/client";

/** What the shop page shows about a shop; read from the public sellers table. */
export interface ShopInfo {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  cover?: string;
  description?: string;
  instagram?: string;
  tgChannel?: string;
}

const SLUG = /^[a-z0-9-]{2,40}$/;
export const isShopSlug = (s: unknown): s is string => typeof s === "string" && SLUG.test(s);

let cache: Promise<ShopInfo[]> | null = null;

/** Active shops, once per page load. [] when the sellers table is not there yet. */
export function fetchShops(): Promise<ShopInfo[]> {
  cache ??= (async () => {
    const { data, error } = await supabase
      .from("sellers")
      .select("id, name, slug, logo, status, cover, description, instagram, tg_channel")
      .eq("status", "active");
    if (error) {
      // Before db/seller-signup.sql the profile columns are missing: fall back to the basic ones.
      const basic = await supabase.from("sellers").select("id, name, slug, logo, status").eq("status", "active");
      return (basic.data ?? []).map((s) => ({ id: s.id, name: s.name, slug: s.slug, logo: s.logo ?? undefined }));
    }
    return (data ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      logo: s.logo ?? undefined,
      cover: s.cover ?? undefined,
      description: s.description ?? undefined,
      instagram: s.instagram ?? undefined,
      tgChannel: s.tg_channel ?? undefined,
    }));
  })();
  return cache;
}

/**
 * A shop that isn't on the site yet (waiting for publishing, or hidden), for its own members and
 * the admin: the database only returns it to them. null for everyone else.
 */
export async function fetchShopPreview(slug: string): Promise<(ShopInfo & { status: string }) | null> {
  if (!isShopSlug(slug)) return null;
  const { data: session } = await supabase.auth.getSession();
  if (!session.session) return null;
  const { data } = await supabase
    .from("sellers")
    .select("id, name, slug, logo, status, cover, description, instagram, tg_channel")
    .eq("slug", slug)
    .neq("status", "active")
    .maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    logo: data.logo ?? undefined,
    cover: data.cover ?? undefined,
    description: data.description ?? undefined,
    instagram: data.instagram ?? undefined,
    tgChannel: data.tg_channel ?? undefined,
    status: data.status,
  };
}

/** The shop's public link, as the shop posts it in stories. */
export function shopUrl(
  slug: string,
  origin = typeof window === "undefined" ? "" : window.location.origin,
): string {
  return `${origin}/shop/${slug}`;
}

const SEEN_KEY = "nuqta-shop-visits";

/**
 * Counts a visit from a shop's link: once per shop and source per tab session, so reloads and
 * moving around the site do not count again. Failures are ignored (the counter is not essential).
 */
export function logShopVisit(
  slug: string,
  source: "page" | "ref",
  storage: Pick<Storage, "getItem" | "setItem"> | null | undefined = typeof window === "undefined"
    ? undefined
    : window.sessionStorage,
): boolean {
  const s = slug.trim().toLowerCase();
  if (!isShopSlug(s) || !storage) return false;
  const key = `${s}:${source}`;
  let seen: string[] = [];
  try {
    seen = JSON.parse(storage.getItem(SEEN_KEY) ?? "[]");
  } catch {
    seen = [];
  }
  if (!Array.isArray(seen)) seen = [];
  if (seen.includes(key)) return false;
  try {
    storage.setItem(SEEN_KEY, JSON.stringify([...seen, key].slice(-50)));
  } catch {
    /* private mode */
  }
  // The Supabase query builder is only thenable (no .catch), so errors are dropped through then().
  const rpc = supabase.rpc.bind(supabase) as unknown as (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<unknown>;
  rpc("log_seller_visit", { _slug: s, _source: source }).then(undefined, () => undefined);
  return true;
}
