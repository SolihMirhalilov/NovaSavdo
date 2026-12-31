import { Link, createFileRoute } from "@tanstack/react-router";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Loading, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { ProductEditor, qty, type Cat, type ProductRow } from "@/components/admin/ProductEditor";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { sellerError, useCurrentSeller } from "@/lib/sellers";
import { tr, trf } from "@/lib/tr";

export const Route = createFileRoute("/seller/products")({ component: Page });

function Page() {
  const { seller } = useCurrentSeller();
  const [rows, setRows] = useState<ProductRow[] | null>(null);
  const [cats, setCats] = useState<Cat[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [edit, setEdit] = useState<ProductRow | "new" | null>(null);
  const load = async () => {
    const [p, c] = await Promise.all([
      supabase
        .from("products")
        .select(
          "*, brands(name), product_images(id,url,sort_order), product_outfit_images(id,color,image_url), inventory(quantity), product_variants(id)",
        )
        .eq("seller_id", seller.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("categories")
        .select("id,name_ru,parent_id")
        .eq("is_active", true)
        .order("sort_order"),
    ]);
    if (p.error) {
      setErr(p.error);
      return;
    }
    setErr(null);
    setRows(p.data as unknown as ProductRow[]);
    setCats(c.data ?? []);
  };
  useEffect(() => {
    void load();
  }, [seller.id]);
  const toggle = async (r: ProductRow) => {
    const res = await supabase.from("products").update({ is_active: !r.is_active }).eq("id", r.id);
    if (res.error) {
      toast.error(tr(sellerError(res.error.message)));
      return;
    }
    toast.success(r.is_active ? tr("Товар скрыт") : tr("Товар на сайте"));
    void load();
  };
  const list = (rows ?? []).filter(
    (r) =>
      (!onlyHidden || !r.is_active) &&
      (!q || `${r.name_ru} ${r.sku}`.toLowerCase().includes(q.toLowerCase())),
  );
  return (
    <div>
      <PageHeader
        title={tr("Товары и остатки")}
        actions={
          <Btn onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" />
            {tr("Добавить товар")}
          </Btn>
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr("Название или артикул…")}
          className="w-full max-w-sm rounded-lg border bg-background px-3 py-2 text-sm"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyHidden}
            onChange={(e) => setOnlyHidden(e.target.checked)}
          />
          {tr("Только скрытые")}
        </label>
      </div>
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : !list.length ? (
        <Empty
          text={
            rows.length
              ? tr("Ничего не найдено")
              : tr("Товаров пока нет. Нажмите «Добавить товар».")
          }
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th />
              <Th>{tr("Название")}</Th>
              <Th>{tr("Артикул")}</Th>
              <Th>{tr("Цена")}</Th>
              <Th>{tr("Остаток")}</Th>
              <Th>{tr("На сайте")}</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id}>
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
                <Td>{formatUZS(Number(r.price))}</Td>
                <Td>
                  {(r as ProductRow & { product_variants?: unknown[] }).product_variants?.length ? (
                    <Link to="/seller/stock" className="whitespace-nowrap text-primary underline">
                      {trf("{count} шт. по размерам", { count: qty(r) })}
                    </Link>
                  ) : (
                    <StockInput product={r.id} value={qty(r)} onSaved={() => void load()} />
                  )}
                </Td>
                <Td>
                  <Btn
                    variant="ghost"
                    onClick={() => void toggle(r)}
                    aria-label={r.is_active ? tr("Скрыть") : tr("Показать")}
                  >
                    {r.is_active ? (
                      <>
                        <Eye className="h-4 w-4" />
                        {tr("Да")}
                      </>
                    ) : (
                      <>
                        <EyeOff className="h-4 w-4" />
                        {tr("Скрыт")}
                      </>
                    )}
                  </Btn>
                </Td>
                <Td>
                  <Btn variant="ghost" onClick={() => setEdit(r)} aria-label={tr("Изменить")}>
                    <Pencil className="h-4 w-4" />
                  </Btn>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edit && (
        <ProductEditor
          seller={seller}
          row={edit === "new" ? null : edit}
          cats={cats}
          onClose={() => setEdit(null)}
          onSaved={() => {
            setEdit(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

/** Stock typed straight into the table; saved on Enter or when the field loses focus. */
function StockInput({
  product,
  value,
  onSaved,
}: {
  product: string;
  value: number;
  onSaved: () => void;
}) {
  const [v, setV] = useState(String(value));
  useEffect(() => setV(String(value)), [value]);
  const save = async () => {
    const n = Math.floor(Number(v));
    if (!Number.isFinite(n) || n === value) {
      setV(String(value));
      return;
    }
    const r = await supabase.rpc("seller_set_stock", { _product: product, _quantity: n });
    if (r.error) {
      toast.error(tr(sellerError(r.error.message)));
      setV(String(value));
      return;
    }
    toast.success(tr("Остаток сохранён"));
    onSaved();
  };
  return (
    <input
      type="number"
      min={0}
      max={100000}
      value={v}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => void save()}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="w-20 rounded-lg border bg-background px-2 py-1 text-sm"
      aria-label={tr("Остаток")}
    />
  );
}
