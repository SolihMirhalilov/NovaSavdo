import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Btn,
  Card,
  Empty,
  ErrorBox,
  Field,
  Loading,
  PageHeader,
  errMsg,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  bringBy,
  fetchAssemblyBoard,
  isPartLate,
  safeMapUrl,
  setPartReceived,
  type AssemblyPoint,
  type BoardOrder,
} from "@/lib/assembly";
import { partLabel } from "@/lib/sellers";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/assembly")({ component: Page });

const time = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Assembly point: which shops have brought their items, what is late, which orders are ready to pack. */
function Page() {
  const [board, setBoard] = useState<BoardOrder[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setBoard(await fetchAssemblyBoard(30));
    } catch (e) {
      setErr(e);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const mark = async (partId: string, received: boolean) => {
    setBusy(partId);
    try {
      await setPartReceived(partId, received);
      await load();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(null);
    }
  };

  const ready = (board ?? []).filter((o) => o.ready);
  const waiting = (board ?? []).filter((o) => !o.ready);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Точка сборки"
        actions={
          <Btn variant="outline" onClick={() => void load()}>
            Обновить
          </Btn>
        }
      />
      <Points />
      {err ? (
        <ErrorBox error={err} />
      ) : !board ? (
        <Loading />
      ) : (
        <>
          <section>
            <h2 className="mb-2 font-semibold">Готовы к упаковке: {ready.length}</h2>
            {!ready.length ? (
              <Empty text="Пока нет заказов, где все вещи на точке" />
            ) : (
              <ul className="space-y-2">
                {ready.map((o) => (
                  <OrderRow key={o.order_id} o={o} busy={busy} onMark={mark} />
                ))}
              </ul>
            )}
          </section>
          <section>
            <h2 className="mb-2 font-semibold">Ждём вещи: {waiting.length}</h2>
            {!waiting.length ? (
              <Empty text="Все вещи на точке" />
            ) : (
              <ul className="space-y-2">
                {waiting.map((o) => (
                  <OrderRow key={o.order_id} o={o} busy={busy} onMark={mark} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function OrderRow({
  o,
  busy,
  onMark,
}: {
  o: BoardOrder;
  busy: string | null;
  onMark: (partId: string, received: boolean) => void;
}) {
  return (
    <li
      className={cn(
        "rounded-2xl border p-3",
        o.ready && "border-primary/40 bg-primary/5",
        o.late > 0 && "border-destructive/40",
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <b>Заказ №{o.order_number}</b>
        <span className="text-xs text-muted-foreground">
          {time(o.created_at)} · {o.customer_name}
          {o.address ? ` · ${o.address}` : ""}
        </span>
      </div>
      <ul className="mt-2 space-y-1 text-sm">
        {o.parts.map((p) => {
          const late = isPartLate(o.created_at, p);
          return (
            <li key={p.partId} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {p.shop} · {p.items} шт. · {partLabel(p.status)}
                {p.isOwn ? (
                  <span className="ml-1 text-xs text-muted-foreground">
                    · своя вещь, уже на точке
                  </span>
                ) : p.receivedAt ? (
                  <span className="ml-1 text-xs font-semibold text-primary">
                    · на точке с {time(p.receivedAt)}
                  </span>
                ) : (
                  <span
                    className={cn(
                      "ml-1 text-xs",
                      late ? "font-semibold text-destructive" : "text-muted-foreground",
                    )}
                  >
                    · {late ? "опаздывает, срок был" : "привезти до"}{" "}
                    {time(bringBy(o.created_at).toISOString())}
                  </span>
                )}
              </span>
              {!p.isOwn && (
                <Btn
                  variant={p.receivedAt ? "ghost" : "outline"}
                  disabled={busy === p.partId}
                  onClick={() => onMark(p.partId, !p.receivedAt)}
                >
                  {p.receivedAt ? "Отменить приём" : "Принято на точке"}
                </Btn>
              )}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

const EMPTY = { name: "", address: "", landmark: "", hours: "", phone: "", map_url: "" };

/** Where shops bring items. The shop cabinet shows the first active one. */
function Points() {
  const [points, setPoints] = useState<AssemblyPoint[] | null>(null);
  const [draft, setDraft] = useState<typeof EMPTY & { id?: string }>(EMPTY);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("assembly_points").select("*").order("created_at");
    if (error) setErr(error);
    else setPoints(data as AssemblyPoint[]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    const row = {
      name: draft.name.trim(),
      address: draft.address.trim(),
      landmark: draft.landmark.trim() || null,
      hours: draft.hours.trim() || null,
      phone: draft.phone.trim() || null,
      map_url: safeMapUrl(draft.map_url.trim()),
    };
    const { error } = draft.id
      ? await supabase.from("assembly_points").update(row).eq("id", draft.id)
      : await supabase.from("assembly_points").insert(row);
    if (error) {
      toast.error(error.message);
      return;
    }
    setOpen(false);
    setDraft(EMPTY);
    void load();
  };
  const toggle = async (p: AssemblyPoint) => {
    const { error } = await supabase
      .from("assembly_points")
      .update({ is_active: !p.is_active })
      .eq("id", p.id);
    if (error) toast.error(error.message);
    else void load();
  };

  if (err) return <ErrorBox error={err} />;
  if (!points) return <Loading />;
  return (
    <Card>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="font-semibold">Адрес для продавцов</h2>
        {!open && (
          <Btn
            variant="outline"
            onClick={() => {
              setDraft(EMPTY);
              setOpen(true);
            }}
          >
            Добавить точку
          </Btn>
        )}
      </div>
      {!points.length && !open && (
        <p className="text-sm text-muted-foreground">
          Точки ещё нет. Продавцы увидят адрес в кабинете, как только вы его добавите.
        </p>
      )}
      <ul className="space-y-1 text-sm">
        {points.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className={cn(!p.is_active && "text-muted-foreground line-through")}>
              <b>{p.name}</b> · {p.address}
              {p.hours ? ` · ${p.hours}` : ""}
            </span>
            <span className="flex gap-2">
              <Btn
                variant="ghost"
                onClick={() => {
                  setDraft({
                    id: p.id,
                    name: p.name,
                    address: p.address,
                    landmark: p.landmark ?? "",
                    hours: p.hours ?? "",
                    phone: p.phone ?? "",
                    map_url: p.map_url ?? "",
                  });
                  setOpen(true);
                }}
              >
                Изменить
              </Btn>
              <Btn variant="ghost" onClick={() => void toggle(p)}>
                {p.is_active ? "Скрыть" : "Показать"}
              </Btn>
            </span>
          </li>
        ))}
      </ul>
      {open && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field
            label="Название"
            value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            placeholder="Склад XWAY"
            maxLength={80}
          />
          <Field
            label="Адрес"
            value={draft.address}
            onChange={(e) => setDraft({ ...draft, address: e.target.value })}
            maxLength={300}
          />
          <Field
            label="Ориентир"
            value={draft.landmark}
            onChange={(e) => setDraft({ ...draft, landmark: e.target.value })}
            maxLength={200}
          />
          <Field
            label="Часы работы"
            value={draft.hours}
            onChange={(e) => setDraft({ ...draft, hours: e.target.value })}
            placeholder="Пн–Сб 10:00–19:00"
            maxLength={100}
          />
          <Field
            label="Телефон"
            value={draft.phone}
            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
            maxLength={30}
          />
          <Field
            label="Ссылка на карту (https://…)"
            value={draft.map_url}
            onChange={(e) => setDraft({ ...draft, map_url: e.target.value })}
          />
          <div className="flex gap-2 sm:col-span-2">
            <Btn
              disabled={draft.name.trim().length < 2 || draft.address.trim().length < 5}
              onClick={() => void save()}
            >
              Сохранить
            </Btn>
            <Btn variant="ghost" onClick={() => setOpen(false)}>
              Отмена
            </Btn>
          </div>
        </div>
      )}
    </Card>
  );
}
