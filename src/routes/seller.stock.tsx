import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, ClipboardList, Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Btn,
  Empty,
  ErrorBox,
  Field,
  Loading,
  Modal,
  PageHeader,
  Select,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentSeller } from "@/lib/sellers";
import {
  isLowStock,
  moveLabel,
  optionKey,
  optionLabel,
  parseMoveQty,
  reasonsFor,
  stockOptions,
  toolsError,
  type StockOption,
} from "@/lib/sellerTools";
import { tr, trf } from "@/lib/tr";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/seller/stock")({ component: Page });

type Variant = { id: string; size: string | null; color: string | null; stock: number };
type Prod = {
  id: string;
  name_ru: string;
  sku: string;
  sizes: string[];
  colors: string[];
  is_active: boolean;
  inventory: { quantity: number } | { quantity: number }[] | null;
  product_variants: Variant[];
};
type Move = {
  id: string;
  product_id: string;
  size: string | null;
  color: string | null;
  change: number;
  quantity_after: number;
  reason: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
  products: { name_ru: string } | null;
};

const total = (p: Prod) =>
  Array.isArray(p.inventory) ? (p.inventory[0]?.quantity ?? 0) : (p.inventory?.quantity ?? 0);

function Page() {
  const { seller, reload } = useCurrentSeller();
  const [rows, setRows] = useState<Prod[] | null>(null);
  const [moves, setMoves] = useState<Move[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [q, setQ] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [tab, setTab] = useState<"stock" | "history">("stock");
  const [move, setMove] = useState<{ p: Prod; o: StockOption; sign: 1 | -1 } | null>(null);
  const [count, setCount] = useState<Prod | null>(null);
  const threshold = seller.low_stock_threshold ?? 2;
  const load = async () => {
    const [p, m, u] = await Promise.all([
      supabase
        .from("products")
        .select(
          "id,name_ru,sku,sizes,colors,is_active,inventory(quantity),product_variants(id,size,color,stock)",
        )
        .eq("seller_id", seller.id)
        .order("name_ru"),
      supabase
        .from("seller_stock_moves")
        .select(
          "id,product_id,size,color,change,quantity_after,reason,note,created_by,created_at,products(name_ru)",
        )
        .eq("seller_id", seller.id)
        .order("created_at", { ascending: false })
        .limit(150),
      supabase.auth.getSession(),
    ]);
    if (p.error) {
      setErr(p.error);
      return;
    }
    setErr(null);
    setRows(p.data as unknown as Prod[]);
    setMoves((m.data ?? []) as unknown as Move[]);
    setMe(u.data.session?.user.id ?? null);
  };
  useEffect(() => {
    void load();
  }, [seller.id]);

  const view = useMemo(() => {
    return (rows ?? []).map((p) => {
      const byKey = new Map(p.product_variants.map((v) => [optionKey(v), v.stock]));
      const opts = stockOptions(p.sizes, p.colors).map((o) => ({
        o,
        qty: byKey.get(optionKey(o)),
      }));
      const tracked = p.product_variants.length > 0;
      const low = tracked
        ? opts.filter((x) => isLowStock(x.qty ?? 0, threshold)).length
        : isLowStock(total(p), threshold)
          ? 1
          : 0;
      return { p, opts, tracked, low };
    });
  }, [rows, threshold]);
  const lowCount = view.filter((v) => v.low > 0 && v.p.is_active).length;
  const shown = view.filter(
    (v) =>
      (!onlyLow || v.low > 0) &&
      (!q || `${v.p.name_ru} ${v.p.sku}`.toLowerCase().includes(q.toLowerCase())),
  );

  const saveThreshold = async () => {
    const t = prompt(
      tr("Предупреждать, когда остаётся столько штук или меньше:"),
      String(threshold),
    );
    if (t === null) return;
    const n = Number(t.trim());
    if (!Number.isInteger(n) || n < 0 || n > 1000) {
      toast.error(tr("Введите число от 0 до 1000"));
      return;
    }
    const r = await supabase.rpc("seller_set_low_stock", { _seller: seller.id, _threshold: n });
    if (r.error) {
      toast.error(tr(toolsError(r.error.message)));
      return;
    }
    toast.success(trf("Предупреждение при остатке {count} шт. и меньше", { count: n }));
    reload();
  };

  return (
    <div>
      <PageHeader
        title={tr("Склад")}
        actions={
          <div className="flex gap-2">
            <Btn variant={tab === "stock" ? "primary" : "outline"} onClick={() => setTab("stock")}>
              {tr("Остатки")}
            </Btn>
            <Btn
              variant={tab === "history" ? "primary" : "outline"}
              onClick={() => setTab("history")}
            >
              {tr("История")}
            </Btn>
          </div>
        }
      />
      {lowCount > 0 && (
        <button
          type="button"
          onClick={() => {
            setTab("stock");
            setOnlyLow(true);
          }}
          className="mb-3 flex w-full items-center gap-2 rounded-xl bg-amber-500/15 p-3 text-left text-sm font-medium text-amber-800 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {trf(
            "Заканчивается товаров на сайте: {count}. Пополните остаток или скройте товар, чтобы покупатель не заказал то, чего нет.",
            { count: lowCount },
          )}
        </button>
      )}
      {err ? (
        <ErrorBox error={err} />
      ) : !rows ? (
        <Loading />
      ) : tab === "history" ? (
        <History moves={moves} me={me} />
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={tr("Поиск по названию или артикулу")}
              className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm"
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={onlyLow}
                onChange={(e) => setOnlyLow(e.target.checked)}
              />
              {tr("Только заканчивается")}
            </label>
            <button
              type="button"
              className="text-sm text-primary underline"
              onClick={() => void saveThreshold()}
            >
              {trf("Порог: {count} шт.", { count: threshold })}
            </button>
          </div>
          {!shown.length ? (
            <Empty text={onlyLow ? tr("Всего хватает") : tr("Товаров нет")} />
          ) : (
            <div className="space-y-3">
              {shown.map(({ p, opts, tracked, low }) => (
                <div
                  key={p.id}
                  className={cn("rounded-2xl border bg-card p-4", !p.is_active && "opacity-70")}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold">{p.name_ru}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.sku} · {trf("всего {count} шт.", { count: total(p) })}
                        {!p.is_active ? ` · ${tr("скрыт")}` : ""}
                      </div>
                    </div>
                    <Btn variant="outline" onClick={() => setCount(p)}>
                      <ClipboardList className="mr-1 h-4 w-4" />
                      {tr("Пересчёт")}
                    </Btn>
                  </div>
                  {!tracked && (
                    <p className="mt-2 text-xs text-muted-foreground">
                      {tr(
                        "Остаток по размерам ещё не заведён. Нажмите «Пересчёт» и впишите, сколько штук каждого размера и цвета лежит у вас.",
                      )}
                    </p>
                  )}
                  <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {opts.map(({ o, qty }) => {
                      const warn = tracked && isLowStock(qty ?? 0, threshold);
                      return (
                        <div
                          key={optionKey(o)}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl border px-3 py-2",
                            warn && "border-amber-500/60 bg-amber-500/10",
                          )}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm">{tr(optionLabel(o))}</div>
                            <div
                              className={cn(
                                "text-lg font-bold",
                                warn && "text-amber-700 dark:text-amber-300",
                              )}
                            >
                              {tracked ? (qty ?? 0) : "—"}
                              {warn && (
                                <span className="ml-1 text-xs font-medium">{tr("мало")}</span>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              aria-label={trf("Убавить {option}", { option: tr(optionLabel(o)) })}
                              className="grid h-10 w-10 place-items-center rounded-full border text-destructive disabled:opacity-40"
                              disabled={!tracked || !qty}
                              onClick={() => setMove({ p, o, sign: -1 })}
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label={trf("Добавить {option}", { option: tr(optionLabel(o)) })}
                              className="grid h-10 w-10 place-items-center rounded-full border text-emerald-700 dark:text-emerald-300"
                              onClick={() => (tracked ? setMove({ p, o, sign: 1 }) : setCount(p))}
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {!tracked && low > 0 && (
                    <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                      {trf("Всего осталось {count} шт.", { count: total(p) })}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {move && (
        <MoveDialog
          {...move}
          onClose={() => setMove(null)}
          onDone={() => {
            setMove(null);
            void load();
          }}
        />
      )}
      {count && (
        <CountDialog
          p={count}
          onClose={() => setCount(null)}
          onDone={() => {
            setCount(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function MoveDialog({
  p,
  o,
  sign,
  onClose,
  onDone,
}: {
  p: Prod;
  o: StockOption;
  sign: 1 | -1;
  onClose: () => void;
  onDone: () => void;
}) {
  const reasons = reasonsFor(sign);
  const [reason, setReason] = useState<string>(reasons[0]!.key);
  const [qty, setQty] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const n = parseMoveQty(qty);
    if (!n) {
      toast.error(tr("Количество: целое число от 1"));
      return;
    }
    setBusy(true);
    const r = await supabase.rpc("seller_stock_move", {
      _product: p.id,
      _size: o.size,
      _color: o.color,
      _delta: sign * n,
      _reason: reason,
      _note: note.trim() || null,
    });
    setBusy(false);
    if (r.error) {
      toast.error(tr(toolsError(r.error.message)));
      return;
    }
    toast.success(
      trf("{option}: теперь {count} шт.", {
        option: tr(optionLabel(o)),
        count: r.data?.[0]?.variant_quantity ?? "",
      }),
    );
    onDone();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={`${sign > 0 ? tr("Добавить") : tr("Убрать")}: ${p.name_ru}, ${tr(optionLabel(o))}`}
    >
      <div className="space-y-3">
        <Select label={tr("Причина")} value={reason} onChange={(e) => setReason(e.target.value)}>
          {reasons.map((r) => (
            <option key={r.key} value={r.key}>
              {tr(r.label)}
            </option>
          ))}
        </Select>
        <Field
          label={tr("Сколько штук")}
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
        <Field
          label={tr("Комментарий (необязательно)")}
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Btn variant="outline" onClick={onClose}>
            {tr("Отмена")}
          </Btn>
          <Btn disabled={busy} onClick={() => void save()}>
            {tr("Сохранить")}
          </Btn>
        </div>
      </div>
    </Modal>
  );
}

function CountDialog({ p, onClose, onDone }: { p: Prod; onClose: () => void; onDone: () => void }) {
  const opts = stockOptions(p.sizes, p.colors);
  const byKey = new Map(p.product_variants.map((v) => [optionKey(v), v.stock]));
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      opts.map((o) => {
        const k = optionKey(o);
        const known = byKey.get(k);
        // A product without sizes: start from its current total.
        const start = known ?? (opts.length === 1 ? total(p) : 0);
        return [k, String(start)];
      }),
    ),
  );
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const rows = opts.map((o) => ({
      size: o.size,
      color: o.color,
      quantity: Number(vals[optionKey(o)]),
    }));
    if (rows.some((r) => !Number.isInteger(r.quantity) || r.quantity < 0 || r.quantity > 100000)) {
      toast.error(tr("Везде нужно целое число от 0"));
      return;
    }
    setBusy(true);
    const r = await supabase.rpc("seller_stock_count", { _product: p.id, _rows: rows });
    setBusy(false);
    if (r.error) {
      toast.error(tr(toolsError(r.error.message)));
      return;
    }
    toast.success(trf("Пересчёт сохранён: всего {count} шт.", { count: r.data ?? "" }));
    onDone();
  };
  const sum = opts.reduce((s, o) => s + (Number(vals[optionKey(o)]) || 0), 0);
  return (
    <Modal open onClose={onClose} title={trf("Пересчёт: {name}", { name: p.name_ru })}>
      <p className="mb-3 text-sm text-muted-foreground">
        {trf(
          "Впишите, сколько штук лежит у вас сейчас. Остаток на сайте станет суммой: {sum} шт. (было {was}).",
          { sum, was: total(p) },
        )}
      </p>
      <div className="grid max-h-[50vh] gap-2 overflow-y-auto sm:grid-cols-2">
        {opts.map((o) => (
          <Field
            key={optionKey(o)}
            label={tr(optionLabel(o))}
            inputMode="numeric"
            value={vals[optionKey(o)] ?? "0"}
            onChange={(e) =>
              setVals((v) => ({ ...v, [optionKey(o)]: e.target.value.replace(/\D/g, "") }))
            }
          />
        ))}
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <Btn variant="outline" onClick={onClose}>
          {tr("Отмена")}
        </Btn>
        <Btn disabled={busy} onClick={() => void save()}>
          {tr("Сохранить")}
        </Btn>
      </div>
    </Modal>
  );
}

function History({ moves, me }: { moves: Move[]; me: string | null }) {
  if (!moves.length) return <Empty text={tr("Изменений пока нет")} />;
  const who = (m: Move) =>
    m.reason.startsWith("order")
      ? tr("сайт")
      : m.created_by === me
        ? tr("вы")
        : tr("другой сотрудник или Nuqta");
  return (
    <div className="overflow-x-auto rounded-2xl border bg-card">
      <table className="w-full text-sm">
        <thead className="border-b bg-muted/50">
          <tr className="text-left text-xs uppercase text-muted-foreground">
            <th className="px-3 py-2">{tr("Когда")}</th>
            <th className="px-3 py-2">{tr("Товар")}</th>
            <th className="px-3 py-2">{tr("Изменение")}</th>
            <th className="px-3 py-2">{tr("Причина")}</th>
            <th className="px-3 py-2">{tr("Кто")}</th>
          </tr>
        </thead>
        <tbody>
          {moves.map((m) => (
            <tr key={m.id} className="border-b last:border-0">
              <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                {new Date(m.created_at).toLocaleString()}
              </td>
              <td className="px-3 py-2">
                {m.products?.name_ru ?? "—"}
                <div className="text-xs text-muted-foreground">{tr(optionLabel(m))}</div>
              </td>
              <td className="whitespace-nowrap px-3 py-2">
                <span
                  className={
                    m.change > 0 ? "text-emerald-700 dark:text-emerald-300" : "text-destructive"
                  }
                >
                  {m.change > 0 ? `+${m.change}` : m.change}
                </span>{" "}
                → {m.quantity_after}
              </td>
              <td className="px-3 py-2">
                {tr(moveLabel(m.reason))}
                {m.note && <div className="text-xs text-muted-foreground">{m.note}</div>}
              </td>
              <td className="px-3 py-2 text-muted-foreground">{who(m)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
