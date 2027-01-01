import { createFileRoute } from "@tanstack/react-router";
import { Check, ExternalLink, Mail, Phone, X } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Loading, PageHeader, Select } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { telHref } from "@/lib/contacts";
import { applicationError } from "@/lib/sellerSignup";
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABEL,
  ITEMS_RANGE_LABEL,
  SELLER_CATEGORY_LABEL,
  SELLER_TERMS,
  type ApplicationStatus,
  type ItemsRange,
  type SellerCategory,
} from "@/lib/sellerApplication";
import type { Database } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/seller-applications")({ component: Page });

type Row = Database["public"]["Tables"]["seller_applications"]["Row"];

const STATUS_CLASS: Record<ApplicationStatus, string> = {
  new: "bg-primary/10 text-primary",
  contacted: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  accepted: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  rejected: "bg-muted text-muted-foreground",
};
const LANG: Record<string, string> = { ru: "русский", uz: "узбекский", en: "английский" };

function Page() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [filter, setFilter] = useState<ApplicationStatus | "all">("all");
  const load = async () => {
    const r = await supabase
      .from("seller_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (r.error) {
      setErr(r.error);
      return;
    }
    setRows(r.data ?? []);
  };
  useEffect(() => {
    void load();
  }, []);

  const update = async (row: Row, patch: Partial<Pick<Row, "status" | "admin_note">>) => {
    const r = await supabase.from("seller_applications").update(patch).eq("id", row.id);
    if (r.error) {
      toast.error(r.error.message);
      return;
    }
    setRows((list) => list?.map((x) => (x.id === row.id ? { ...x, ...patch } : x)) ?? null);
    window.dispatchEvent(new Event("seller-applications-changed"));
  };

  const shown = rows?.filter((r) => filter === "all" || r.status === filter) ?? [];
  const counts = Object.fromEntries(
    APPLICATION_STATUSES.map((s) => [s, rows?.filter((r) => r.status === s).length ?? 0]),
  );
  return (
    <div>
      <PageHeader
        title="Старые заявки продавцов"
        actions={
          <a
            href="/sellers"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Страница для продавцов <ExternalLink className="h-3.5 w-3.5" />
          </a>
        }
      />
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        Заявки, которые пришли со старой страницы /sell. Теперь магазины открываются сами на странице
        /sellers и ждут публикации в разделе «Продавцы». Здесь можно позвонить и нажать «Одобрить»:
        магазин создастся и сразу будет на сайте. Первые {SELLER_TERMS.freeShops} магазинов работают{" "}
        {SELLER_TERMS.freeMonths} месяца без комиссии, потом {SELLER_TERMS.commissionPercent}%.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        {(["all", ...APPLICATION_STATUSES] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              filter === s
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:border-primary",
            )}
          >
            {s === "all"
              ? `Все (${rows?.length ?? 0})`
              : `${APPLICATION_STATUS_LABEL[s]} (${counts[s]})`}
          </button>
        ))}
      </div>
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : !shown.length ? (
        <Empty text={rows.length ? "Таких заявок нет" : "Заявок пока нет"} />
      ) : (
        <div className="grid gap-3">
          {shown.map((r) => (
            <Card key={r.id} row={r} onUpdate={(p) => void update(r, p)} onDecided={() => void load()} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Three months from today: the free period of the first shops. */
function freeUntilDefault(): string {
  const d = new Date();
  d.setMonth(d.getMonth() + SELLER_TERMS.freeMonths);
  return d.toISOString().slice(0, 10);
}

function Card({
  row,
  onUpdate,
  onDecided,
}: {
  row: Row;
  onUpdate: (p: Partial<Pick<Row, "status" | "admin_note">>) => void;
  onDecided: () => void;
}) {
  const [note, setNote] = useState(row.admin_note ?? "");
  const [mode, setMode] = useState<"" | "approve" | "reject">("");
  const [commission, setCommission] = useState(String(SELLER_TERMS.commissionPercent));
  const [freeUntil, setFreeUntil] = useState(freeUntilDefault());
  const [busy, setBusy] = useState(false);
  const approve = async () => {
    setBusy(true);
    const r = await supabase.rpc("admin_approve_seller_application", {
      _id: row.id,
      _commission: Number(commission),
      _free_until: freeUntil || null,
    });
    setBusy(false);
    if (r.error) {
      toast.error(applicationError(r.error.message));
      return;
    }
    toast.success(
      row.user_id
        ? "Магазин создан, кабинет продавца открыт для его аккаунта"
        : "Магазин создан. Аккаунта у заявки нет: привяжите почту в разделе «Продавцы»",
    );
    window.dispatchEvent(new Event("seller-applications-changed"));
    onDecided();
  };
  const reject = async () => {
    setBusy(true);
    const r = await supabase.rpc("admin_reject_seller_application", { _id: row.id, _note: note.trim() || null });
    setBusy(false);
    if (r.error) {
      toast.error(applicationError(r.error.message));
      return;
    }
    toast.success("Заявка отклонена");
    window.dispatchEvent(new Event("seller-applications-changed"));
    onDecided();
  };
  const open = !row.seller_id && (row.status === "new" || row.status === "contacted");
  const status = row.status as ApplicationStatus;
  const cats = row.categories
    .map((c) => SELLER_CATEGORY_LABEL[c as SellerCategory]?.ru ?? c)
    .join(", ");
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">{row.shop_name}</h3>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-semibold",
                STATUS_CLASS[status] ?? "bg-muted",
              )}
            >
              {APPLICATION_STATUS_LABEL[status] ?? row.status}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {new Date(row.created_at).toLocaleString("ru-RU", {
              dateStyle: "medium",
              timeStyle: "short",
            })}
            {row.locale ? ` · язык страницы: ${LANG[row.locale] ?? row.locale}` : ""}
          </p>
        </div>
        <div className="w-44">
          <Select
            value={status}
            disabled={!!row.seller_id}
            onChange={(e) => onUpdate({ status: e.target.value })}
          >
            {APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {APPLICATION_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline text-muted-foreground">Контакт: </dt>
          <dd className="inline font-medium">{row.contact_name}</dd>
        </div>
        <div>
          <dt className="inline text-muted-foreground">Телефон: </dt>
          <dd className="inline">
            <a
              href={telHref(row.phone)}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
            >
              <Phone className="h-3.5 w-3.5" />
              {row.phone}
            </a>
          </dd>
        </div>
        <div>
          <dt className="inline text-muted-foreground">Аккаунт: </dt>
          <dd className="inline">
            {row.email ? (
              <span className="inline-flex items-center gap-1 font-medium">
                <Mail className="h-3.5 w-3.5" />
                {row.email}
              </span>
            ) : (
              <span className="text-muted-foreground">нет (заявка без входа)</span>
            )}
          </dd>
        </div>
        {row.instagram && (
          <div>
            <dt className="inline text-muted-foreground">Instagram: </dt>
            <dd className="inline">
              <a
                href={`https://www.instagram.com/${encodeURIComponent(row.instagram)}/`}
                target="_blank"
                rel="noreferrer noopener"
                className="text-primary hover:underline"
              >
                @{row.instagram}
              </a>
            </dd>
          </div>
        )}
        {row.telegram && (
          <div>
            <dt className="inline text-muted-foreground">Telegram: </dt>
            <dd className="inline">
              <a
                href={`https://t.me/${encodeURIComponent(row.telegram)}`}
                target="_blank"
                rel="noreferrer noopener"
                className="text-primary hover:underline"
              >
                @{row.telegram}
              </a>
            </dd>
          </div>
        )}
        {cats && (
          <div>
            <dt className="inline text-muted-foreground">Продаёт: </dt>
            <dd className="inline">{cats}</dd>
          </div>
        )}
        {row.items_range && (
          <div>
            <dt className="inline text-muted-foreground">Вещей: </dt>
            <dd className="inline">
              {ITEMS_RANGE_LABEL[row.items_range as ItemsRange]?.ru ?? row.items_range}
            </dd>
          </div>
        )}
      </dl>
      {row.comment && (
        <p className="mt-2 whitespace-pre-line rounded-lg bg-muted/50 p-2 text-sm">{row.comment}</p>
      )}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-56 flex-1 space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">
            Заметка (продавец увидит её, если заявку отклонят)
          </span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            className="h-10 w-full rounded-lg border bg-background px-3 text-sm outline-none focus:border-primary"
          />
        </label>
        <Btn
          variant="outline"
          disabled={note === (row.admin_note ?? "")}
          onClick={() => onUpdate({ admin_note: note.trim() || null })}
        >
          Сохранить
        </Btn>
      </div>
      {row.seller_id && (
        <p className="mt-3 rounded-lg bg-emerald-500/10 p-2 text-sm">
          Магазин создан.{" "}
          <Link to="/admin/sellers" className="font-semibold text-primary hover:underline">
            Открыть «Продавцы»
          </Link>
        </p>
      )}
      {open && (
        <div className="mt-3 border-t pt-3">
          {mode === "approve" ? (
            <div className="flex flex-wrap items-end gap-2">
              <label className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Комиссия, %</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={commission}
                  onChange={(e) => setCommission(e.target.value)}
                  className="h-10 w-24 rounded-lg border bg-background px-3 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Без комиссии до</span>
                <input
                  type="date"
                  value={freeUntil}
                  onChange={(e) => setFreeUntil(e.target.value)}
                  className="h-10 rounded-lg border bg-background px-3 text-sm"
                />
              </label>
              <Btn disabled={busy} onClick={() => void approve()}>
                <Check className="h-4 w-4" />
                Создать магазин
              </Btn>
              <Btn variant="ghost" onClick={() => setMode("")}>
                Отмена
              </Btn>
              {!row.user_id && (
                <p className="w-full text-xs text-muted-foreground">
                  У этой заявки нет аккаунта: после создания привяжите почту продавца в разделе «Продавцы».
                </p>
              )}
            </div>
          ) : mode === "reject" ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">
                Причина из поля «Заметка» будет видна продавцу.
              </span>
              <Btn variant="danger" disabled={busy} onClick={() => void reject()}>
                <X className="h-4 w-4" />
                Отклонить
              </Btn>
              <Btn variant="ghost" onClick={() => setMode("")}>
                Отмена
              </Btn>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Btn onClick={() => setMode("approve")}>
                <Check className="h-4 w-4" />
                Одобрить
              </Btn>
              <Btn variant="outline" onClick={() => setMode("reject")}>
                <X className="h-4 w-4" />
                Отклонить
              </Btn>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
