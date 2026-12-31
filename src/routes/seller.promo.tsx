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
  Select,
  Table,
  Td,
  Th,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { isPromoCodeShape, normalizePromoCode } from "@/lib/sellerPromo";
import { sellerError, useCurrentSeller } from "@/lib/sellers";
import { tr, trf } from "@/lib/tr";
import type { Database } from "@/integrations/supabase/types";

type PromoCode = Database["public"]["Tables"]["seller_promo_codes"]["Row"];

export const Route = createFileRoute("/seller/promo")({ component: Page });

type Rpc = (
  fn: string,
  args: Record<string, unknown>,
) => Promise<{ data: unknown; error: { message: string } | null }>;
const rpc = () => supabase.rpc.bind(supabase) as unknown as Rpc;

const LOOK_PERCENTS = [0, 5, 10, 15, 20, 25, 30];
const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** Shop discounts: a look discount and promo codes (db/seller-promo.sql). The shop pays for its discounts. */
function Page() {
  const { seller } = useCurrentSeller();
  const [codes, setCodes] = useState<PromoCode[] | null>(null);
  const [look, setLook] = useState({ percent: 0, minItems: 2 });
  const [err, setErr] = useState<unknown>(null);

  const load = useCallback(async () => {
    const [c, d] = await Promise.all([
      supabase
        .from("seller_promo_codes")
        .select("*")
        .eq("seller_id", seller.id)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("seller_discounts").select("*").eq("seller_id", seller.id).maybeSingle(),
    ]);
    if (c.error) {
      setErr(c.error);
      return;
    }
    setCodes(c.data ?? []);
    if (d.data) setLook({ percent: d.data.look_percent, minItems: d.data.look_min_items });
  }, [seller.id]);
  useEffect(() => {
    void load();
  }, [load]);

  if (err) return <ErrorBox error={err} />;
  if (!codes) return <Loading />;
  return (
    <div>
      <PageHeader title={tr("Скидки")} />
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        {tr(
          "Скидки касаются только ваших вещей и идут из вашей части: выплата считается с цены после скидки. Если у вещи уже есть скидка сайта, покупатель получает большую из двух, они не складываются.",
        )}
      </p>
      <LookDiscount sellerId={seller.id} value={look} onSaved={setLook} />
      <NewCode sellerId={seller.id} onAdded={() => void load()} />
      <h2 className="mb-2 mt-6 font-semibold">{tr("Промокоды")}</h2>
      {!codes.length ? (
        <Empty text={tr("Промокодов пока нет")} />
      ) : (
        <CodesTable codes={codes} onChanged={() => void load()} />
      )}
    </div>
  );
}

function LookDiscount({
  sellerId,
  value,
  onSaved,
}: {
  sellerId: string;
  value: { percent: number; minItems: number };
  onSaved: (v: { percent: number; minItems: number }) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  useEffect(() => setDraft(value), [value]);
  const save = async () => {
    setBusy(true);
    const { error } = await rpc()("seller_set_look_discount", {
      _seller: sellerId,
      _percent: draft.percent,
      _min_items: draft.minItems,
    });
    setBusy(false);
    if (error) {
      toast.error(tr(sellerError(error.message)));
      return;
    }
    onSaved(draft);
    toast.success(
      draft.percent ? tr("Скидка на образ сохранена") : tr("Скидка на образ выключена"),
    );
  };
  return (
    <Card className="mb-4 max-w-2xl">
      <h2 className="font-semibold">{tr("Скидка на образ")}</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {tr("Когда покупатель берёт вашу вещь в образе из нескольких вещей.")}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <Select
          label={tr("Скидка")}
          value={draft.percent}
          onChange={(e) => setDraft({ ...draft, percent: Number(e.target.value) })}
        >
          {LOOK_PERCENTS.map((p) => (
            <option key={p} value={p}>
              {p ? `${p}%` : tr("Нет")}
            </option>
          ))}
        </Select>
        <Select
          label={tr("Вещей в образе от")}
          value={draft.minItems}
          onChange={(e) => setDraft({ ...draft, minItems: Number(e.target.value) })}
        >
          {[2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <Btn
          disabled={busy || (draft.percent === value.percent && draft.minItems === value.minItems)}
          onClick={() => void save()}
        >
          {busy ? tr("Сохраняем…") : tr("Сохранить")}
        </Btn>
      </div>
    </Card>
  );
}

function NewCode({ sellerId, onAdded }: { sellerId: string; onAdded: () => void }) {
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("10");
  const [ends, setEnds] = useState(plusDays(30));
  const [maxUses, setMaxUses] = useState("");
  const [busy, setBusy] = useState(false);
  const clean = normalizePromoCode(code);
  const pct = Number(percent);
  const uses = maxUses.trim() ? Number(maxUses) : null;
  const ok =
    isPromoCodeShape(clean) &&
    Number.isInteger(pct) &&
    pct >= 1 &&
    pct <= 50 &&
    !!ends &&
    (uses === null || (Number.isInteger(uses) && uses >= 1));
  const add = async () => {
    setBusy(true);
    const { error } = await rpc()("seller_add_promo_code", {
      _seller: sellerId,
      _code: clean,
      _percent: pct,
      _ends: ends,
      _max_uses: uses,
    });
    setBusy(false);
    if (error) {
      toast.error(
        error.message.includes("code_taken")
          ? tr("Такой промокод уже есть. Придумайте другой.")
          : error.message.includes("too_many_codes")
            ? tr("У магазина уже 200 промокодов.")
            : tr(sellerError(error.message)),
      );
      return;
    }
    toast.success(trf("Промокод {code} создан", { code: clean }));
    setCode("");
    setMaxUses("");
    onAdded();
  };
  return (
    <Card className="max-w-2xl">
      <h2 className="font-semibold">{tr("Новый промокод")}</h2>
      <p className="mb-3 text-sm text-muted-foreground">
        {tr("Латинские буквы и цифры, от 4 до 20. Действует только на ваши вещи.")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={tr("Код")}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="INSTA10"
          maxLength={24}
        />
        <Field
          label={tr("Скидка, %")}
          type="number"
          min={1}
          max={50}
          value={percent}
          onChange={(e) => setPercent(e.target.value)}
        />
        <Field
          label={tr("Действует до")}
          type="date"
          min={plusDays(0)}
          value={ends}
          onChange={(e) => setEnds(e.target.value)}
        />
        <Field
          label={tr("Сколько раз можно использовать (пусто — без ограничения)")}
          type="number"
          min={1}
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value)}
        />
      </div>
      <Btn className="mt-3" disabled={!ok || busy} onClick={() => void add()}>
        {busy ? tr("Создаём…") : tr("Создать промокод")}
      </Btn>
    </Card>
  );
}

function CodesTable({ codes, onChanged }: { codes: PromoCode[]; onChanged: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const toggle = async (c: PromoCode) => {
    const { error } = await rpc()("seller_set_promo_code_active", {
      _id: c.id,
      _active: !c.is_active,
    });
    if (error) {
      toast.error(tr(sellerError(error.message)));
      return;
    }
    onChanged();
  };
  return (
    <Table>
      <thead>
        <tr>
          <Th>{tr("Код")}</Th>
          <Th>{tr("Скидка")}</Th>
          <Th>{tr("До")}</Th>
          <Th>{tr("Использован")}</Th>
          <Th>{tr("Статус")}</Th>
          <Th />
        </tr>
      </thead>
      <tbody>
        {codes.map((c) => {
          const used = c.max_uses !== null && c.uses >= c.max_uses;
          const over = c.ends_at < today;
          const state = !c.is_active
            ? tr("Выключен")
            : over
              ? tr("Срок вышел")
              : used
                ? tr("Использован")
                : tr("Работает");
          return (
            <tr key={c.id} className="border-t">
              <Td className="font-mono font-semibold">{c.code}</Td>
              <Td>{c.percent}%</Td>
              <Td>{new Date(`${c.ends_at}T00:00:00`).toLocaleDateString("ru-RU")}</Td>
              <Td>
                {c.max_uses !== null
                  ? trf("{n} из {total}", { n: c.uses, total: c.max_uses })
                  : c.uses}
              </Td>
              <Td>{state}</Td>
              <Td>
                <Btn variant="outline" onClick={() => void toggle(c)}>
                  {c.is_active ? tr("Выключить") : tr("Включить")}
                </Btn>
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
