import { createFileRoute } from "@tanstack/react-router";
import { telHref } from "@/lib/contacts";
import { meta } from "@/lib/meta";
import { getState, useStore } from "@/lib/store";
import type { Locale } from "@/lib/types";
import { trSetting } from "@/lib/tr";

type Section = { h: string; p: string[] };
type Policy = { title: string; updated: string; intro: string; sections: Section[]; contact: string };

/** Plain-language policy. Keep it true to what the site actually collects when features change. */
const POLICY: Record<Locale, Policy> = {
  ru: {
    title: "Политика конфиденциальности",
    updated: "Обновлено 29 декабря 2026 года",
    intro: "Здесь простыми словами описано, какие данные собирает интернет-магазин Nuqta, зачем и как с ними можно поступить.",
    sections: [
      { h: "Заказ", p: ["Когда вы оформляете заказ, мы получаем ваше имя, телефон, адрес и комментарий, а также список товаров. Это нужно, чтобы позвонить вам для подтверждения и доставить заказ."] },
      { h: "Заявка магазина", p: ["Когда магазин оставляет заявку на странице «Продавцам», мы получаем название магазина, имя, телефон, Instagram, Telegram и комментарий. Это нужно только чтобы позвонить по заявке и подключить магазин."] },
      { h: "Вход через Google", p: ["Входить не обязательно, заказ можно сделать и без аккаунта.", "Если вы входите через Google, Google передаёт нам ваше имя, адрес почты и фото профиля. Мы используем их только для входа, чтобы показать ваши заказы и личные данные на любом устройстве. Пароль от Google мы не видим и не храним."] },
      { h: "Данные на вашем устройстве", p: ["Корзина, избранное, ваши размеры, язык, история поиска и заказы, сделанные с этого устройства, хранятся в памяти браузера. Их можно удалить, очистив данные сайта в браузере."] },
      { h: "Поиск", p: ["Мы считаем, какие слова ищут чаще всего, чтобы показывать популярные запросы. Если вы вошли в аккаунт, история ваших поисков сохраняется в нём."] },
      { h: "Примерка на себе", p: ["Фото для примерки отправляется в ИИ-сервис только для этой примерки. Мы его не сохраняем."] },
      { h: "Где хранятся данные", p: ["Сайт работает на Cloudflare, а база данных и вход размещены в Supabase. Эти компании обрабатывают данные по нашему поручению."] },
      { h: "Кому мы передаём данные", p: ["Мы не продаём ваши данные и не передаём их для рекламы. Мы передаём их другим только когда это нужно для доставки заказа или когда этого требует закон."] },
      { h: "Ваши права", p: ["Вы можете попросить показать, исправить или удалить ваши данные и аккаунт. Свяжитесь с нами, и мы сделаем это."] },
    ],
    contact: "Связаться с нами",
  },
  uz: {
    title: "Maxfiylik siyosati",
    updated: "29-dekabr, 2026-yilda yangilangan",
    intro: "Bu yerda Nuqta internet-do'koni qanday ma'lumotlarni yig'ishi, nima uchun va ular bilan nima qilish mumkinligi oddiy so'zlar bilan yozilgan.",
    sections: [
      { h: "Buyurtma", p: ["Buyurtma berganingizda ismingiz, telefoningiz, manzilingiz, izohingiz va mahsulotlar ro'yxatini olamiz. Bu sizga tasdiqlash uchun qo'ng'iroq qilish va buyurtmani yetkazish uchun kerak."] },
      { h: "Do'kon arizasi", p: ["Do'kon «Sotuvchilarga» sahifasida ariza qoldirganda, biz do'kon nomi, ism, telefon, Instagram, Telegram va izohni olamiz. Bu faqat ariza bo'yicha qo'ng'iroq qilish va do'konni ulash uchun kerak."] },
      { h: "Google orqali kirish", p: ["Kirish shart emas, hisobsiz ham buyurtma berish mumkin.", "Google orqali kirsangiz, Google bizga ismingiz, pochta manzilingiz va profil rasmingizni beradi. Ulardan faqat kirish uchun, buyurtmalaringiz va ma'lumotlaringizni istalgan qurilmada ko'rsatish uchun foydalanamiz. Google parolingizni ko'rmaymiz va saqlamaymiz."] },
      { h: "Qurilmangizdagi ma'lumotlar", p: ["Savat, sevimlilar, o'lchamlaringiz, til, qidiruv tarixi va shu qurilmadan berilgan buyurtmalar brauzer xotirasida saqlanadi. Ularni brauzerda sayt ma'lumotlarini tozalab o'chirishingiz mumkin."] },
      { h: "Qidiruv", p: ["Mashhur so'rovlarni ko'rsatish uchun qaysi so'zlar ko'proq qidirilishini hisoblaymiz. Hisobingizga kirgan bo'lsangiz, qidiruv tarixingiz hisobda saqlanadi."] },
      { h: "O'zingizda kiyib ko'rish", p: ["Kiyib ko'rish uchun rasm faqat shu kiyib ko'rish uchun sun'iy intellekt xizmatiga yuboriladi. Biz uni saqlamaymiz."] },
      { h: "Ma'lumotlar qayerda saqlanadi", p: ["Sayt Cloudflare'da ishlaydi, ma'lumotlar bazasi va kirish tizimi Supabase'da joylashgan. Bu kompaniyalar ma'lumotlarni bizning topshirig'imiz bilan qayta ishlaydi."] },
      { h: "Ma'lumotlarni kimga beramiz", p: ["Ma'lumotlaringizni sotmaymiz va reklama uchun bermaymiz. Ularni boshqalarga faqat buyurtmani yetkazish uchun kerak bo'lganda yoki qonun talab qilganda beramiz."] },
      { h: "Huquqlaringiz", p: ["Ma'lumotlaringiz va hisobingizni ko'rsatish, tuzatish yoki o'chirishni so'rashingiz mumkin. Biz bilan bog'laning, biz buni bajaramiz."] },
    ],
    contact: "Biz bilan bog'lanish",
  },
  en: {
    title: "Privacy policy",
    updated: "Updated December 29, 2026",
    intro: "This page explains in plain words what data the Nuqta online shop collects, why, and what you can do about it.",
    sections: [
      { h: "Orders", p: ["When you place an order, we receive your name, phone number, address, comment and the list of items. We need these to call you to confirm the order and to deliver it."] },
      { h: "Shop applications", p: ["When a shop applies on the \"For sellers\" page, we receive the shop name, contact name, phone, Instagram, Telegram and comment. We use them only to call about the application and set the shop up."] },
      { h: "Sign in with Google", p: ["Signing in is optional; you can order without an account.", "If you sign in with Google, Google shares your name, email address and profile picture with us. We use them only to sign you in and to show your orders and details on any device. We never see or store your Google password."] },
      { h: "Data on your device", p: ["Your cart, favourites, sizes, language, search history and orders placed from this device are kept in your browser's storage. You can delete them by clearing this site's data in your browser."] },
      { h: "Search", p: ["We count which words are searched most often to show popular searches. If you're signed in, your search history is saved to your account."] },
      { h: "Try it on yourself", p: ["The photo for a try-on is sent to an AI service only for that try-on. We don't keep it."] },
      { h: "Where data is stored", p: ["The site runs on Cloudflare, and the database and sign-in run on Supabase. These companies process data on our behalf."] },
      { h: "Who we share data with", p: ["We don't sell your data or share it for advertising. We share it with others only when it's needed to deliver your order or when the law requires it."] },
      { h: "Your rights", p: ["You can ask us to show, correct or delete your data and your account. Contact us and we'll do it."] },
    ],
    contact: "Contact us",
  },
};

export const Route = createFileRoute("/_shop/privacy")({
  head: () => {
    const p = POLICY[getState().locale] ?? POLICY.ru;
    return meta(p.title, p.intro);
  },
  component: Privacy,
});

function Privacy() {
  const locale = useStore((s) => s.locale);
  const settings = useStore((s) => s.settings);
  const p = POLICY[locale] ?? POLICY.ru;
  return (
    <article className="mx-auto max-w-2xl space-y-6 py-4">
      <header className="space-y-2">
        <h1 className="text-2xl font-extrabold">{p.title}</h1>
        <p className="text-xs text-muted-foreground">{p.updated}</p>
        <p className="text-muted-foreground">{p.intro}</p>
      </header>
      {p.sections.map((s) => (
        <section key={s.h} className="space-y-2">
          <h2 className="text-lg font-bold">{s.h}</h2>
          {s.p.map((line) => <p key={line} className="text-sm leading-relaxed">{line}</p>)}
        </section>
      ))}
      <section className="space-y-1 rounded-2xl bg-muted p-4 text-sm">
        <h2 className="font-bold">{p.contact}</h2>
        <p>{settings.storeName}</p>
        {settings.phone && <p><a href={telHref(settings.phone)} className="font-semibold text-primary hover:underline">{settings.phone}</a></p>}
        {settings.address && <p className="text-muted-foreground">{trSetting(settings.address)}</p>}
      </section>
    </article>
  );
}
