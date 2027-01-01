import { createFileRoute } from "@tanstack/react-router";
import { Banknote, Eye, EyeOff, MessageCircle, Package, Pencil, Plus, Search, Send, Trash2, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Area,
  Btn,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageHeader,
  Select,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import { slugify } from "@/components/admin/upload";
import { TelegramGroupSetup } from "@/components/seller/TelegramGroup";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import {
  commissionLabel,
  parsePayoutAmount,
  sellerError,
  type Seller,
  type SellerBalance,
  type SellerPayout,
} from "@/lib/sellers";
import { fetchReadiness, readinessItems, readinessScore, type Readiness } from "@/lib/shopReadiness";
import { refreshCatalog } from "@/lib/store";

export const Route = createFileRoute("/admin/sellers")({ component: Page });

type Stats = { products: number; parts: number; open: number; total: number };
type Member = { user_id: string; email: string; created_at: string };

function Page() {
  const [rows, setRows] = useState<Seller[] | null>(null);
  const [stats, setStats] = useState<Record<string, Stats>>({});
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<Seller | "new" | null>(null);
  const [group, setGroup] = useState<Seller | null>(null);
  const [groups, setGroups] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState<Record<string, Readiness>>({});
  const [hide, setHide] = useState<Seller | null>(null);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"all" | "active" | "draft" | "paused">("all");
  const load = async () => {
    const [s, p, o, g] = await Promise.all([
      supabase.from("sellers").select("*").order("created_at"),
      supabase.from("products").select("seller_id").eq("is_active", true),
      supabase.from("seller_orders").select("seller_id,status,total"),
      supabase.from("seller_telegram").select("seller_id"),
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
    setGroups(new Set((g.data ?? []).map((r) => r.seller_id)));
    setReady(await fetchReadiness((s.data ?? []).filter((x) => x.status !== "active").map((x) => x.id)));
  };
  useEffect(() => {
    void load();
  }, []);
  const setStatus = async (s: Seller, next: "active" | "paused", note?: string) => {
    if (
      next === "active" &&
      s.status === "draft" &&
      !confirm(`Опубликовать «${s.name}»? Магазин и его товары сразу увидят покупатели.`)
    )
      return;
    const r = await supabase.rpc("admin_set_seller_status", {
      _seller: s.id,
      _status: next,
      _note: note?.trim() || null,
    });
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success(next === "paused" ? "Магазин скрыт с сайта" : "Магазин опубликован");
    setHide(null);
    void load();
    void refreshCatalog();
  };
  const drafts = (rows ?? []).filter((s) => s.status === "draft");
  // New shops that wait for publishing go first, newest on top.
  const needle = q.trim().toLowerCase();
  const sorted = [...(rows ?? [])]
    .filter((s) => only === "all" || s.status === only)
    .filter(
      (s) =>
        !needle ||
        [s.name, s.slug, s.contact_name, s.phone, s.instagram, s.telegram, s.sku_prefix]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(needle)),
    )
    .sort((a, b) =>
    a.status === "draft" && b.status === "draft"
      ? b.created_at.localeCompare(a.created_at)
      : Number(b.status === "draft") - Number(a.status === "draft"),
  );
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
        Каждый товар принадлежит продавцу. Продавцы сами открывают магазин на странице /sellers и
        сразу ведут товары, остатки и заказы в кабинете /seller. Новый магазин не виден покупателям,
        пока вы его не опубликуете. Кнопка «Скрыть» снова убирает магазин и его товары с сайта.
      </p>
      {drafts.length > 0 && (
        <div className="mb-4 space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <div>
            <span className="font-semibold">Ждут публикации: {drafts.length}.</span> Посмотрите товары
            магазина и нажмите «Опубликовать», тогда покупатели увидят магазин.
          </div>
          {drafts.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-background/70 p-2">
              <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                <div className="font-semibold">{d.name}</div>
                <div className="text-xs text-muted-foreground">
                  {[d.contact_name, d.phone, d.instagram ? `@${d.instagram}` : null, d.telegram]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                {(() => { const r = ready[d.id]; return r ? <ReadinessLine r={r} /> : null; })()}
              </div>
              <a
                href={`/shop/${d.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted"
              >
                <Eye className="h-4 w-4" />
                Предпросмотр
              </a>
              <a
                href={`/admin/products?shop=${d.id}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium hover:bg-muted"
              >
                <Package className="h-4 w-4" />
                Товары
              </a>
              <Btn onClick={() => void setStatus(d, "active")}>
                <Send className="h-4 w-4" />
                Опубликовать
              </Btn>
            </div>
          ))}
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-56">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Поиск: название, контакт, телефон, Instagram"
              aria-label="Поиск продавцов"
              className="h-10 w-full rounded-lg border bg-background pl-9 pr-3 text-sm"
            />
          </label>
          <div className="w-44">
            <Select
              value={only}
              onChange={(e) => setOnly(e.target.value as typeof only)}
              aria-label="Статус"
            >
              <option value="all">Все ({rows.length})</option>
              <option value="active">На сайте ({rows.filter((s) => s.status === "active").length})</option>
              <option value="draft">Ждут публикации ({drafts.length})</option>
              <option value="paused">Скрытые ({rows.filter((s) => s.status === "paused").length})</option>
            </Select>
          </div>
        </div>
      )}
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text="Продавцов пока нет" />
      ) : !sorted.length ? (
        <Empty text="Никого не нашлось. Измените поиск или статус." />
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
              <Th>Группа Telegram</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {sorted.map((s) => {
              const x = stats[s.id] ?? { products: 0, parts: 0, open: 0, total: 0 };
              return (
                <tr key={s.id}>
                  <Td className="font-semibold">
                    <div className="flex items-center gap-2">
                      {s.logo ? (
                        <img src={s.logo} alt="" className="h-8 w-8 rounded object-cover" />
                      ) : null}
                      <div className="min-w-0">
                        <div>{s.name}</div>
                        {(s.contact_name || s.phone) && (
                          <div className="text-xs font-normal text-muted-foreground">
                            {[s.contact_name, s.phone, s.instagram && `@${s.instagram}`, s.telegram]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </div>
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
                  <Td>{commissionLabel(s)}</Td>
                  <Td>
                    <div className="space-y-1.5">
                      <div
                        className={
                          s.status === "active"
                            ? "font-semibold text-emerald-600"
                            : s.status === "draft"
                              ? "font-semibold text-amber-600"
                              : "text-muted-foreground"
                        }
                      >
                        {s.status === "active"
                          ? "На сайте"
                          : s.status === "draft"
                            ? "Ждёт публикации"
                            : "Скрыт"}
                      </div>
                      {s.status === "paused" && s.status_note && (
                        <div className="max-w-48 text-xs text-muted-foreground">Причина: {s.status_note}</div>
                      )}
                      {(() => {
                        const r = s.status !== "active" ? ready[s.id] : undefined;
                        if (!r) return null;
                        const sc = readinessScore(r);
                        return <div className="text-xs text-muted-foreground">Готово {sc.done} из {sc.total}</div>;
                      })()}
                      {s.status === "active" ? (
                        <Btn variant="outline" onClick={() => setHide(s)}>
                          <EyeOff className="h-4 w-4" />
                          Скрыть
                        </Btn>
                      ) : (
                        <Btn onClick={() => void setStatus(s, "active")}>
                          <Send className="h-4 w-4" />
                          Опубликовать
                        </Btn>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <Btn variant="outline" onClick={() => setGroup(s)}>
                      <MessageCircle className="h-4 w-4" />
                      {groups.has(s.id) ? "Подключена" : "Подключить группу"}
                    </Btn>
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <a
                        href={`/admin/products?shop=${s.id}`}
                        title="Товары магазина"
                        aria-label="Товары магазина"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted"
                      >
                        <Package className="h-4 w-4" />
                      </a>
                      <a
                        href={`/shop/${s.slug}`}
                        target="_blank"
                        rel="noreferrer"
                        title={s.status === "active" ? "Страница магазина" : "Предпросмотр магазина"}
                        aria-label={s.status === "active" ? "Страница магазина" : "Предпросмотр магазина"}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-muted"
                      >
                        <Eye className="h-4 w-4" />
                      </a>
                      <Btn variant="ghost" onClick={() => setEdit(s)} aria-label="Изменить">
                        <Pencil className="h-4 w-4" />
                      </Btn>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {rows && rows.length > 0 && <Balances sellers={rows} />}
      {hide && (
        <HideDialog
          seller={hide}
          onClose={() => setHide(null)}
          onHide={(note) => void setStatus(hide, "paused", note)}
        />
      )}
      {group && (
        <Modal
          open
          onClose={() => {
            setGroup(null);
            void load();
          }}
          title={`Группа заказов: ${group.name}`}
        >
          <TelegramGroupSetup sellerId={group.id} shopName={group.name} />
        </Modal>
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


/** What a shop has filled in, in one line for the admin. */
function ReadinessLine({ r }: { r: Readiness }) {
  const score = readinessScore(r);
  return (
    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      <span className={score.ready ? "font-semibold text-emerald-600" : "font-semibold text-amber-700 dark:text-amber-400"}>
        {score.ready ? "Готов к публикации" : `Готово ${score.done} из ${score.total}`}
      </span>
      <span className="text-muted-foreground">
        Товаров: {r.active_products}, с фото: {r.with_photo}, в наличии: {r.in_stock}
      </span>
      {readinessItems(r)
        .filter((i) => !i.label.startsWith("Хотя бы"))
        .map((i) => (
          <span key={i.label} className={i.done ? "text-emerald-600" : "text-muted-foreground"}>
            {i.done ? "✓" : "✗"} {i.label.replace(" (от 20 знаков)", "").replace(" для заказов", "")}
          </span>
        ))}
    </div>
  );
}

/** Hiding a shop asks for a reason; the seller sees it in the cabinet and in their Telegram group. */
function HideDialog({
  seller,
  onClose,
  onHide,
}: {
  seller: Seller;
  onClose: () => void;
  onHide: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  return (
    <Modal open onClose={onClose} title={`Скрыть «${seller.name}» с сайта?`}>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Магазин и его товары пропадут у покупателей. Причину продавец увидит в кабинете и в своей
          группе Telegram, если она подключена.
        </p>
        <Area
          label="Причина (необязательно)"
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Например: размытые фото товаров, нет описания"
        />
        <div className="flex justify-end gap-2">
          <Btn variant="outline" onClick={onClose}>
            Отмена
          </Btn>
          <Btn variant="danger" onClick={() => onHide(note)}>
            <EyeOff className="h-4 w-4" />
            Скрыть
          </Btn>
        </div>
      </div>
    </Modal>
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
          Ставка комиссии фиксируется в каждом заказе в день покупки. Если поменять её здесь, старые
          заказы не пересчитаются.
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

function Balances({ sellers }: { sellers: Seller[] }) {
  const [rows, setRows] = useState<SellerBalance[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [pay, setPay] = useState<SellerBalance | null>(null);
  const load = async () => {
    const r = await supabase.rpc("seller_balances");
    if (r.error) {
      setErr(r.error);
      return;
    }
    setErr(null);
    setRows(r.data ?? []);
  };
  useEffect(() => {
    void load();
  }, [sellers.length]);
  const n = (v: number) => formatUZS(Number(v));
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold">Расчёты с продавцами</h2>
      <p className="mb-3 max-w-2xl text-sm text-muted-foreground">
        «Продано» и «Комиссия» считаются по доставленным заказам. «К выплате» — то, что магазин
        заработал минус уже выплаченное. «В пути» — части заказов, которые ещё не доставлены.
        «Получил сам» — заказы, которые покупатель оплатил магазину напрямую (магазин отметил
        «Оплачено»): их Nuqta не выплачивает, а комиссия с них вычитается из «К выплате».
      </p>
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Магазин</Th>
              <Th>Продано</Th>
              <Th>Комиссия Nuqta</Th>
              <Th>Выплачено</Th>
              <Th>К выплате</Th>
              <Th>В пути</Th>
              <Th>Получил сам</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.seller_id}>
                <Td className="font-semibold">{b.seller_name}</Td>
                <Td>{n(b.earned_total)}</Td>
                <Td>{n(b.earned_commission)}</Td>
                <Td>{n(b.paid)}</Td>
                <Td className={Number(b.due) > 0 ? "font-bold text-primary" : ""}>{n(b.due)}</Td>
                <Td className="text-muted-foreground">{n(b.pending_payout)}</Td>
                <Td className="text-muted-foreground">{n(b.collected_by_shop)}</Td>
                <Td>
                  <Btn variant="outline" onClick={() => setPay(b)}>
                    <Banknote className="h-4 w-4" />
                    Выплаты
                  </Btn>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {pay && <Payouts balance={pay} onClose={() => setPay(null)} onChanged={() => void load()} />}
    </section>
  );
}

function Payouts({
  balance,
  onClose,
  onChanged,
}: {
  balance: SellerBalance;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [list, setList] = useState<SellerPayout[] | null>(null);
  const [due, setDue] = useState(Number(balance.due));
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const [p, b] = await Promise.all([
      supabase
        .from("seller_payouts")
        .select("*")
        .eq("seller_id", balance.seller_id)
        .order("paid_on", { ascending: false })
        .limit(100),
      supabase.rpc("seller_balances"),
    ]);
    if (p.error) {
      toast.error(sellerError(p.error.message));
      setList([]);
      return;
    }
    setList(p.data ?? []);
    const mine = (b.data ?? []).find((r) => r.seller_id === balance.seller_id);
    if (mine) setDue(Number(mine.due));
  };
  useEffect(() => {
    void load();
  }, [balance.seller_id]);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const amount = parsePayoutAmount(String(f.get("amount") ?? ""));
    if (amount === null) {
      toast.error("Введите сумму больше нуля");
      return;
    }
    if (
      amount > due &&
      !confirm(`Сумма больше, чем к выплате (${formatUZS(due)}). Записать всё равно?`)
    )
      return;
    setBusy(true);
    const r = await supabase.from("seller_payouts").insert({
      seller_id: balance.seller_id,
      amount,
      paid_on: String(f.get("paid_on") || "") || undefined,
      note: String(f.get("note") ?? "").trim() || null,
    });
    setBusy(false);
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    toast.success("Выплата записана");
    form.reset();
    void load();
    onChanged();
  };
  const remove = async (p: SellerPayout) => {
    if (!confirm(`Удалить запись о выплате ${formatUZS(Number(p.amount))} от ${p.paid_on}?`))
      return;
    const r = await supabase.from("seller_payouts").delete().eq("id", p.id);
    if (r.error) {
      toast.error(sellerError(r.error.message));
      return;
    }
    void load();
    onChanged();
  };
  return (
    <Modal open onClose={onClose} title={`Выплаты: ${balance.seller_name}`}>
      <p className="mb-3 text-sm">
        К выплате сейчас: <b>{formatUZS(due)}</b>
      </p>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Сумма, сум *"
          name="amount"
          inputMode="numeric"
          required
          placeholder={String(due > 0 ? due : "")}
        />
        <Field
          label="Дата"
          name="paid_on"
          type="date"
          defaultValue={new Date().toISOString().slice(0, 10)}
        />
        <Field label="Комментарий" name="note" maxLength={300} placeholder="Наличными, перевод…" />
        <div className="flex justify-end sm:col-span-3">
          <Btn type="submit" disabled={busy}>
            {busy ? "Записываем…" : "Записать выплату"}
          </Btn>
        </div>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">
        Здесь только запись о выплате. Деньги вы переводите сами; продавец видит эту запись в своём
        кабинете.
      </p>
      <div className="mt-4 border-t pt-3">
        {!list ? (
          <Loading />
        ) : !list.length ? (
          <p className="text-sm text-muted-foreground">Выплат пока не было.</p>
        ) : (
          <ul className="space-y-1">
            {list.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm"
              >
                <span>
                  {p.paid_on}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
                <span className="flex items-center gap-2">
                  <b>{formatUZS(Number(p.amount))}</b>
                  <Btn variant="ghost" onClick={() => void remove(p)} aria-label="Удалить">
                    <Trash2 className="h-4 w-4" />
                  </Btn>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
