import { BUYER_STEPS, expectedInTashkent, itemStep, orderStep } from "@/lib/orderStages";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { GoogleSignInButton, GoogleSignInNote } from "@/components/shop/GoogleSignIn";
import { OrderTelegramButton } from "@/components/shop/OrderTelegramButton";
import {
  customerAvatar, customerName, fetchMyAccountOrders, fillProfile, loadServerProfile, mergeOrders, saveServerProfile, signOutCustomer, useCustomer,
} from "@/lib/customerAuth";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import { ORDER_STATUS, cancelErrorKind, canCustomerCancel } from "@/lib/orderStatus";
import { orderService, profileService } from "@/lib/services";
import { getState, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { tr, trf } from "@/lib/tr";
import type { Order } from "@/lib/types";

export const Route = createFileRoute("/_shop/account")({
  head: () => meta("Личный кабинет", "Профиль, история заказов и избранное в Nuqta."),
  component: Account,
});

const tabs = [["orders", "Заказы"], ["profile", "Личные данные"], ["favorites", "Избранное"]] as const;
type Tab = (typeof tabs)[number][0];

const TEXT = {
  signInTitle: { uz: "Hisobingizga kiring", ru: "Войдите в аккаунт", en: "Sign in to your account" },
  signInLead: {
    uz: "Google bilan kirsangiz, buyurtmalaringiz va ma'lumotlaringiz istalgan qurilmada saqlanadi. Hisob birinchi kirishda yaratiladi.",
    ru: "Войдите через Google, и ваши заказы и данные будут доступны на любом устройстве. Аккаунт создаётся при первом входе.",
    en: "Sign in with Google and your orders and details are available on any device. The account is created on your first sign-in.",
  },
  signedIn: { uz: "Siz kirgansiz", ru: "Вы вошли", en: "You're signed in" },
  signOut: { uz: "Chiqish", ru: "Выйти", en: "Sign out" },
  signedOut: { uz: "Hisobdan chiqdingiz", ru: "Вы вышли из аккаунта", en: "You've signed out" },
  saveFailed: {
    uz: "Ma'lumotlar shu qurilmada saqlandi, lekin hisobga saqlanmadi.",
    ru: "Данные сохранены на этом устройстве, но не в аккаунте.",
    en: "Saved on this device, but not to your account.",
  },
} as const;

function Account() {
  const [tab, setTab] = useState<Tab>("orders");
  const locale = useStore((s) => s.locale);
  const t = (k: keyof typeof TEXT) => TEXT[k][locale] ?? TEXT[k].ru;
  const profile = useStore((s) => s.profile);
  const localOrders = useStore((s) => s.orders).filter((o) => profile.phone && o.phone === profile.phone);
  const favCount = useStore((s) => s.favorites.length);
  const { user, ready } = useCustomer();
  const [accountOrders, setAccountOrders] = useState<Order[]>([]);
  const orders = user ? mergeOrders(localOrders, accountOrders) : localOrders;
  useEffect(() => { void orderService.refreshStatuses(); }, []);

  const userId = user?.id;
  const reloadAccountOrders = useCallback(() => {
    if (!userId) { setAccountOrders([]); return; }
    fetchMyAccountOrders(userId).then(setAccountOrders).catch(() => { /* the device's own orders still show */ });
  }, [userId]);
  useEffect(() => { reloadAccountOrders(); }, [reloadAccountOrders]);
  // After signing in, fill the empty profile fields on this device from the account (or the Google name).
  useEffect(() => {
    if (!user) return;
    let alive = true;
    loadServerProfile(user.id).catch(() => null).then((server) => {
      if (!alive) return;
      const current = getState().profile;
      const filled = fillProfile(current, server, customerName(user));
      if (filled.name !== current.name || filled.phone !== current.phone || filled.address !== current.address) profileService.save(filled);
    });
    return () => { alive = false; };
  }, [user]);

  const saveProfile = (p: { name: string; phone: string; address: string }) => {
    profileService.save(p);
    toast.success(tr("Сохранено"));
    if (user) saveServerProfile(user.id, p, locale).catch(() => toast.error(t("saveFailed")));
  };
  const signOut = async () => {
    await signOutCustomer();
    toast.success(t("signedOut"));
  };
  const avatar = user ? customerAvatar(user) : null;

  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-extrabold">{tr("Личный кабинет")}</h1>{!user && <p className="text-sm text-muted-foreground">{profile.name ? `${profile.name}, ${profile.phone}` : tr("Вы покупаете как гость — регистрация не нужна. Данные сохраняются на этом устройстве.")}</p>}</div>
      {ready && user && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border p-4">
          {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" className="h-11 w-11 rounded-full object-cover" /> : <span className="grid h-11 w-11 place-items-center rounded-full bg-primary/10 font-bold text-primary">{customerName(user).slice(0, 1).toUpperCase()}</span>}
          <div className="min-w-0 flex-1"><p className="text-xs text-muted-foreground">{t("signedIn")}</p><p className="truncate font-semibold">{customerName(user)}</p>{user.email && user.email !== customerName(user) && <p className="truncate text-sm text-muted-foreground">{user.email}</p>}</div>
          <button type="button" onClick={() => void signOut()} className="flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold hover:bg-muted"><LogOut className="h-4 w-4" />{t("signOut")}</button>
        </div>
      )}
      {ready && !user && (
        <div className="max-w-md space-y-3 rounded-2xl border p-5">
          <div><h2 className="text-lg font-bold">{t("signInTitle")}</h2><p className="text-sm text-muted-foreground">{t("signInLead")}</p></div>
          <GoogleSignInButton next="/account" />
          <GoogleSignInNote />
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto">{tabs.map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-semibold", key === tab ? "bg-primary text-primary-foreground" : "bg-muted")}>{tr(label)}</button>)}</div>
      {tab === "orders" && (orders.length ? (
        <ul className="space-y-3">{orders.map((o) => <OrderCard key={o.id} order={o} onChanged={reloadAccountOrders} />)}</ul>
      ) : <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{tr("Заказов пока нет.")}</p>)}
      {tab === "profile" && (
        <form key={`${profile.name}|${profile.phone}|${profile.address}`} className="max-w-md space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); saveProfile({ name: String(f.get("name")).slice(0, 80), phone: String(f.get("phone")).slice(0, 20), address: String(f.get("address")).slice(0, 300) }); }}>
          {([["name", tr("Имя"), profile.name], ["phone", tr("Телефон"), profile.phone], ["address", tr("Адрес"), profile.address]] as const).map(([n, l, v]) => <label key={n} className="block space-y-1"><span className="text-sm font-semibold">{l}</span><input name={n} defaultValue={v} className="w-full rounded-xl border px-4 py-2.5 text-sm" /></label>)}
          <button className="rounded-xl bg-primary px-5 py-2.5 font-semibold text-primary-foreground">{tr("Сохранить")}</button>
        </form>
      )}
      {tab === "favorites" && <p className="text-sm">{tr("Товаров в избранном:")} {favCount}. <Link to="/favorites" className="font-semibold text-primary">{tr("Открыть")}</Link></p>}
    </div>
  );
}

function OrderCard({ order: o, onChanged }: { order: Order; onChanged?: () => void }) {
  const shopPhone = useStore((s) => s.settings.phone);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelled = o.status === "cancelled";
  const cancel = async () => {
    setBusy(true);
    try {
      await orderService.cancel(o.id, o);
      onChanged?.();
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
      <OrderSteps order={o} />
      <ul className={cn("mt-2 space-y-0.5 text-sm", cancelled && "text-muted-foreground line-through")}>{o.items.map((i) => {
        const step = itemStep(o.status, i);
        const eta = step === 2 ? expectedInTashkent(i.chinaDepartedAt) : null;
        return (
          <li key={i.productId + i.size + i.color}>
            {i.name}{[i.color, i.size].filter(Boolean).map((v) => ` · ${v}`).join("")} × {i.quantity}
            {step !== null && step >= 2 && <span className="ml-1 text-xs font-semibold text-primary">· {tr(BUYER_STEPS[step])}{eta ? ` · ${trf("в Ташкенте около {date}", { date: new Date(`${eta}T00:00:00Z`).toLocaleDateString("ru-RU") })}` : ""}</span>}
          </li>
        );
      })}</ul>
      <p className={cn("mt-2 font-extrabold", cancelled && "text-muted-foreground line-through")}>{formatUZS(o.total + (o.deliveryFee ?? 0))}</p>
      {o.deliveryFee !== undefined && <p className="text-xs text-muted-foreground">{o.deliveryFee ? trf("Включая доставку {sum}", { sum: formatUZS(o.deliveryFee) }) : tr("Доставка бесплатная")}</p>}
      {!cancelled && o.status !== "delivered" && <OrderTelegramButton orderId={o.id} phone={o.phone} className="mt-3" />}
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

/** The order's way from «Принят» to «Доставлен», as far as its slowest item (one package, one courier). */
function OrderSteps({ order }: { order: Order }) {
  const step = orderStep(order);
  if (step === null) return null;
  return (
    <ol className="mt-3 grid grid-cols-5 gap-1" aria-label={tr("Этапы заказа")} data-testid="order-steps">
      {BUYER_STEPS.map((label, i) => (
        <li key={label} className="space-y-1" aria-current={i === step ? "step" : undefined}>
          <span className={cn("block h-1.5 rounded-full", i <= step ? "bg-primary" : "bg-muted")} />
          <span className={cn("block text-[11px] leading-tight", i === step ? "font-bold text-foreground" : i < step ? "text-muted-foreground" : "text-muted-foreground/70")}>{tr(label)}</span>
        </li>
      ))}
    </ol>
  );
}
