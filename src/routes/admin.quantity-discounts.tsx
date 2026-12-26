import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Btn,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageHeader,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export const Route = createFileRoute("/admin/quantity-discounts")({ component: Page });
type Tier = Database["public"]["Tables"]["quantity_discount_tiers"]["Row"];

/** "More items in one order, bigger discount on the whole order." place_order applies it on the server. */
function Page() {
  const [rows, setRows] = useState<Tier[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<Tier | "new" | null>(null);
  const load = async () => {
    const r = await supabase
      .from("quantity_discount_tiers")
      .select("*")
      .order("minimum_quantity")
      .order("discount_percentage");
    if (r.error) setErr(r.error);
    else {
      setErr(null);
      setRows(r.data);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const del = async (r: Tier) => {
    if (!confirm(`Удалить скидку «от ${r.minimum_quantity} шт. −${r.discount_percentage}%»?`))
      return;
    const res = await supabase.from("quantity_discount_tiers").delete().eq("id", r.id);
    if (res.error) toast.error(res.error.message);
    void load();
  };
  const toggleActive = async (r: Tier) => {
    const res = await supabase
      .from("quantity_discount_tiers")
      .update({ is_active: !r.is_active })
      .eq("id", r.id);
    if (res.error) toast.error(res.error.message);
    void load();
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    const minimum = Math.round(Number(g("minimum_quantity")));
    const percent = Math.round(Number(g("discount_percentage")));
    if (!(minimum >= 2 && minimum <= 999)) {
      toast.error("Количество вещей: от 2 до 999");
      return;
    }
    if (!(percent >= 1 && percent <= 90)) {
      toast.error("Скидка: от 1 до 90%");
      return;
    }
    const r = {
      minimum_quantity: minimum,
      discount_percentage: percent,
      starts_at: g("starts_at"),
      ends_at: g("ends_at"),
      is_active: f.get("is_active") === "on",
    };
    if (r.ends_at < r.starts_at) {
      toast.error("Дата окончания раньше даты начала");
      return;
    }
    const res =
      edit && edit !== "new"
        ? await supabase.from("quantity_discount_tiers").update(r).eq("id", edit.id)
        : await supabase.from("quantity_discount_tiers").insert(r);
    if (res.error) {
      toast.error(res.error.message);
      return;
    }
    toast.success("Saqlandi");
    setEdit(null);
    void load();
  };

  const row = edit && edit !== "new" ? edit : null;
  const today = new Date().toISOString().slice(0, 10);
  const live = (rows ?? []).filter(
    (r) => r.is_active && r.starts_at <= today && r.ends_at >= today,
  );

  return (
    <div>
      <PageHeader
        title="Скидки за количество"
        actions={
          <Btn onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" />
            Qo'shish
          </Btn>
        }
      />
      <div className="mb-4 space-y-1 text-sm text-muted-foreground">
        <p>
          Скидка на весь заказ, если в нём много вещей. Считаются все вещи в корзине, вместе с
          образами. Например: от 3 шт. −5%, от 5 шт. −8%, от 8 шт. −12%.
        </p>
        <p>
          Если у вещи есть скидка за образ, покупатель получает большую из двух; они не
          складываются. Сумма заказа считается на сервере.
        </p>
        <p className="font-semibold text-foreground">
          {live.length
            ? `Сейчас на сайте: ${live.map((r) => `от ${r.minimum_quantity} шт. −${r.discount_percentage}%`).join(" · ")}`
            : "Сейчас на сайте скидки за количество нет."}
        </p>
      </div>
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text="Скидок пока нет" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Вещей в заказе</Th>
              <Th>Скидка</Th>
              <Th>Срок</Th>
              <Th>Faol</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium">от {r.minimum_quantity} шт.</Td>
                <Td className="font-bold">{r.discount_percentage}%</Td>
                <Td className="text-xs">
                  {r.starts_at} — {r.ends_at}
                </Td>
                <Td>
                  <input
                    type="checkbox"
                    checked={r.is_active}
                    onChange={() => void toggleActive(r)}
                    aria-label="Faol"
                  />
                </Td>
                <Td className="whitespace-nowrap">
                  <Btn variant="ghost" onClick={() => setEdit(r)} aria-label="Tahrirlash">
                    <Pencil className="h-4 w-4" />
                  </Btn>
                  <Btn variant="ghost" onClick={() => void del(r)} aria-label="O'chirish">
                    <Trash2 className="h-4 w-4" />
                  </Btn>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Modal
        open={!!edit}
        onClose={() => setEdit(null)}
        title={row ? "Изменить скидку" : "Новая скидка за количество"}
      >
        <form key={row?.id ?? "new"} onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field
            label="Вещей в заказе (от) *"
            name="minimum_quantity"
            type="number"
            min={2}
            max={999}
            required
            defaultValue={row?.minimum_quantity ?? 3}
          />
          <Field
            label="Скидка % *"
            name="discount_percentage"
            type="number"
            min={1}
            max={90}
            required
            defaultValue={row?.discount_percentage ?? 5}
          />
          <Field
            label="Начало *"
            name="starts_at"
            type="date"
            required
            defaultValue={row?.starts_at ?? today}
          />
          <Field
            label="Окончание *"
            name="ends_at"
            type="date"
            required
            defaultValue={row?.ends_at ?? "2099-12-31"}
          />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_active" defaultChecked={row?.is_active ?? true} />
            Faol
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Btn type="submit">Saqlash</Btn>
          </div>
        </form>
      </Modal>
    </div>
  );
}
