import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Empty, ErrorBox, Loading, PageHeader, Select } from "@/components/admin/ui";
import { AssemblyPointCard } from "@/components/seller/AssemblyPointCard";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { formatUZS } from "@/lib/format";
import {
  PART_STATUSES,
  partClass,
  partLabel,
  sellerError,
  useCurrentSeller,
  type SellerOrder,
} from "@/lib/sellers";
import { PAY_METHODS, payMethodLabel, toolsError } from "@/lib/sellerTools";
import { tr, trf } from "@/lib/tr";

export const Route = createFileRoute("/seller/")({ component: Page });

type Line = Database["public"]["Tables"]["order_items"]["Row"];
type OrderInfo = {
  number: number;
  created_at: string;
  customer_name: string;
  phone: string;
  address: string | null;
  comment: string | null;
};
type Part = SellerOrder & { orders: OrderInfo | null };

const OPEN = ["new", "confirmed", "rejected"];

function Page() {
  const { seller } = useCurrentSeller();
  const [parts, setParts] = useState<Part[] | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [filter, setFilter] = useState("open");
  const load = async () => {
    const r = await supabase
      .from("seller_orders")
      .select("*, orders(number,created_at,customer_name,phone,address,comment)")
      .eq("seller_id", seller.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (r.error) {
      setErr(r.error);
      return;
    }
    const list = r.data as unknown as Part[];
    const ids = list.map((p) => p.order_id);
    const l = ids.length
      ? await supabase
          .from("order_items")
          .select("*")
          .eq("seller_id", seller.id)
          .in("order_id", ids)
      : { data: [] as Line[], error: null };
    if (l.error) {
      setErr(l.error);
      return;
    }
    setErr(null);
    setParts(list);
    setLines(l.data ?? []);
  };
  useEffect(() => {
    void load();
  }, [seller.id]);
  const shown = (parts ?? []).filter(
    (p) => filter === "all" || (filter === "open" ? OPEN.includes(p.status) : p.status === filter),
  );
  const waiting = (parts ?? []).filter((p) => p.status === "new").length;
  return (
    <div>
      <PageHeader
        title={tr("Заказы")}
        actions={
          <div className="w-52">
            <Select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              aria-label={tr("Фильтр")}
            >
              <option value="open">{tr("В работе")}</option>
              <option value="all">{tr("Все")}</option>
              {PART_STATUSES.map((k) => (
                <option key={k} value={k}>
                  {tr(partLabel(k))}
                </option>
              ))}
            </Select>
          </div>
        }
      />
      <AssemblyPointCard />
      {waiting > 0 && (
        <p className="mb-3 rounded-xl bg-primary/10 p-3 text-sm font-medium text-primary">
          {trf(
            "Новых заказов: {count}. Подтвердите их и привезите вещи в точку сборки в течение 24 часов.",
            { count: waiting },
          )}
        </p>
      )}
      {err ? (
        <ErrorBox error={err} />
      ) : !parts ? (
        <Loading />
      ) : !shown.length ? (
        <Empty text={tr("Заказов нет")} />
      ) : (
        <div className="space-y-3">
          {shown.map((p) => (
            <PartCard
              key={p.id}
              part={p}
              lines={lines.filter((l) => l.order_id === p.order_id)}
              own={seller.is_own}
              onChange={() => void load()}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PartCard({
  part,
  lines,
  own,
  onChange,
}: {
  part: Part;
  lines: Line[];
  own: boolean;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState("payme");
  const paid = async (on: boolean) => {
    setBusy(true);
    const r = await supabase.rpc("seller_set_part_paid", {
      _part: part.id,
      _paid: on,
      _method: on ? method : null,
    });
    setBusy(false);
    if (r.error) {
      toast.error(tr(toolsError(r.error.message)));
      return;
    }
    toast.success(on ? tr("Отмечено: покупатель оплатил") : tr("Отметка об оплате снята"));
    onChange();
  };
  const o = part.orders;
  const set = async (status: string) => {
    let note: string | null = null;
    if (status === "rejected") {
      note = prompt(tr("Что случилось? Например: нет размера M, будет через 3 дня"));
      if (note === null) return;
    }
    setBusy(true);
    const r = await supabase.rpc("seller_set_part_status", {
      _part: part.id,
      _status: status,
      _note: note,
    });
    setBusy(false);
    if (r.error) {
      toast.error(tr(sellerError(r.error.message)));
      return;
    }
    toast.success(tr(partLabel(status)));
    onChange();
  };
  const closed = part.status === "cancelled";
  return (
    <div className={`rounded-2xl border bg-card p-4 ${closed ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="text-lg font-bold">
            {trf("Заказ #{number}", { number: o?.number ?? part.order_number ?? "—" })}
          </div>
          <div className="text-xs text-muted-foreground">
            {new Date(o?.created_at ?? part.created_at).toLocaleString()}
          </div>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${partClass(part.status)}`}
        >
          {tr(partLabel(part.status))}
        </span>
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-3">
            <span>
              {l.name}
              {l.size ? `, ${l.size}` : ""}
              {l.color ? `, ${l.color}` : ""} × {l.quantity}
            </span>
            <span className="whitespace-nowrap">{formatUZS(Number(l.price) * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-end gap-3 border-t pt-2 text-sm">
        {Number(part.discount) > 0 && (
          <span className="text-muted-foreground">
            {trf("скидка −{sum}", { sum: formatUZS(Number(part.discount)) })}
          </span>
        )}
        <span className="font-bold">
          {trf("Итого: {sum}", { sum: formatUZS(Number(part.total)) })}
        </span>
      </div>
      {Number(part.commission) > 0 && (
        <div className="text-right text-xs text-muted-foreground">
          {trf("Комиссия {percent}%: −{sum} · вам {payout}", {
            percent: Number(part.commission_percent),
            sum: formatUZS(Number(part.commission)),
            payout: formatUZS(Number(part.payout)),
          })}
        </div>
      )}
      {o && (
        <div className="mt-2 text-sm text-muted-foreground">
          {tr("Покупатель:")} {o.customer_name} ·{" "}
          <a className="text-primary" href={`tel:${o.phone}`}>
            {o.phone}
          </a>
          {o.address ? ` · ${o.address}` : ""}
          {o.comment ? ` · «${o.comment}»` : ""}
        </div>
      )}
      {part.seller_note && (
        <div className="mt-1 text-sm">
          {tr("Ваш комментарий:")} {part.seller_note}
        </div>
      )}
      {!own &&
        (part.paid_at ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {tr("Оплачено")} · {tr(payMethodLabel(part.paid_method))}
            </span>
            <span className="text-xs text-muted-foreground">
              {new Date(part.paid_at).toLocaleString()}
            </span>
            <button
              type="button"
              disabled={busy}
              className="text-xs text-muted-foreground underline"
              onClick={() => void paid(false)}
            >
              {tr("снять отметку")}
            </button>
          </div>
        ) : (
          !closed &&
          part.status !== "rejected" && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">{tr("Покупатель заплатил вам?")}</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                aria-label={tr("Способ оплаты")}
                className="h-9 rounded-lg border bg-background px-2 text-sm"
              >
                {PAY_METHODS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {tr(m.label)}
                  </option>
                ))}
              </select>
              <Btn variant="outline" disabled={busy} onClick={() => void paid(true)}>
                {tr("Оплачено")}
              </Btn>
            </div>
          )
        ))}
      {!closed && (
        <div className="mt-3 flex flex-wrap gap-2">
          {part.status !== "confirmed" && part.status !== "handed_over" && (
            <Btn disabled={busy} onClick={() => void set("confirmed")}>
              {tr("Подтвердить")}
            </Btn>
          )}
          {part.status !== "handed_over" && (
            <Btn
              disabled={busy}
              variant={part.status === "confirmed" ? "primary" : "outline"}
              onClick={() => void set("handed_over")}
            >
              {tr("Передан на склад")}
            </Btn>
          )}
          {part.status !== "rejected" && part.status !== "handed_over" && (
            <Btn
              disabled={busy}
              variant="outline"
              className="text-destructive"
              onClick={() => void set("rejected")}
            >
              {tr("Нет в наличии")}
            </Btn>
          )}
          {(part.status === "handed_over" || part.status === "rejected") && (
            <Btn disabled={busy} variant="ghost" onClick={() => void set("confirmed")}>
              {tr("Вернуть в «Подтверждён»")}
            </Btn>
          )}
        </div>
      )}
    </div>
  );
}
