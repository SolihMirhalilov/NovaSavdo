import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, Empty, ErrorBox, Loading, PageHeader } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatUZS } from "@/lib/format";
import {
  commissionLabel,
  useCurrentSeller,
  type SellerBalance,
  type SellerPayout,
} from "@/lib/sellers";
import { showMoneyPage } from "@/lib/sellerTools";
import { tr, trf } from "@/lib/tr";

export const Route = createFileRoute("/seller/money")({ component: Page });

function Page() {
  const { seller } = useCurrentSeller();
  const [balance, setBalance] = useState<SellerBalance | null>(null);
  const [payouts, setPayouts] = useState<SellerPayout[] | null>(null);
  const [err, setErr] = useState<unknown>(null);
  useEffect(() => {
    void (async () => {
      const [b, p] = await Promise.all([
        supabase.rpc("seller_balances"),
        supabase
          .from("seller_payouts")
          .select("*")
          .eq("seller_id", seller.id)
          .order("paid_on", { ascending: false })
          .limit(100),
      ]);
      if (b.error || p.error) {
        setErr(b.error ?? p.error);
        return;
      }
      setBalance((b.data ?? []).find((r) => r.seller_id === seller.id) ?? null);
      setPayouts(p.data ?? []);
    })();
  }, [seller.id]);
  if (!showMoneyPage(seller))
    return (
      <div className="max-w-2xl">
        <PageHeader title={tr("Деньги")} />
        <Card className="space-y-2 text-sm">
          {seller.is_own ? (
            <p>{tr("Это магазин Nuqta, расчётов с ним нет.")}</p>
          ) : (
            <>
              <p>
                {trf(
                  "До {date} у вас пробный период: покупатели платят вам напрямую, на ваш Payme, Click или наличными, и комиссии нет.",
                  { date: seller.commission_free_until ?? "" },
                )}
              </p>
              <p className="text-muted-foreground">
                {tr(
                  "Отмечайте оплату кнопкой «Оплачено» в заказе. Эта страница откроется, когда закончится пробный период.",
                )}
              </p>
            </>
          )}
        </Card>
      </div>
    );
  if (err) return <ErrorBox error={err} />;
  if (!payouts) return <Loading />;
  const n = (v: number | undefined) => formatUZS(Number(v ?? 0));
  return (
    <div>
      <PageHeader title={tr("Деньги")} />
      <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
        {trf(
          "Комиссия Nuqta: {rate}. Ставка фиксируется в заказе в день покупки. Деньги за заказ становятся вашими, когда покупатель получил весь заказ.",
          { rate: tr(commissionLabel(seller)) },
        )}
      </p>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={tr("К выплате сейчас")} value={n(balance?.due)} strong />
        <Stat label={tr("Уже выплачено")} value={n(balance?.paid)} />
        <Stat label={tr("В пути (заказ ещё не доставлен)")} value={n(balance?.pending_payout)} />
        <Stat
          label={tr("Продано / комиссия")}
          value={`${n(balance?.earned_total)} / ${n(balance?.earned_commission)}`}
        />
      </div>
      <h2 className="mb-2 font-semibold">{tr("Выплаты")}</h2>
      {!payouts.length ? (
        <Empty text={tr("Выплат пока не было")} />
      ) : (
        <ul className="space-y-2">
          {payouts.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap justify-between gap-2 rounded-xl border bg-card px-4 py-3 text-sm"
            >
              <span>
                {p.paid_on}
                {p.note ? ` · ${p.note}` : ""}
              </span>
              <span className="font-semibold">{formatUZS(Number(p.amount))}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <Card>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={strong ? "mt-1 text-xl font-bold text-primary" : "mt-1 text-lg font-semibold"}
      >
        {value}
      </div>
    </Card>
  );
}
