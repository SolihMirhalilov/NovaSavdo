import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { signInWithGoogle } from "@/lib/customerAuth";
import { useStore } from "@/lib/store";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Texts of the sign-in parts, kept here so the shared dictionary stays untouched. */
export const AUTH_TEXT = {
  google: { uz: "Google orqali kirish", ru: "Войти через Google", en: "Sign in with Google" },
  opening: { uz: "Google ochilmoqda…", ru: "Открываем Google…", en: "Opening Google…" },
  failed: { uz: "Google orqali kirib bo'lmadi. Keyinroq urinib ko'ring.", ru: "Не удалось войти через Google. Попробуйте позже.", en: "Couldn't sign in with Google. Please try again later." },
  weGet: {
    uz: "Google bizga faqat ismingiz, pochtangiz va profil rasmingizni beradi.",
    ru: "Google передаст нам только ваше имя, почту и фото профиля.",
    en: "Google shares only your name, email and profile picture with us.",
  },
  privacy: { uz: "Maxfiylik siyosati", ru: "Политика конфиденциальности", en: "Privacy policy" },
} satisfies Record<string, Record<Locale, string>>;

export function useAuthText() {
  const locale = useStore((s) => s.locale);
  return (key: keyof typeof AUTH_TEXT) => AUTH_TEXT[key][locale] ?? AUTH_TEXT[key].ru;
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/** White Google button. One button signs in, and creates the account the first time. */
export function GoogleSignInButton({ next, className }: { next?: string; className?: string }) {
  const t = useAuthText();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      await signInWithGoogle(next);
      // The browser now leaves for Google; keep the button disabled until then.
    } catch {
      toast.error(t("failed"));
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void start()}
      disabled={busy}
      className={cn(
        "flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#dadce0] bg-white px-5 py-3 text-base font-semibold text-[#1f1f1f] shadow-sm transition hover:bg-[#f8f9fa] disabled:opacity-60",
        className,
      )}
    >
      <GoogleLogo />
      <span>{busy ? t("opening") : t("google")}</span>
    </button>
  );
}

/** "Google shares only…" line with a link to the privacy policy. */
export function GoogleSignInNote() {
  const t = useAuthText();
  return (
    <p className="text-xs text-muted-foreground">
      {t("weGet")}{" "}
      <Link to="/privacy" className="font-semibold text-primary hover:underline">{t("privacy")}</Link>
    </p>
  );
}
