import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Btn, Card, PageHeader } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin/import-export")({ component: Page });

const toCsv = (rows: Record<string, unknown>[]) => {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]!);
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return "\uFEFF" + [keys.join(","), ...rows.map((r) => keys.map((k) => esc(r[k])).join(","))].join("\n");
};
const download = (name: string, text: string) => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
};

function Page() {
  const exp = async (table: "products" | "orders" | "customers") => {
    if (table === "customers") {
      // The stored counter misses the first order, so count the real orders instead.
      const c = await supabase.from("customers").select("*, orders(count)");
      if (c.error) { toast.error(c.error.message); return; }
      download("customers.csv", toCsv(c.data.map(({ orders, ...row }) => ({ ...row, orders_count: orders[0]?.count ?? 0 }))));
      return;
    }
    const r = await supabase.from(table).select("*");
    if (r.error) { toast.error(r.error.message); return; }
    download(`${table}.csv`, toCsv(r.data as Record<string, unknown>[]));
  };
  return (
    <div>
      <PageHeader title="Eksport" />
      <Card className="flex flex-wrap gap-2">
        <Btn onClick={() => exp("products")}>Mahsulotlar (CSV/Excel)</Btn>
        <Btn onClick={() => exp("orders")}>Buyurtmalar (CSV/Excel)</Btn>
        <Btn onClick={() => exp("customers")}>Mijozlar (CSV/Excel)</Btn>
      </Card>
    </div>
  );
}
