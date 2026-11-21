import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export const STAFF_ROLES = ["owner", "admin", "product_manager", "order_manager", "inventory_manager"] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Session + roles read from the protected user_roles table (never from client storage). */
export function useAdmin() {
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async (s: Session | null) => {
      setSession(s);
      if (!s) { setRoles([]); setLoading(false); return; }
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", s.user.id);
      setRoles((data ?? []).map((r) => r.role));
      setLoading(false);
    };
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "INITIAL_SESSION" || event === "USER_UPDATED") void load(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  const isAdmin = roles.includes("admin") || roles.includes("owner");
  return { session, roles, isAdmin, isStaff: roles.some((r) => (STAFF_ROLES as readonly string[]).includes(r)), loading };
}
