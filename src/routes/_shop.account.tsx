import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { ORDER_STATUS } from "@/lib/orderStatus";
import { profileService } from "@/lib/services";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/_shop/account")({
  head: () => meta("Личный кабинет", "Профиль, история заказов и избранное в Nuqta."),
  component: Account,
});

const tabs = [tr("Заказы"), tr("Личные данные"), tr("Избранное")] as const;

function Account() {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Заказы");
  const profile = useStore((s) => s.profile);
  const orders = useStore((s) => s.orders).filter((o) => profile.phone && o.phone === profile.phone);
  const favCount = useStore((s) => s.favorites.length);
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">{tr("Личный кабинет")}</h1><p className="text-sm text-muted-foreground">{profile.name ? `${profile.name}, ${profile.phone}` : tr("Вы покупаете как гость — регистрация не нужна. Данные сохраняются на этом устройстве.")}</p></div>
      <div className="flex gap-2 overflow-x-auto">{tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", t === tab ? "bg-primary text-primary-foreground" : "bg-muted")}>{tr(t)}</button>)}</div>
      {tab === tr("Заказы") && (orders.length ? (
        <ul className="space-y-3">{orders.map((o) => (
          <li key={o.id} className="rounded-2xl border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><b>{tr("Заказ №")}{o.number}</b><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{ORDER_STATUS[o.status]}</span></div>
            <p className="text-xs text-muted-foreground">{new Date(o.createdAt).toLocaleString("ru-RU")}</p>
            <ul className="mt-2 text-sm">{o.items.map((i) => <li key={i.productId + i.size + i.color}>{i.name}{[i.color, i.size].filter(Boolean).map((v) => ` · ${v}`).join("")} × {i.quantity}</li>)}</ul>
            <p className="mt-2 font-extrabold">{formatUZS(o.total)}</p>
          </li>
        ))}</ul>
      ) : <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{tr("Заказов пока нет.")}</p>)}
      {tab === tr("Личные данные") && (
        <form className="max-w-md space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); profileService.save({ name: String(f.get("name")).slice(0, 80), phone: String(f.get("phone")).slice(0, 20), address: String(f.get("address")).slice(0, 300) }); toast.success(tr("Сохранено")); }}>
          {([["name", tr("Имя"), profile.name], ["phone", tr("Телефон"), profile.phone], ["address", tr("Адрес"), profile.address]] as const).map(([n, l, v]) => <label key={n} className="block space-y-1"><span className="text-sm font-semibold">{l}</span><input name={n} defaultValue={v} className="w-full rounded-xl border px-4 py-2.5 text-sm" /></label>)}
          <button className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{tr("Сохранить")}</button>
        </form>
      )}
      {tab === tr("Избранное") && <p className="text-sm">{tr("Товаров в избранном:")} {favCount}. <Link to="/favorites" className="font-semibold text-primary">{tr("Открыть")}</Link></p>}
    </div>
  );
}
