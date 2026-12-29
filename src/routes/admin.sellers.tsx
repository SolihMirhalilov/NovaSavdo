import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2, UserPlus } from "lucide-react";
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
import { slugify } from "@/components/admin/upload";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { sellerError, type Seller } from "@/lib/sellers";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/sellers")({ component: Page });

type Stats = { products: number; parts: number; open: number; total: number };
type Member = { user_id: string; email: string; created_at: string };

function Page() {
  const [rows, setRows] = useState<Seller[] | null>(null);
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<Seller | "new" | null>(null);
  const load = async () => {
    const [s, p, o] = await Promise.all([
      supabase.from("sellers").select("*").order("created_at"),
      supabase.from("products").select("seller_id").eq("is_active", true),
      supabase.from("seller_orders").select("seller_id,status,total"),
    ]);
    if (s.error) {
      setErr(s.error);
      return;
    }
    const st: Record<string, Stats> = {};
    const get = (id: string) => (st[id] ??= { products: 0, parts: 0, open: 0, total: 0 });
    for (const r of p.data ?? []) if (r.seller_id) get(r.seller_id).products++;
    for (const r of o.data ?? []) {
      const x = get(r.seller_id);
      x.parts++;
      if (r.status === "new" || r.status === "confirmed" || r.status === "rejected") x.open++;
      if (r.status !== "cancelled") x.total += Number(r.total);
    }
    setRows(s.data ?? []);
    setStats(st);
  };
  useEffect(() => {
    void load();
  }, []);
  const togglePause = async (s: Seller) => {
    const next = s.status === "active" ? "paused" : "active";
    if (next === "paused" && !confirm(`Приостановить «${s.name}»? Его товары пропадут с сайта.`))
      return;
    const r = await supabase.from("sellers").update({ status: next }).eq("id", s.id);
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success(next === "paused" ? "Продавец приостановлен" : "Продавец снова активен");
    void load();
    void refreshCatalog();
  };
  return (
    <div>
      <PageHeader
        title="Продавцы"
        actions={
          <Btn onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" />
            Добавить продавца
          </Btn>
        }
      />
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Каждый товар принадлежит продавцу. Продавец входит на сайт своим аккаунтом и ведёт товары,
        остатки и свои части заказов в кабинете /seller.
      </p>
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text="Продавцов пока нет" />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Магазин</Th>
              <Th>Префикс</Th>
              <Th>Товаров</Th>
              <Th>Заказов</Th>
              <Th>Ждут действия</Th>
              <Th>Продажи</Th>
              <Th>Комиссия</Th>
              <Th>Статус</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => {
              const x = stats[s.id] ?? { products: 0, parts: 0, open: 0, total: 0 };
              return (
                <tr key={s.id}>
                  <Td className="font-semibold">
                    <div className="flex items-center gap-2">
                      {s.logo ? (
                        <img src={s.logo} alt="" className="h-8 w-8 rounded object-cover" />
                      ) : null}
                      <span>{s.name}</span>
                      {s.is_default && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase">
                          по умолчанию
                        </span>
                      )}
                    </div>
                  </Td>
                  <Td>{s.sku_prefix}</Td>
                  <Td>{x.products}</Td>
                  <Td>{x.parts}</Td>
                  <Td>{x.open || "—"}</Td>
                  <Td>{formatUZS(x.total)}</Td>
                  <Td>
                    {s.is_own
                      ? "свой магазин"
                      : s.commission_free_until &&
                          s.commission_free_until >= new Date().toISOString().slice(0, 10)
                        ? `0% до ${s.commission_free_until}`
                        : `${Number(s.commission_percent)}%`}
                  </Td>
                  <Td>
                    <button
                      onClick={() => void togglePause(s)}
                      className={
                        s.status === "active" ? "text-emerald-600" : "text-muted-foreground"
                      }
                    >
                      {s.status === "active" ? "Активен" : "Приостановлен"}
                    </button>
                  </Td>
                  <Td>
                    <Btn variant="ghost" onClick={() => setEdit(s)} aria-label="Изменить">
                      <Pencil className="h-4 w-4" />
                    </Btn>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {edit && (
        <Editor
          row={edit === "new" ? null : edit}
          onClose={() => setEdit(null)}
          onSaved={(close) => {
            if (close) setEdit(null);
            void load();
            void refreshCatalog();
          }}
        />
      )}
    </div>
  );
}

function Editor({
  row,
  onClose,
  onSaved,
}: {
  row: Seller | null;
  onClose: () => void;
  onSaved: (close: boolean) => void;
}) {
  const [name, setName] = useState(row?.name ?? "");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    const p = {
      name: g("name"),
      sku_prefix: g("sku_prefix").toUpperCase(),
      phone: g("phone") || null,
      telegram: g("telegram") || null,
      is_own: f.get("is_own") === "on",
      commission_percent: Number(g("commission_percent") || 0),
      commission_free_until: g("commission_free_until") || null,
    };
    if (!/^[A-Z0-9]{2,6}$/.test(p.sku_prefix)) {
      toast.error("Префикс: 2–6 латинских букв или цифр");
      return;
    }
    setBusy(true);
    const r = row
      ? await supabase.from("sellers").update(p).eq("id", row.id)
      : await supabase.from("sellers").insert({
          ...p,
          slug: (g("slug") || slugify(p.name))
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "")
            .slice(0, 40),
        });
    setBusy(false);
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success("Сохранено");
    onSaved(!row);
  };
  return (
    <Modal open onClose={onClose} title={row ? row.name : "Новый продавец"}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Название магазина *"
          name="name"
          required
          minLength={2}
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Field
          label="Префикс артикула * (например XW)"
          name="sku_prefix"
          required
          maxLength={6}
          defaultValue={row?.sku_prefix ?? ""}
          placeholder={
            name
              .replace(/[^a-z0-9]/gi, "")
              .slice(0, 2)
              .toUpperCase() || "XW"
          }
        />
        {!row && (
          <Field label="Адрес (латиницей, необязательно)" name="slug" placeholder={slugify(name)} />
        )}
        <Field label="Телефон" name="phone" defaultValue={row?.phone ?? ""} />
        <Field
          label="Telegram"
          name="telegram"
          defaultValue={row?.telegram ?? ""}
          placeholder="@shop"
        />
        <Field
          label="Комиссия, %"
          name="commission_percent"
          type="number"
          min={0}
          max={100}
          step={0.5}
          defaultValue={row ? Number(row.commission_percent) : 15}
        />
        <Field
          label="Без комиссии до"
          name="commission_free_until"
          type="date"
          defaultValue={row?.commission_free_until ?? ""}
        />
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="is_own" defaultChecked={row?.is_own ?? false} />
          Свой магазин (склад сборки заказов, без комиссии)
        </label>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Комиссия пока только хранится. Расчёт и выплаты появятся в январе.
        </p>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Btn type="submit" disabled={busy}>
            {busy ? "Сохраняем…" : "Сохранить"}
          </Btn>
        </div>
      </form>
      {row && <Members seller={row} />}
    </Modal>
  );
}

function Members({ seller }: { seller: Seller }) {
  const [list, setList] = useState<Member[] | null>(null);
  const [email, setEmail] = useState("");
  const load = async () => {
    const r = await supabase.rpc("admin_seller_members", { _seller: seller.id });
    if (r.error) {
      toast.error(sellerError(r.error.message));
      setList([]);
      return;
    }
    setList(r.data ?? []);
  };
  useEffect(() => {
    void load();
  }, [seller.id]);
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    const r = await supabase.rpc("admin_add_seller_member", {
      _seller: seller.id,
      _email: email.trim(),
    });
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success("Аккаунт привязан");
    setEmail("");
    void load();
  };
  const remove = async (m: Member) => {
    if (!confirm(`Отвязать ${m.email} от «${seller.name}»?`)) return;
    const r = await supabase
      .from("seller_members")
      .delete()
      .eq("seller_id", seller.id)
      .eq("user_id", m.user_id);
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    void load();
  };
  return (
    <div className="mt-6 space-y-3 border-t pt-4">
      <div>
        <h3 className="font-semibold">Аккаунты продавца</h3>
        <p className="text-xs text-muted-foreground">
          Продавец регистрируется на сайте обычным аккаунтом, потом вы привязываете его почту здесь.
          После этого ему открывается кабинет /seller.
        </p>
      </div>
      {!list ? (
        <Loading />
      ) : !list.length ? (
        <p className="text-sm text-muted-foreground">Аккаунтов пока нет.</p>
      ) : (
        <ul className="space-y-1">
          {list.map((m) => (
            <li
              key={m.user_id}
              className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-sm"
            >
              <span>{m.email}</span>
              <Btn variant="ghost" onClick={() => void remove(m)} aria-label="Отвязать">
                <Trash2 className="h-4 w-4" />
              </Btn>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="min-w-56 flex-1">
          <Field
            label="Почта аккаунта"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <Btn type="submit">
          <UserPlus className="h-4 w-4" />
          Привязать
        </Btn>
      </form>
    </div>
  );
}
