import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Field, Loading, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/inventory")({ component: Page });
type R = { id: string; name_ru: string; sku: string; inventory: { quantity: number } | { quantity: number }[] | null };
const qty = (r: R) => (Array.isArray(r.inventory) ? r.inventory[0]?.quantity : r.inventory?.quantity) ?? 0;

function Page() {
  const [rows, setRows] = useState<R[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const load = async () => { const r = await supabase.from("products").select("id, name_ru, sku, inventory(quantity)").order("name_ru"); if (r.error) setErr(r.error); else setRows(r.data as R[]); };
  useEffect(() => { void load(); }, []);
  const save = async (r: R, value: number) => {
    const res = await supabase.rpc("adjust_stock", { _product: r.id, _delta: value - qty(r), _reason: "adjustment", _note: "" });
    if (res.error) toast.error(res.error.message.includes("negative") ? "Manfiy bo'lishi mumkin emas" : res.error.message); else toast.success("Saqlandi");
    void load(); void refreshCatalog();
  };
  const list = (rows ?? []).filter((r) => !q || `${r.name_ru} ${r.sku}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHeader title="Ombor" actions={<Field label="Qidirish" value={q} onChange={(e) => setQ(e.target.value)} />} />
      {err ? <ErrorBox error={err} /> : !rows ? <Loading /> : !list.length ? <Empty text="Mahsulotlar yo'q" /> : (
        <Table><thead><tr><Th>Mahsulot</Th><Th>SKU</Th><Th>Holat</Th><Th>Qoldiq</Th></tr></thead><tbody>
          {list.map((r) => { const n = qty(r); return <tr key={r.id}><Td className="font-medium">{r.name_ru}</Td><Td>{r.sku}</Td>
            <Td>{n <= 0 ? <span className="text-destructive">Tugagan</span> : n <= 5 ? <span className="text-orange-500">Kam qoldi</span> : "Bor"}</Td>
            <Td><form key={n} className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void save(r, Number(new FormData(e.currentTarget).get("q"))); }}>
              <input name="q" type="number" min={0} defaultValue={n} className="w-24 rounded-lg border bg-background px-2 py-1" /><Btn type="submit" variant="outline">Saqlash</Btn></form></Td></tr>; })}
        </tbody></Table>
      )}
    </div>
  );
}
