import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2, X } from "lucide-react";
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
import { OutfitCanvas } from "@/components/shop/OutfitCanvas";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import { hasOutfitPng } from "@/lib/outfit";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import {
  availableLookItems,
  mapWeeklyLook,
  WEEKLY_LOOK_MAX_ITEMS,
  WEEKLY_LOOK_MIN_ITEMS,
  type WeeklyLook,
  type WeeklyLookItem,
  type WeeklyLookRow,
} from "@/lib/weeklyLooks";

export const Route = createFileRoute("/admin/looks")({ component: Page });

/**
 * «Образы недели»: the admin picks 20–30 ready looks for the home page (vision doc: the first two
 * months the looks are chosen by hand; AI only suggests swaps inside them).
 */
function Page() {
  const products = useStore((s) => s.products);
  const [rows, setRows] = useState<WeeklyLook[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [edit, setEdit] = useState<WeeklyLook | "new" | null>(null);

  const load = async () => {
    const r = await supabase
      .from("weekly_looks")
      .select("id, title_ru, title_uz, title_en, items, sort_order, is_active")
      .order("sort_order")
      .order("created_at", { ascending: false });
    if (r.error) setErr(r.error);
    else {
      setErr(null);
      setRows((r.data ?? []).map((x) => mapWeeklyLook(x as WeeklyLookRow)));
    }
  };
  useEffect(() => {
    void load();
  }, []);

  const toggle = async (l: WeeklyLook) => {
    const r = await supabase.from("weekly_looks").update({ is_active: !l.isActive }).eq("id", l.id);
    if (r.error) toast.error(r.error.message);
    else void load();
  };
  const del = async (l: WeeklyLook) => {
    if (!confirm(`Удалить образ «${l.title.ru}»?`)) return;
    const r = await supabase.from("weekly_looks").delete().eq("id", l.id);
    if (r.error) toast.error(r.error.message);
    else void load();
  };
  const shownCount = (rows ?? []).filter(
    (l) => l.isActive && availableLookItems(l, products).length >= WEEKLY_LOOK_MIN_ITEMS,
  ).length;

  return (
    <div>
      <PageHeader
        title="Образы недели"
        actions={
          <Btn onClick={() => setEdit("new")}>
            <Plus className="h-4 w-4" />
            Новый образ
          </Btn>
        }
      />
      <p className="mb-4 text-sm text-muted-foreground">
        Готовые луки для главной. На сайте видно {shownCount} из {rows?.length ?? 0}: образ
        прячется, если включён меньше чем с {WEEKLY_LOOK_MIN_ITEMS} вещами в наличии.
      </p>
      {err ? (
        <ErrorBox
          error={
            /weekly_looks/.test(String((err as { message?: string }).message))
              ? new Error(
                  "Таблицы образов ещё нет в базе: запустите db/weekly-looks.sql в Supabase.",
                )
              : err
          }
        />
      ) : !rows ? (
        <Loading />
      ) : !rows.length ? (
        <Empty text="Образов пока нет. Добавьте первый: 3–4 вещи разных магазинов." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((l) => {
            const items = availableLookItems(l, products);
            const missing = l.items.length - items.length;
            return (
              <div
                key={l.id}
                className={
                  l.isActive
                    ? "rounded-2xl border bg-card"
                    : "rounded-2xl border bg-card opacity-60"
                }
              >
                <div className="aspect-[10/9] bg-muted/50 p-2">
                  {items.length ? <OutfitCanvas items={items} /> : null}
                </div>
                <div className="space-y-1 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <b className="line-clamp-1">{l.title.ru}</b>
                    <span className="text-xs text-muted-foreground">№{l.sortOrder}</span>
                  </div>
                  <p className="text-muted-foreground">
                    {items.length} вещ. ·{" "}
                    {formatUZS(items.reduce((s, i) => s + i.product.price, 0))}
                  </p>
                  {missing > 0 && (
                    <p className="text-xs font-semibold text-destructive">
                      Нет в наличии или скрыто: {missing}
                    </p>
                  )}
                  <div className="flex gap-1 pt-1">
                    <Btn variant="outline" onClick={() => setEdit(l)}>
                      <Pencil className="h-4 w-4" />
                      Изменить
                    </Btn>
                    <Btn
                      variant="ghost"
                      onClick={() => void toggle(l)}
                      aria-label={l.isActive ? "Скрыть" : "Показать"}
                    >
                      {l.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Btn>
                    <Btn variant="ghost" onClick={() => void del(l)} aria-label="Удалить">
                      <Trash2 className="h-4 w-4" />
                    </Btn>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {edit && (
        <Editor
          look={edit === "new" ? null : edit}
          nextOrder={(rows?.reduce((m, l) => Math.max(m, l.sortOrder), 0) ?? 0) + 1}
          products={products}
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

function Editor({
  look,
  nextOrder,
  products,
  onClose,
  onSaved,
}: {
  look: WeeklyLook | null;
  nextOrder: number;
  products: Product[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [titleRu, setTitleRu] = useState(look?.title.ru ?? "");
  const [titleUz, setTitleUz] = useState(look?.title.uz ?? "");
  const [titleEn, setTitleEn] = useState(look?.title.en ?? "");
  const [order, setOrder] = useState(String(look?.sortOrder ?? nextOrder));
  const [active, setActive] = useState(look?.isActive ?? true);
  const [items, setItems] = useState<WeeklyLookItem[]>(look?.items ?? []);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const found = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return products
      .filter(
        (p) =>
          !items.some((i) => i.productId === p.id) &&
          (p.name.toLowerCase().includes(s) || p.sku.toLowerCase().includes(s)),
      )
      .slice(0, 8);
  }, [q, products, items]);
  const preview = availableLookItems(
    { id: "preview", title: { ru: titleRu }, items, sortOrder: 0, isActive: true },
    products,
  );

  const move = (i: number, d: -1 | 1) =>
    setItems((list) => {
      const j = i + d;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j]!, next[i]!];
      return next;
    });

  const save = async () => {
    if (!titleRu.trim()) {
      toast.error("Название на русском обязательно");
      return;
    }
    if (items.length < WEEKLY_LOOK_MIN_ITEMS) {
      toast.error(`Нужно хотя бы ${WEEKLY_LOOK_MIN_ITEMS} вещи`);
      return;
    }
    setBusy(true);
    const row = {
      title_ru: titleRu.trim().slice(0, 80),
      title_uz: titleUz.trim().slice(0, 80) || null,
      title_en: titleEn.trim().slice(0, 80) || null,
      items: items.map((i) => ({ productId: i.productId, color: i.color ?? null })),
      sort_order: Number.parseInt(order, 10) || 0,
      is_active: active,
    };
    const r = look
      ? await supabase.from("weekly_looks").update(row).eq("id", look.id)
      : await supabase.from("weekly_looks").insert(row);
    setBusy(false);
    if (r.error) {
      toast.error(r.error.message);
      return;
    }
    toast.success("Сохранено");
    onSaved();
  };

  return (
    <Modal open onClose={onClose} title={look ? "Изменить образ" : "Новый образ"}>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
        <div className="space-y-3">
          <Field
            label="Название (рус.) *"
            value={titleRu}
            maxLength={80}
            onChange={(e) => setTitleRu(e.target.value)}
            placeholder="Осень в городе"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Название (узб.)"
              value={titleUz}
              maxLength={80}
              onChange={(e) => setTitleUz(e.target.value)}
            />
            <Field
              label="Название (англ.)"
              value={titleEn}
              maxLength={80}
              onChange={(e) => setTitleEn(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Порядок на главной"
              type="number"
              value={order}
              onChange={(e) => setOrder(e.target.value)}
            />
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              Показывать на сайте
            </label>
          </div>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground">
              Вещи образа ({items.length} из {WEEKLY_LOOK_MAX_ITEMS})
            </p>
            {items.map((it, i) => {
              const p = byId.get(it.productId);
              return (
                <div
                  key={it.productId}
                  className="flex items-center gap-2 rounded-lg border p-2 text-sm"
                >
                  {p?.images[0] && (
                    <img src={p.images[0]} alt="" className="h-10 w-10 rounded object-cover" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-medium">
                      {p?.name ?? "Товар скрыт или удалён"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {p
                        ? `${formatUZS(p.price)}${p.stock > 0 ? "" : " · нет в наличии"}${hasOutfitPng(p, it.color) ? "" : " · без PNG для образа"}`
                        : ""}
                    </p>
                  </div>
                  {p && p.variants.colors.length > 0 && (
                    <div className="w-28">
                      <Select
                        value={it.color ?? ""}
                        onChange={(e) =>
                          setItems((l) =>
                            l.map((x) =>
                              x.productId === it.productId
                                ? { ...x, color: e.target.value || undefined }
                                : x,
                            ),
                          )
                        }
                      >
                        <option value="">Цвет: любой</option>
                        {p.variants.colors.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                  <Btn
                    variant="ghost"
                    onClick={() => move(i, -1)}
                    disabled={i === 0}
                    aria-label="Выше"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </Btn>
                  <Btn
                    variant="ghost"
                    onClick={() => move(i, 1)}
                    disabled={i === items.length - 1}
                    aria-label="Ниже"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </Btn>
                  <Btn
                    variant="ghost"
                    onClick={() => setItems((l) => l.filter((x) => x.productId !== it.productId))}
                    aria-label="Убрать"
                  >
                    <X className="h-4 w-4" />
                  </Btn>
                </div>
              );
            })}
            {items.length < WEEKLY_LOOK_MAX_ITEMS && (
              <div className="space-y-1">
                <Field
                  label="Добавить вещь: название или артикул"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
                {found.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setItems((l) => [...l, { productId: p.id }]);
                      setQ("");
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-muted"
                  >
                    {p.images[0] && (
                      <img src={p.images[0]} alt="" className="h-8 w-8 rounded object-cover" />
                    )}
                    <span className="line-clamp-1 flex-1">{p.name}</span>
                    <span className="text-xs text-muted-foreground">{p.sku}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold text-muted-foreground">Так образ увидят на главной</p>
          <div className="aspect-[10/11] rounded-2xl bg-muted/50 p-2">
            {preview.length ? <OutfitCanvas items={preview} /> : null}
          </div>
          <p className="text-sm font-semibold">
            {formatUZS(preview.reduce((s, i) => s + i.product.price, 0))}
          </p>
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Btn variant="outline" onClick={onClose}>
          Отмена
        </Btn>
        <Btn onClick={() => void save()} disabled={busy}>
          Сохранить
        </Btn>
      </div>
    </Modal>
  );
}
