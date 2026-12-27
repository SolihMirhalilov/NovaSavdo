import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { ORDER_STATUS, cancelErrorKind, canCustomerCancel } from "@/lib/orderStatus";
import { orderService, profileService } from "@/lib/services";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { tr, trf } from "@/lib/tr";
import type { Order } from "@/lib/types";

export const Route = createFileRoute("/_shop/account")({
  head: () => meta("Личный кабинет", "Профиль, история заказов и избранное в Nuqta."),
  component: Account,
});

const tabs = [["orders", "Заказы"], ["profile", "Личные данные"], ["favorites", "Избранное"]] as const;
type Tab = (typeof tabs)[number][0];

function Account() {
  const [tab, setTab] = useState<Tab>("orders");
  const profile = useStore((s) => s.profile);
  const orders = useStore((s) => s.orders).filter((o) => profile.phone && o.phone === profile.phone);
  const favCount = useStore((s) => s.favorites.length);
  useEffect(() => { void orderService.refreshStatuses(); }, []);
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">{tr("Личный кабинет")}</h1><p className="text-sm text-muted-foreground">{profile.name ? `${profile.name}, ${profile.phone}` : tr("Вы покупаете как гость — регистрация не нужна. Данные сохраняются на этом устройстве.")}</p></div>
      <div className="flex gap-2 overflow-x-auto">{tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", key === tab ? "bg-primary text-primary-foreground" : "bg-muted")}>{tr(label)}</button>)}</div>
      {tab === "orders" && (orders.length ? (
        <ul className="space-y-3">{orders.map((o) => <OrderCard key={o.id} order={o} />)}</ul>
      ) : <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{tr("Заказов пока нет.")}</p>)}
      {tab === "profile" && (
        <form className="max-w-md space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); profileService.save({ name: String(f.get("name")).slice(0, 80), phone: String(f.get("phone")).slice(0, 20), address: String(f.get("address")).slice(0, 300) }); toast.success(tr("Сохранено")); }}>
          {([["name", tr("Имя"), profile.name], ["phone", tr("Телефон"), profile.phone], ["address", tr("Адрес"), profile.address]] as const).map(([n, l, v]) => <label key={n} className="block space-y-1"><span className="text-sm font-semibold">{l}</span><input name={n} defaultValue={v} className="w-full rounded-xl border px-4 py-2.5 text-sm" /></label>)}
          <button className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{tr("Сохранить")}</button>
        </form>
      )}
      {tab === "favorites" && <p className="text-sm">{tr("Товаров в избранном:")} {favCount}. <Link to="/favorites" className="font-semibold text-primary">{tr("Открыть")}</Link></p>}
    </div>
  );
}

function OrderCard({ order: o }: { order: Order }) {
  const shopPhone = useStore((s) => s.settings.phone);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelled = o.status === "cancelled";
  const cancel = async () => {
    setBusy(true);
    try {
      await orderService.cancel(o.id);
      toast.success(trf("Заказ №{n} отменён", { n: o.number }));
    } catch (e) {
      const kind = cancelErrorKind(e instanceof Error ? e.message : String(e));
      toast.error(kind === "too_late" ? trf("Заказ уже готовится, отменить его можно по телефону {phone}", { phone: shopPhone }) : trf("Не удалось отменить заказ. Позвоните нам: {phone}", { phone: shopPhone }));
      void orderService.refreshStatuses();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };
  return (
    <li className={cn("rounded-2xl border p-4", cancelled && "bg-muted/40")}>
      <div className="flex flex-wrap items-center justify-between gap-2"><b className={cn(cancelled && "text-muted-foreground")}>{tr("Заказ №")}{o.number}</b><span className={cn("rounded-full px-3 py-1 text-xs font-semibold", cancelled ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>{tr(ORDER_STATUS[o.status] ?? o.status)}</span></div>
      <p className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleString("ru-RU")}</p>
      <ul className={cn("mt-2 text-sm", cancelled && "text-muted-foreground line-through")}>{o.items.map((i) => <li key={i.productId + i.size + i.color}>{i.name}{[i.color, i.size].filter(Boolean).map((v) => ` · ${v}`).join("")} × {i.quantity}</li>)}</ul>
      <p className={cn("mt-2 font-extrabold", cancelled && "text-muted-foreground line-through")}>{formatUZS(o.total)}</p>
      {cancelled && o.cancelledBy && <p className="mt-2 text-xs text-muted-foreground">{o.cancelledBy === "customer" ? tr("Вы отменили этот заказ.") : tr("Магазин отменил этот заказ.")}</p>}
      {canCustomerCancel(o.status) && (asking ? (
        <div className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3">
          <p className="text-sm font-semibold">{trf("Отменить заказ №{n}?", { n: o.number })}</p>
          <p className="mt-1 text-xs text-muted-foreground">{tr("Мы не будем его собирать и звонить по нему. Это действие нельзя отменить.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void cancel()} className="rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground disabled:opacity-60">{busy ? tr("Отменяем…") : tr("Да, отменить")}</button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className="rounded-xl border px-4 py-2 text-sm font-semibold">{tr("Нет, оставить")}</button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsking(true)} className="mt-3 rounded-xl border border-destructive/40 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/5">{tr("Отменить заказ")}</button>
      ))}
      {!cancelled && !canCustomerCancel(o.status) && o.status !== "delivered" && shopPhone && <p className="mt-2 text-xs text-muted-foreground">{trf("Заказ уже в работе. Чтобы отменить его, позвоните: {phone}", { phone: shopPhone })}</p>}
    </li>
  );
}
