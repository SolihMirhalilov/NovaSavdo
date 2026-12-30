import type { Locale } from "./types";

/** Texts of the sign-in parts, kept here so the shared dictionary stays untouched. */
export const AUTH_TEXT = {
  google: { uz: "Google orqali kirish", ru: "Войти через Google", en: "Sign in with Google" },
  opening: { uz: "Google ochilmoqda…", ru: "Открываем Google…", en: "Opening Google…" },
  signingIn: { uz: "Kirilmoqda…", ru: "Входим…", en: "Signing in…" },
  failed: { uz: "Google orqali kirib bo'lmadi. Keyinroq urinib ko'ring.", ru: "Не удалось войти через Google. Попробуйте позже.", en: "Couldn't sign in with Google. Please try again later." },
  weGet: {
    uz: "Google bizga faqat ismingiz, pochtangiz va profil rasmingizni beradi.",
    ru: "Google передаст нам только ваше имя, почту и фото профиля.",
    en: "Google shares only your name, email and profile picture with us.",
  },
  privacy: { uz: "Maxfiylik siyosati", ru: "Политика конфиденциальности", en: "Privacy policy" },
  inAppTitle: {
    uz: "Google bu ilova ichida kirishga ruxsat bermaydi",
    ru: "Google не даёт войти внутри этого приложения",
    en: "Google doesn't allow sign-in inside this app",
  },
  inAppLead: {
    uz: "Saytni Chrome yoki Safari'da oching, u yerda kirish ishlaydi. Yuqoridagi ⋮ yoki ••• tugmasini bosib, «Brauzerda ochish»ni tanlang.",
    ru: "Откройте сайт в Chrome или Safari, там вход работает. Нажмите ⋮ или ••• вверху и выберите «Открыть в браузере».",
    en: "Open the site in Chrome or Safari, where sign-in works. Tap ⋮ or ••• at the top and choose Open in browser.",
  },
  openBrowser: { uz: "Brauzerda ochish", ru: "Открыть в браузере", en: "Open in browser" },
  copyLink: { uz: "Havolani nusxalash", ru: "Скопировать ссылку", en: "Copy link" },
  copied: { uz: "Havola nusxalandi. Uni brauzerga qo'ying.", ru: "Ссылка скопирована. Вставьте её в браузер.", en: "Link copied. Paste it into your browser." },
  cabinet: { uz: "Kabinet", ru: "Кабинет", en: "Account" },
} satisfies Record<string, Record<Locale, string>>;

export type AuthTextKey = keyof typeof AUTH_TEXT;
