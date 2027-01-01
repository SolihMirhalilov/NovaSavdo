import { createFileRoute } from "@tanstack/react-router";
import { ArrowRightLeft, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Btn,
  Empty,
  ErrorBox,
  Loading,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import {
  ProductEditor,
  qty,
  type Cat,
  type ProductRow as Row,
} from "@/components/admin/ProductEditor";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { sellerError, type Seller } from "@/lib/sellers";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/products")({ component: Page });

function Page() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const [shop, setShop] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [moveTo, setMoveTo] = useState("");
  const [edit, setEdit] = useState<Row | "new" | null>(null);
  const load = async () => {
    const [p, c, s] = await Promise.all([
      supabase
        .from("products")
        .select(
          "*, brands(name), product_images(id,url,sort_order), product_outfit_images(id,color,image_url), inventory(quantity)",
        )
        .order("created_at", { ascending: false }),
      supabase.from("categories").select("id,name_ru,parent_id").order("sort_order"),
      supabase.from("sellers").select("*").order("name"),
    ]);
    if (p.error) {
      setErr(p.error);
      return;
    }
    setRows(p.data as unknown as Row[]);
    setCats(c.data ?? []);
    setSellers(s.data ?? []);
  };
  useEffect(() => {
    void load();
    // «Продавцы» links here with ?shop=<id> to show one shop's products.
    const fromLink = new URLSearchParams(window.location.search).get("shop");
    if (fromLink) setShop(fromLink);
  }, []);
  const del = async (r: Row) => {
    if (!confirm(`"${r.name_ru}" o'chirilsinmi?`)) return;
    const { error } = await supabase.from("products").update({ is_active: false }).eq("id", r.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Mahsulot yashirildi");
    void load();
    void refreshCatalog();
  };
  const sellerName = (id: string | null) => sellers.find((s) => s.id === id)?.name ?? "—";
  const list = (rows ?? []).filter(
    (r) =>
      (!shop || r.seller_id === shop) &&
      (!q || `${r.name_ru} ${r.sku} ${r.barcode ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );
  const allPicked = list.length > 0 && list.every((r) => picked.has(r.id));
  const toggle = (id: string) =>
    setPicked((x) => {
      const n = new Set(x);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const move = async () => {
    if (!moveTo || !picked.size) return;
    const r = await supabase.rpc("admin_move_products", {
      _products: [...picked],
      _seller: moveTo,
    });
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success(`Перенесено к ${sellerName(moveTo)}: ${r.data}`);
    setPicked(new Set());
    setMoveTo("");
    void load();
    void refreshCatalog();
  };
  return (
    <div>
      <PageHeader
        title="Mahsulotlar"
        actions={
          <Btn onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" />
            Mahsulot qo'shish
          </Btn>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Nomi, SKU yoki shtrix-kod…"
          className="w-full max-w-sm rounded-lg border bg-background px-3 py-2 text-sm"
        />
        {sellers.length > 0 && (
          <div className="w-48">
            <Select
              value={shop}
              onChange={(e) => {
                setShop(e.target.value);
                setPicked(new Set());
              }}
              aria-label="Продавец"
            >
              <option value="">Все продавцы</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>
      {picked.size > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 text-sm">
          <span className="font-semibold">Выбрано: {picked.size}</span>
          <div className="w-48">
            <Select
              value={moveTo}
              onChange={(e) => setMoveTo(e.target.value)}
              aria-label="Перенести к продавцу"
            >
              <option value="">Перенести к…</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>
          <Btn onClick={() => void move()} disabled={!moveTo}>
            <ArrowRightLeft className="h-4 w-4" />
            Перенести
          </Btn>
          <Btn variant="ghost" onClick={() => setPicked(new Set())}>
            Снять выбор
          </Btn>
        </div>
      )}
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : !list.length ? (
        <Empty text="Mahsulot yo'q" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>
                <input
                  type="checkbox"
                  aria-label="Выбрать все"
                  checked={allPicked}
                  onChange={() => setPicked(allPicked ? new Set() : new Set(list.map((r) => r.id)))}
                />
              </Th>
              <Th />
              <Th>Nomi</Th>
              <Th>SKU</Th>
              <Th>Продавец</Th>
              <Th>Narx</Th>
              <Th>Qoldiq</Th>
              <Th>Holat</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
                <Td>
                  <input
                    type="checkbox"
                    aria-label={`Выбрать ${r.name_ru}`}
                    checked={picked.has(r.id)}
                    onChange={() => toggle(r.id)}
                  />
                </Td>
                <Td>
                  <img
                    src={
                      [...r.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.url ??
                      "/placeholder.svg"
                    }
                    alt=""
                    className="h-10 w-10 rounded object-cover"
                  />
                </Td>
                <Td className="max-w-64 truncate font-medium">{r.name_ru}</Td>
                <Td>{r.sku}</Td>
                <Td>{sellerName(r.seller_id)}</Td>
                <Td>{formatUZS(Number(r.price))}</Td>
                <Td>{qty(r)}</Td>
                <Td>
                  {r.is_active ? (
                    <span className="text-success">Faol</span>
                  ) : (
                    <span className="text-muted-foreground">Yashirin</span>
                  )}
                  {/* The look discount (quote_outfit) counts an item only by its saved look category, so an empty one quietly loses the discount. */}
                  {r.outfit_enabled && !r.outfit_category && (
                    <span className="mt-0.5 block text-xs text-destructive">
                      Obraz kategoriyasi tanlanmagan
                    </span>
                  )}
                </Td>
                <Td className="whitespace-nowrap">
                  <Btn variant="ghost" onClick={() => setEdit(r)} aria-label="Tahrirlash">
                    <Pencil className="h-4 w-4" />
                  </Btn>
                  <Btn variant="ghost" onClick={() => del(r)} aria-label="O'chirish">
                    <Trash2 className="h-4 w-4" />
                  </Btn>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edit && (
        <ProductEditor
          row={edit === "new" ? null : edit}
          cats={cats}
          sellers={sellers}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            void load();
            void refreshCatalog();
          }}
        />
      )}
    </div>
  );
}
