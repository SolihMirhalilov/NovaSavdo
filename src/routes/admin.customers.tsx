import { createFileRoute } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin/customers")({ component: Page });
type C = Database["public"]["Tables"]["customers"]["Row"];

function Page() {
  const [rows, setRows] = useState<C[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const load = async () => { const r = await supabase.from("customers").select("*").order("created_at", { ascending: false }).limit(500); if (r.error) setErr(r.error); else setRows(r.data); };
  useEffect(() => { void load(); }, []);
  const del = async (c: C) => { if (!confirm("O'chirilsinmi?")) return; const r = await supabase.from("customers").delete().eq("id", c.id); if (r.error) toast.error("Mijozning buyurtmalari bor, o'chirib bo'lmaydi"); void load(); };
  const list = (rows ?? []).filter((c) => !q || `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase()));
  const seg = (n: number) => (n >= 5 ? "VIP" : n >= 2 ? "Qaytgan" : "Yangi");
  return (
    <div>
      <PageHeader title="Mijozlar" actions={<Field label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} />} />
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !list.length ? <Empty text="Mijozlar yo'q" /> : (
        <Table><thead><tr><Th>Ism</Th><Th>Telefon</Th><Th>Manzil</Th><Th>Buyurtmalar</Th><Th>Guruh</Th><Th>Sana</Th><Th /></tr></thead><tbody>
          {list.map((c) => <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td><a className="text-primary" href={`tel:${c.phone}`}>{c.phone}</a></Td><Td>{c.address ?? "—"}</Td><Td>{c.orders_count + 1}</Td><Td>{seg(c.orders_count + 1)}</Td><Td className="text-xs">{new Date(c.created_at).toLocaleDateString()}</Td>
            <Td><Btn variant="ghost" onClick={() => del(c)} aria-label="O'chirish"><Trash2 className="h-4 w-4" /></Btn></Td></tr>)}
        </tbody></Table>
      )}
    </div>
  );
}
