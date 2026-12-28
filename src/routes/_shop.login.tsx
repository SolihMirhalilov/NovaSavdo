import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { GoogleSignInButton, GoogleSignInNote } from "@/components/shop/GoogleSignIn";
import { oauthErrorFromUrl, safeNext, useCustomer } from "@/lib/customerAuth";
import { meta } from "@/lib/meta";
import { getState, useStore } from "@/lib/store";

const TEXT = {
  title: { uz: "Kirish yoki ro'yxatdan o'tish", ru: "Вход и регистрация", en: "Sign in or sign up" },
  lead: {
    uz: "Bitta tugma: hisobingiz bo'lmasa, u avtomatik yaratiladi. Buyurtmalaringiz istalgan qurilmada ko'rinadi.",
    ru: "Одна кнопка: если аккаунта ещё нет, он создастся сам. Ваши заказы будут видны на любом устройстве.",
    en: "One button: if you don't have an account yet, it is created for you. Your orders show on any device.",
  },
  guest: {
    uz: "Buyurtma berish uchun kirish shart emas.",
    ru: "Для заказа входить не обязательно.",
    en: "You don't need to sign in to order.",
  },
  toShop: { uz: "Xaridni davom ettirish", ru: "Продолжить покупки", en: "Continue shopping" },
  error: {
    uz: "Kirish tugallanmadi. Yana bir bor urinib ko'ring.",
    ru: "Вход не завершился. Попробуйте ещё раз.",
    en: "Sign-in didn't finish. Please try again.",
  },
} as const;

export const Route = createFileRoute("/_shop/login")({
  validateSearch: zodValidator(z.object({ next: z.string().optional() })),
  head: () => meta(TEXT.title[getState().locale] ?? TEXT.title.ru, TEXT.lead[getState().locale] ?? TEXT.lead.ru),
  component: Login,
});

function Login() {
  const { next } = Route.useSearch();
  const locale = useStore((s) => s.locale);
  const t = (k: keyof typeof TEXT) => TEXT[k][locale] ?? TEXT[k].ru;
  const { user, ready } = useCustomer();
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(!!oauthErrorFromUrl(window.location.href)); }, []);
  useEffect(() => {
    if (ready && user) window.location.replace(safeNext(next));
  }, [ready, user, next]);

  return (
    <div className="mx-auto max-w-md space-y-5 py-6">
      <div className="space-y-2 text-center">
        <h1 className="text-2xl font-extrabold">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("lead")}</p>
      </div>
      {failed && <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{t("error")}</p>}
      <div className="space-y-3 rounded-2xl border p-5">
        <GoogleSignInButton next={safeNext(next)} />
        <GoogleSignInNote />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        {t("guest")} <Link to="/catalog" className="font-semibold text-primary hover:underline">{t("toShop")}</Link>
      </p>
    </div>
  );
}
