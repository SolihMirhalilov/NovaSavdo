import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Area, Btn, Card, Field, Loading, PageHeader } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/settings")({ component: Page });
type S = Database["public"]["Tables"]["store_settings"]["Row"];

function Page() {
  const [s, setS] = useState<S | null>(null);
  useEffect(() => { void supabase.from("store_settings").select("*").eq("id", 1).single().then((r) => setS(r.data)); }, []);
  if (!s) return <Loading />;
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) ?? "").trim();
    const r = await supabase.from("store_settings").update({ store_name: g("store_name"), phone: g("phone"), address: g("address"), working_hours: g("working_hours"), email: g("email") || null, telegram: g("telegram") || null, instagram: g("instagram") || null, delivery_info: g("delivery_info") || null, return_policy: g("return_policy") || null }).eq("id", 1);
    if (r.error) { toast.error(r.error.message); return; }
    toast.success("Saqlandi"); void refreshCatalog();
  };
  return (
    <div><PageHeader title="Sozlamalar" />
      <Card><form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label="Do'kon nomi" name="store_name" required defaultValue={s.store_name} />
        <Field label="Telefon" name="phone" required defaultValue={s.phone} />
        <Field label="Manzil" name="address" required defaultValue={s.address} />
        <Field label="Ish vaqti" name="working_hours" required defaultValue={s.working_hours} />
        <Field label="Email" name="email" type="email" defaultValue={s.email ?? ""} />
        <Field label="Telegram" name="telegram" defaultValue={s.telegram ?? ""} />
        <Field label="Instagram" name="instagram" defaultValue={s.instagram ?? ""} />
        <div />
        <Area label="Yetkazib berish" name="delivery_info" defaultValue={s.delivery_info ?? ""} />
        <Area label="Qaytarish shartlari" name="return_policy" defaultValue={s.return_policy ?? ""} />
        <div className="sm:col-span-2"><Btn type="submit">Saqlash</Btn></div>
      </form></Card>
    </div>
  );
}
