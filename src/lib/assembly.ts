import { supabase } from "@/integrations/supabase/client";

/** Assembly point (db/assembly-point.sql): where shops bring items so Nuqta packs one bag per order. */
export interface AssemblyPoint {
  id: string;
  name: string;
  address: string;
  landmark: string | null;
  hours: string | null;
  phone: string | null;
  map_url: string | null;
  is_active: boolean;
}

export interface BoardPart {
  partId: string;
  shop: string;
  isOwn: boolean;
  status: string;
  items: number;
  receivedAt: string | null;
}

export interface BoardOrder {
  order_id: string;
  order_number: number;
  created_at: string;
  status: string;
  customer_name: string;
  address: string | null;
  parts: BoardPart[];
  received: number;
  waiting: number;
  late: number;
  ready: boolean;
}

/** A shop has 24 hours from the order to bring its items. */
export const BRING_WITHIN_HOURS = 24;

export function bringBy(orderCreatedAt: string): Date {
  return new Date(new Date(orderCreatedAt).getTime() + BRING_WITHIN_HOURS * 3_600_000);
}

export function isPartLate(
  orderCreatedAt: string,
  part: Pick<BoardPart, "isOwn" | "receivedAt" | "status">,
  now = new Date(),
): boolean {
  if (part.isOwn || part.receivedAt || part.status === "cancelled") return false;
  return now.getTime() > bringBy(orderCreatedAt).getTime();
}

/** Only an https link to a map is shown. */
export function safeMapUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function parseBoardParts(raw: unknown): BoardPart[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((p) => {
    if (!p || typeof p !== "object") return [];
    const r = p as Record<string, unknown>;
    if (typeof r.partId !== "string") return [];
    return [
      {
        partId: r.partId,
        shop: String(r.shop ?? ""),
        isOwn: r.isOwn === true,
        status: String(r.status ?? "new"),
        items: Number(r.items ?? 0),
        receivedAt: typeof r.receivedAt === "string" ? r.receivedAt : null,
      },
    ];
  });
}

/** The active point for the shop cabinet, or null when there is none yet (or the SQL is not run). */
export async function fetchActivePoint(): Promise<AssemblyPoint | null> {
  const { data, error } = await supabase
    .from("assembly_points")
    .select("*")
    .eq("is_active", true)
    .order("created_at")
    .limit(1);
  if (error || !data?.length) return null;
  return data[0] as AssemblyPoint;
}

type Rpc = (
  fn: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;
const rpc = () => supabase.rpc.bind(supabase) as unknown as Rpc;

export async function fetchAssemblyBoard(days = 30): Promise<BoardOrder[]> {
  const { data, error } = await rpc()("admin_assembly_board", { _days: days });
  if (error) throw new Error(error.message);
  return ((data as Record<string, unknown>[] | null) ?? []).map((r) => ({
    ...(r as unknown as BoardOrder),
    parts: parseBoardParts(r.parts),
  }));
}

export async function setPartReceived(partId: string, received: boolean) {
  const { error } = await rpc()("admin_set_part_received", { _part: partId, _received: received });
  if (error) throw new Error(error.message);
}
