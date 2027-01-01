import type React from "react";
import { useEffect, useState } from "react";
import { ArrowRight, Clock, Store } from "lucide-react";
import { GoogleSignInButton } from "@/components/shop/GoogleSignIn";
import { supabase } from "@/integrations/supabase/client";
import { useCustomer } from "@/lib/customerAuth";
import { applicationError } from "@/lib/sellerSignup";
import { tr, trf } from "@/lib/tr";
import { cn } from "@/lib/utils";

type MyShop = { id: string; name: string; status: string };
type Prefill = { shop_name: string; contact_name: string; phone: string; instagram: string | null; telegram: string | null };

/** The shops this account runs (seller_members), or [] for an account without a shop. */
async function loadMyShops(userId: string): Promise<MyShop[]> {
  const m = await supabase.from("seller_members").select("seller_id").eq("user_id", userId);
  const ids = (m.data ?? []).map((r) => r.seller_id);
  if (!ids.length) return [];
  const s = await supabase.from("sellers").select("id, name, status").in("id", ids).order("name");
  return s.data ?? [];
}

/**
 * Opening a shop on Nuqta: sign in with Google, fill in the shop name and contacts, and the shop
 * opens at once as a draft with the seller cabinet. Buyers see it after Nuqta publishes it.
 * `onOpened` runs after the shop is made; by default it goes to the cabinet.
 */
export function OpenShop({
  next = "/sellers#open",
  onOpened,
  className,
}: {
  next?: string;
  onOpened?: (sellerId: string) => void;
  className?: string;
}) {
  const { user, ready } = useCustomer();
  const [shops, setShops] = useState<MyShop[] | null>(null);
  const [prefill, setPrefill] = useState<Prefill | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setShops(null);
      return;
    }
    let alive = true;
    void (async () => {
      const [mine, app] = await Promise.all([
        loadMyShops(user.id),
        supabase.rpc("my_seller_application").then((r) => (r.data ?? [])[0] ?? null),
      ]);
      if (!alive) return;
      setShops(mine);
      setPrefill(app);
    })().catch(() => alive && setShops([]));
    return () => {
      alive = false;
    };
  }, [user]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    if (!g("instagram") && !g("telegram")) {
      setError(tr("Укажите Instagram или Telegram магазина."));
      return;
    }
    setBusy(true);
    setError("");
    const r = await supabase.rpc("open_my_shop", {
      _shop_name: g("shop_name"),
      _contact_name: g("contact_name"),
      _phone: g("phone"),
      _instagram: g("instagram") || null,
      _telegram: g("telegram") || null,
    });
    if (r.error) {
      setBusy(false);
      setError(tr(applicationError(r.error.message)));
      return;
    }
    if (onOpened) {
      setBusy(false);
      onOpened(r.data);
    } else window.location.assign("/seller");
  };

  const box = cn("rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6", className);

  if (!ready || (user && shops === null))
    return (
      <div className={box}>
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
      </div>
    );

  if (!user)
    return (
      <div className={cn(box, "space-y-4")}>
        <Head />
        <p className="text-sm text-muted-foreground">
          {tr("Войдите через Google. Магазин и кабинет продавца откроются на этом аккаунте сразу, без заявки и ожидания.")}
        </p>
        <GoogleSignInButton next={next} className="w-full" />
      </div>
    );

  if (shops && shops.length > 0) {
    const shop = shops[0];
    const draft = shop.status !== "active";
    return (
      <div className={cn(box, "space-y-4")}>
        <Head />
        <div className={cn("flex gap-3 rounded-xl p-3 text-sm", draft ? "bg-amber-500/10" : "bg-emerald-500/10")}>
          {draft ? (
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          ) : (
            <Store className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <div>
            <div className="font-semibold">{trf("Ваш магазин «{shop}» уже открыт", { shop: shop.name })}</div>
            <div className="text-muted-foreground">
              {draft
                ? tr("Покупатели увидят его, когда Nuqta опубликует магазин. Пока добавляйте товары в кабинете.")
                : tr("Магазин виден покупателям.")}
            </div>
          </div>
        </div>
        <a
          href="/seller"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:bg-accent/90"
        >
          {tr("Кабинет продавца")} <ArrowRight className="h-4 w-4" />
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={cn(box, "space-y-4")}>
      <Head />
      <p className="text-sm text-muted-foreground">
        {tr("Магазин откроется сразу. Добавляйте товары, фото и цены в кабинете, а покупатели увидят магазин после проверки Nuqta.")}
      </p>
      <p className="text-xs text-muted-foreground">{trf("Аккаунт: {email}", { email: user.email ?? "" })}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={tr("Название магазина *")} name="shop_name" required minLength={2} maxLength={60} autoComplete="organization" defaultValue={prefill?.shop_name} />
        <Input label={tr("Ваше имя *")} name="contact_name" required minLength={2} maxLength={60} autoComplete="name" defaultValue={prefill?.contact_name} />
        <Input label={tr("Телефон *")} name="phone" type="tel" inputMode="tel" required maxLength={25} autoComplete="tel" placeholder="+998 90 123 45 67" defaultValue={prefill?.phone} />
        <Input label="Instagram" name="instagram" placeholder="@shop" autoCapitalize="none" maxLength={120} defaultValue={prefill?.instagram ?? ""} />
        <Input label="Telegram" name="telegram" placeholder="@shop" autoCapitalize="none" maxLength={80} defaultValue={prefill?.telegram ? `@${prefill.telegram}` : ""} />
      </div>
      <p className="text-xs text-muted-foreground">{tr("Нужен Instagram или Telegram магазина.")}</p>
      {error && (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-base font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:bg-accent/90 disabled:opacity-60"
      >
        {busy ? tr("Открываем…") : tr("Открыть магазин")}
        {!busy && <Store className="h-4 w-4" />}
      </button>
      <p className="text-xs text-muted-foreground">
        {tr("Эти данные видит только Nuqta, чтобы связаться с вами по магазину.")}{" "}
        <a href="/privacy" className="font-semibold text-primary hover:underline">
          {tr("Политика конфиденциальности")}
        </a>
      </p>
    </form>
  );
}

function Head() {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
        <Store className="h-5 w-5" />
      </span>
      <h3 className="text-xl font-extrabold">{tr("Откройте свой магазин")}</h3>
    </div>
  );
}

function Input({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <input
        {...props}
        className="w-full rounded-xl border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
      />
    </label>
  );
}
