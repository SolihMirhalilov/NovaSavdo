import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Clock, LogOut, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Area, Btn, Field } from "@/components/admin/ui";
import { Logo } from "@/components/shop/Logo";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { applicationError } from "@/lib/sellerSignup";
import { useStore } from "@/lib/store";
import { tr, trf } from "@/lib/tr";

type MyApplication = Database["public"]["Functions"]["my_seller_application"]["Returns"][number];

/**
 * A signed-in account with no shop: the application form, or where its application stands.
 * Approval (in the admin) creates the shop and opens the cabinet to this account; `onApproved`
 * reloads the cabinet then.
 */
export function SellerApply({ email, onApproved }: { email: string; onApproved: () => void }) {
  const locale = useStore((s) => s.locale);
  const [app, setApp] = useState<MyApplication | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const approved = useRef(onApproved);
  approved.current = onApproved;

  const load = useCallback(async () => {
    const r = await supabase.rpc("my_seller_application");
    const row = (r.data ?? [])[0] ?? null;
    setApp(row);
    if (row?.status === "accepted") approved.current();
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // While the application waits, look again now and then, so approval opens the cabinet by itself.
  useEffect(() => {
    if (!app || app.status === "rejected" || app.status === "accepted") return;
    const t = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(t);
  }, [app, load]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "").trim();
    setBusy(true);
    const r = await supabase.rpc("submit_my_seller_application", {
      _shop_name: g("shop_name"),
      _contact_name: g("contact_name"),
      _phone: g("phone"),
      _instagram: g("instagram") || null,
      _telegram: g("telegram") || null,
      _comment: g("comment") || null,
      _locale: locale,
    });
    setBusy(false);
    if (r.error) {
      toast.error(tr(applicationError(r.error.message)));
      return;
    }
    toast.success(tr("Заявка отправлена"));
    setEditing(false);
    void load();
  };

  const signOut = (
    <Btn variant="ghost" onClick={() => supabase.auth.signOut()} className="text-muted-foreground">
      <LogOut className="h-4 w-4" />
      {tr("Выйти")}
    </Btn>
  );

  if (app === undefined)
    return <div className="grid min-h-screen place-items-center text-muted-foreground">{tr("Загрузка…")}</div>;

  const waiting = app && (app.status === "new" || app.status === "contacted");
  const showForm = !app || editing || app.status === "rejected";

  return (
    <div className="grid min-h-screen place-items-center bg-muted/40 p-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border bg-background p-6">
        <Logo />
        <h1 className="text-xl font-bold">{tr("Стать продавцом Nuqta")}</h1>

        {waiting && !editing && (
          <div className="space-y-3">
            <div className="flex gap-3 rounded-xl bg-primary/10 p-3 text-sm">
              <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div>
                <div className="font-semibold">{trf("Заявка «{shop}» на проверке", { shop: app.shop_name })}</div>
                <div className="text-muted-foreground">
                  {tr("Администратор Nuqta проверит её и откроет кабинет. Эта страница откроет его сама, когда заявку одобрят.")}
                </div>
              </div>
            </div>
            <Btn variant="outline" className="w-full" onClick={() => setEditing(true)}>
              {tr("Изменить заявку")}
            </Btn>
          </div>
        )}

        {app?.status === "rejected" && (
          <div className="flex gap-3 rounded-xl bg-destructive/10 p-3 text-sm">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div>
              <div className="font-semibold">{tr("Заявку отклонили")}</div>
              {app.admin_note && <div className="text-muted-foreground">{app.admin_note}</div>}
              <div className="text-muted-foreground">{tr("Можно исправить данные и отправить заявку ещё раз.")}</div>
            </div>
          </div>
        )}

        {showForm && (
          <form onSubmit={submit} className="space-y-3">
            {!app && (
              <p className="text-sm text-muted-foreground">
                {tr("Заполните заявку. После одобрения здесь откроется кабинет: товары, склад, заказы и отчёт.")}
              </p>
            )}
            <Field
              label={tr("Название магазина *")}
              name="shop_name"
              required
              minLength={2}
              maxLength={60}
              defaultValue={app?.shop_name ?? ""}
            />
            <Field
              label={tr("Ваше имя *")}
              name="contact_name"
              required
              minLength={2}
              maxLength={60}
              autoComplete="name"
              defaultValue={app?.contact_name ?? ""}
            />
            <Field
              label={tr("Телефон *")}
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              placeholder="+998 90 123 45 67"
              defaultValue={app?.phone ?? ""}
            />
            <Field label="Instagram" name="instagram" placeholder="@shop" defaultValue={app?.instagram ?? ""} />
            <Field label="Telegram" name="telegram" placeholder="@shop" defaultValue={app?.telegram ?? ""} />
            <p className="text-xs text-muted-foreground">{tr("Нужен Instagram или Telegram магазина.")}</p>
            <Area
              label={tr("Что продаёте")}
              name="comment"
              maxLength={500}
              defaultValue={app?.comment ?? ""}
            />
            <div className="text-xs text-muted-foreground">{trf("Аккаунт: {email}", { email })}</div>
            <div className="flex gap-2">
              {editing && (
                <Btn type="button" variant="outline" onClick={() => setEditing(false)}>
                  {tr("Отмена")}
                </Btn>
              )}
              <Btn type="submit" disabled={busy} className="flex-1">
                {busy ? tr("Отправляем…") : tr("Отправить заявку")}
              </Btn>
            </div>
          </form>
        )}
        <div className="flex justify-end">{signOut}</div>
      </div>
    </div>
  );
}
