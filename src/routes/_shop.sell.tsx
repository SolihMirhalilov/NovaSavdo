import type React from "react";
import { useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Check, Megaphone, Percent, Phone, Send, Store, Truck } from "lucide-react";
import { GoogleSignInButton } from "@/components/shop/GoogleSignIn";
import { normalizePhone } from "@/lib/checkout";
import { useCustomer } from "@/lib/customerAuth";
import { storePhone, telHref } from "@/lib/contacts";
import { formatUZS } from "@/lib/format";
import { meta } from "@/lib/meta";
import {
  ITEMS_RANGES,
  ITEMS_RANGE_LABEL,
  SELLER_CATEGORIES,
  SELLER_CATEGORY_LABEL,
  SELLER_TERMS as T,
  submitApplication,
  validateApplication,
  type ApplicationErrors,
  type ApplicationField,
  type ApplicationInput,
  type SubmitResult,
} from "@/lib/sellerApplication";
import { getState, useStore } from "@/lib/store";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Page for shops that come from Instagram: the terms, how it works and an application form. Link: /sell */

type L = Record<Locale, string>;
const TEXT = {
  metaTitle: { ru: "Продавайте в Nuqta", uz: "Nuqta'da soting", en: "Sell on Nuqta" },
  metaDescription: {
    ru: `Первые ${T.freeShops} магазинов работают ${T.freeMonths} месяца без комиссии. Оставьте заявку, и мы позвоним.`,
    uz: `Dastlabki ${T.freeShops} ta do'kon ${T.freeMonths} oy komissiyasiz ishlaydi. Ariza qoldiring, biz qo'ng'iroq qilamiz.`,
    en: `The first ${T.freeShops} shops pay no commission for ${T.freeMonths} months. Apply and we'll call you.`,
  },
  badge: { ru: "Для магазинов одежды", uz: "Kiyim do'konlari uchun", en: "For clothing shops" },
  title: { ru: "Продавайте в Nuqta", uz: "Nuqta'da soting", en: "Sell on Nuqta" },
  lead: {
    ru: "Покупатель собирает готовый образ из вещей разных магазинов Ташкента и покупает его одним заказом. Ваши вещи попадают в эти образы рядом с вещами других магазинов.",
    uz: "Xaridor Toshkentdagi turli do'konlarning kiyimlaridan tayyor obraz yig'adi va uni bitta buyurtma bilan sotib oladi. Sizning kiyimlaringiz boshqa do'konlar kiyimlari bilan birga shu obrazlarga tushadi.",
    en: "Shoppers put together a complete look from clothes of different Tashkent shops and buy it in one order. Your clothes go into these looks next to other shops' clothes.",
  },
  offer: {
    ru: `Первые ${T.freeShops} магазинов: ${T.freeMonths} месяца без комиссии`,
    uz: `Dastlabki ${T.freeShops} ta do'kon: ${T.freeMonths} oy komissiyasiz`,
    en: `First ${T.freeShops} shops: ${T.freeMonths} months with no commission`,
  },
  apply: { ru: "Оставить заявку", uz: "Ariza qoldirish", en: "Apply" },
  howLink: { ru: "Как это работает", uz: "Qanday ishlaydi", en: "How it works" },

  termsTitle: { ru: "Условия", uz: "Shartlar", en: "Terms" },
  freeTitle: {
    ru: `${T.freeMonths} месяца без комиссии`,
    uz: `${T.freeMonths} oy komissiyasiz`,
    en: `${T.freeMonths} months with no commission`,
  },
  freeLabel: {
    ru: `Первым ${T.freeShops} магазинам`,
    uz: `Dastlabki ${T.freeShops} ta do'konga`,
    en: `For the first ${T.freeShops} shops`,
  },
  freeText: {
    ru: `Взамен вы рассказываете о Nuqta у себя: ${T.storiesPerMonth} сторис и ${T.postsPerMonth} пост в месяц и ссылка на Nuqta в шапке профиля.`,
    uz: `Buning evaziga o'z sahifangizda Nuqta haqida aytasiz: oyiga ${T.storiesPerMonth} ta stories va ${T.postsPerMonth} ta post, profilingiz bio qismida esa Nuqta havolasi.`,
    en: `In return you tell your followers about Nuqta: ${T.storiesPerMonth} stories and ${T.postsPerMonth} post a month, and a Nuqta link in your profile bio.`,
  },
  commissionTitle: {
    ru: `${T.commissionPercent}% с продажи`,
    uz: `Sotuvdan ${T.commissionPercent}%`,
    en: `${T.commissionPercent}% per sale`,
  },
  commissionLabel: {
    ru: `После ${T.freeMonths} месяцев`,
    uz: `${T.freeMonths} oydan keyin`,
    en: `After ${T.freeMonths} months`,
  },
  commissionText: {
    ru: "Комиссия берётся с каждой проданной вещи.",
    uz: "Komissiya har bir sotilgan kiyimdan olinadi.",
    en: "Commission is taken from each item sold.",
  },
  deliveryTitle: {
    ru: "Доставку платит покупатель",
    uz: "Yetkazishni xaridor to'laydi",
    en: "The shopper pays for delivery",
  },
  deliveryLabel: { ru: "{price} за заказ", uz: "Buyurtma uchun {price}", en: "{price} per order" },
  deliveryText: {
    ru: "Одна доставка на весь заказ, сколько бы магазинов в нём ни было. От {free} доставка для покупателя бесплатная, её оплачивает Nuqta.",
    uz: "Buyurtmada nechta do'kon bo'lishidan qat'i nazar, bitta yetkazish. {free}dan boshlab xaridor uchun yetkazish bepul, uni Nuqta to'laydi.",
    en: "One delivery for the whole order, however many shops are in it. From {free} delivery is free for the shopper; Nuqta pays for it.",
  },
  returns: {
    ru: "Возвраты: если вещь не подошла, обратную доставку платит покупатель. Если вещь с браком, платит магазин.",
    uz: "Qaytarish: kiyim mos kelmasa, qaytarib yuborishni xaridor to'laydi. Kiyim nuqsonli bo'lsa, do'kon to'laydi.",
    en: "Returns: if an item doesn't fit, the shopper pays to send it back. If it's faulty, the shop pays.",
  },

  stepsTitle: { ru: "Как это работает", uz: "Qanday ishlaydi", en: "How it works" },
  s1: { ru: "Оставляете заявку", uz: "Ariza qoldirasiz", en: "You apply" },
  s1t: {
    ru: "Пара минут: название магазина, телефон и Instagram.",
    uz: "Bir necha daqiqa: do'kon nomi, telefon va Instagram.",
    en: "A couple of minutes: shop name, phone and Instagram.",
  },
  s2: {
    ru: "Мы звоним и подключаем вас",
    uz: "Qo'ng'iroq qilib, sizni ulaymiz",
    en: "We call and set you up",
  },
  s2t: {
    ru: "Расскажем условия, ответим на вопросы и откроем ваш магазин в Nuqta.",
    uz: "Shartlarni aytib beramiz, savollarga javob beramiz va Nuqta'da do'koningizni ochamiz.",
    en: "We go through the terms, answer questions and open your shop on Nuqta.",
  },
  s3: { ru: "Добавляете вещи", uz: "Kiyimlarni qo'shasiz", en: "You add your clothes" },
  s3t: {
    ru: "Фото, цены и размеры. С первыми вещами поможем.",
    uz: "Rasm, narx va o'lchamlar. Birinchi kiyimlarda yordam beramiz.",
    en: "Photos, prices and sizes. We help with the first ones.",
  },
  s4: { ru: "Приходит заказ", uz: "Buyurtma keladi", en: "An order comes in" },
  s4t: {
    ru: `Вы привозите вещь в точку сборки Nuqta за ${T.dropOffHours} часа.`,
    uz: `Kiyimni ${T.dropOffHours} soat ichida Nuqta yig'ish punktiga olib kelasiz.`,
    en: `You bring the item to Nuqta's packing point within ${T.dropOffHours} hours.`,
  },
  s5: { ru: "Мы доставляем образ", uz: "Obrazni biz yetkazamiz", en: "We deliver the look" },
  s5t: {
    ru: "Собираем вещи всех магазинов в один пакет и везём покупателю.",
    uz: "Barcha do'konlar kiyimlarini bitta paketga yig'ib, xaridorga olib boramiz.",
    en: "We pack the items from every shop into one bag and take it to the shopper.",
  },

  formTitle: { ru: "Заявка", uz: "Ariza", en: "Application" },
  formLead: {
    ru: "Мы позвоним, расскажем об условиях и ответим на вопросы.",
    uz: "Qo'ng'iroq qilib, shartlarni aytib beramiz va savollaringizga javob beramiz.",
    en: "We'll call you, go through the terms and answer your questions.",
  },
  shopName: { ru: "Название магазина *", uz: "Do'kon nomi *", en: "Shop name *" },
  contactName: { ru: "Ваше имя *", uz: "Ismingiz *", en: "Your name *" },
  phone: { ru: "Телефон *", uz: "Telefon *", en: "Phone *" },
  instagram: { ru: "Instagram магазина *", uz: "Do'kon Instagrami *", en: "Shop's Instagram *" },
  telegram: {
    ru: "Telegram (необязательно)",
    uz: "Telegram (ixtiyoriy)",
    en: "Telegram (optional)",
  },
  categories: { ru: "Что продаёте", uz: "Nima sotasiz", en: "What you sell" },
  items: {
    ru: "Сколько вещей в наличии",
    uz: "Mavjud kiyimlar soni",
    en: "How many items you have",
  },
  comment: { ru: "Комментарий", uz: "Izoh", en: "Comment" },
  commentHint: {
    ru: "Например, где находится магазин или когда удобно позвонить",
    uz: "Masalan, do'kon qayerda yoki qachon qo'ng'iroq qilish qulay",
    en: "For example, where the shop is or when it's best to call",
  },
  send: { ru: "Отправить заявку", uz: "Arizani yuborish", en: "Send application" },
  sending: { ru: "Отправляем…", uz: "Yuborilmoqda…", en: "Sending…" },
  privacy: {
    ru: "Эти данные нужны только чтобы связаться с вами по заявке.",
    uz: "Bu ma'lumotlar faqat ariza bo'yicha siz bilan bog'lanish uchun kerak.",
    en: "We use these details only to contact you about your application.",
  },
  privacyLink: {
    ru: "Политика конфиденциальности",
    uz: "Maxfiylik siyosati",
    en: "Privacy policy",
  },
  callInstead: { ru: "Удобнее по телефону?", uz: "Telefonda qulayroqmi?", en: "Prefer to call?" },

  err_shopName: {
    ru: "Укажите название магазина",
    uz: "Do'kon nomini kiriting",
    en: "Enter the shop name",
  },
  err_contactName: { ru: "Укажите имя", uz: "Ismingizni kiriting", en: "Enter your name" },
  err_phone: {
    ru: "Введите номер в формате +998 XX XXX XX XX",
    uz: "Raqamni +998 XX XXX XX XX ko'rinishida kiriting",
    en: "Enter the number as +998 XX XXX XX XX",
  },
  err_instagram: {
    ru: "Укажите Instagram магазина, например @shop",
    uz: "Do'kon Instagramini kiriting, masalan @shop",
    en: "Enter the shop's Instagram, for example @shop",
  },
  err_telegram: {
    ru: "Проверьте Telegram: латиница, цифры и _",
    uz: "Telegramni tekshiring: lotin harflari, raqamlar va _",
    en: "Check the Telegram name: Latin letters, digits and _",
  },
  err_comment: {
    ru: "Не больше 500 знаков",
    uz: "500 belgidan oshmasin",
    en: "500 characters at most",
  },
  fail_too_many: {
    ru: "С этого номера уже пришли заявки, мы позвоним. Если срочно, позвоните нам.",
    uz: "Bu raqamdan arizalar allaqachon kelgan, biz qo'ng'iroq qilamiz. Shoshilinch bo'lsa, bizga qo'ng'iroq qiling.",
    en: "We already have applications from this number and will call you. If it's urgent, call us.",
  },
  fail_busy: {
    ru: "Сейчас очень много заявок. Попробуйте через час или позвоните нам.",
    uz: "Hozir arizalar juda ko'p. Bir soatdan keyin urinib ko'ring yoki bizga qo'ng'iroq qiling.",
    en: "We're getting a lot of applications right now. Try again in an hour or call us.",
  },
  fail_invalid: {
    ru: "Проверьте поля формы.",
    uz: "Forma maydonlarini tekshiring.",
    en: "Please check the form fields.",
  },
  fail_network: {
    ru: "Не получилось отправить. Проверьте интернет и попробуйте ещё раз.",
    uz: "Yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.",
    en: "Couldn't send. Check your connection and try again.",
  },
  doneTitle: { ru: "Заявка отправлена", uz: "Ariza yuborildi", en: "Application sent" },
  doneText: {
    ru: "Спасибо! Мы позвоним на номер {phone}, расскажем об условиях и ответим на вопросы.",
    uz: "Rahmat! {phone} raqamiga qo'ng'iroq qilib, shartlarni aytib beramiz va savollarga javob beramiz.",
    en: "Thank you! We'll call {phone}, go through the terms and answer your questions.",
  },
  toShop: { ru: "Перейти в магазин", uz: "Do'konga o'tish", en: "Go to the shop" },
  signInTitle: {
    ru: "Сначала войдите через Google",
    uz: "Avval Google orqali kiring",
    en: "First, sign in with Google",
  },
  signInText: {
    ru: "Заявка привяжется к этому аккаунту. Когда мы её одобрим, с этим же аккаунтом откроется ваш кабинет продавца: товары, склад, заказы и отчёт.",
    uz: "Ariza shu akkauntga bog'lanadi. Uni tasdiqlaganimizda, shu akkaunt bilan sotuvchi kabinetingiz ochiladi: tovarlar, ombor, buyurtmalar va hisobot.",
    en: "Your application is tied to this account. Once we approve it, your seller cabinet opens with the same account: items, stock, orders and reports.",
  },
  account: { ru: "Аккаунт: {email}", uz: "Akkaunt: {email}", en: "Account: {email}" },
  doneAccount: {
    ru: "После одобрения кабинет откроется по кнопке ниже. Там же видно, на каком этапе заявка.",
    uz: "Tasdiqlangandan keyin kabinet pastdagi tugma orqali ochiladi. Ariza qaysi bosqichda ekanini ham o'sha yerda ko'rasiz.",
    en: "Once approved, the cabinet opens from the button below. You can also see there where your application stands.",
  },
  toCabinet: { ru: "Кабинет продавца", uz: "Sotuvchi kabineti", en: "Seller cabinet" },
  fail_already_seller: {
    ru: "Этот аккаунт уже привязан к магазину. Откройте кабинет продавца.",
    uz: "Bu akkaunt allaqachon do'konga bog'langan. Sotuvchi kabinetini oching.",
    en: "This account already has a shop. Open the seller cabinet.",
  },
} satisfies Record<string, L>;
type Key = keyof typeof TEXT;

export const Route = createFileRoute("/_shop/sell")({
  head: () => {
    const l = getState().locale;
    return meta(
      TEXT.metaTitle[l] ?? TEXT.metaTitle.ru,
      TEXT.metaDescription[l] ?? TEXT.metaDescription.ru,
    );
  },
  component: Sell,
});

function useText() {
  const locale = useStore((s) => s.locale);
  const t = (k: Key, vars: Record<string, string> = {}) => {
    let out: string = TEXT[k][locale] ?? TEXT[k].ru;
    for (const [name, value] of Object.entries(vars)) out = out.split(`{${name}}`).join(value);
    return out;
  };
  return { locale, t };
}

function Sell() {
  const { t } = useText();
  const phone = storePhone(useStore((s) => s.settings.phone));
  return (
    <div className="space-y-12 pb-10 sm:space-y-16">
      <Hero />
      <Terms />
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.1fr]">
        <Steps />
        <ApplicationForm />
      </div>
      <p className="text-center text-sm text-muted-foreground">
        {t("callInstead")}{" "}
        <a
          href={telHref(phone)}
          className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
        >
          <Phone className="h-4 w-4" />
          {phone}
        </a>
      </p>
    </div>
  );
}

function Hero() {
  const { t } = useText();
  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] bg-navy text-navy-foreground">
      <div aria-hidden className="absolute inset-0 -z-10 bg-stars opacity-60" />
      <div
        aria-hidden
        className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-accent/40 blur-3xl"
      />
      <div
        aria-hidden
        className="absolute -bottom-32 -left-20 -z-10 h-96 w-96 rounded-full bg-[#2340A8]/50 blur-3xl"
      />
      <div className="max-w-3xl space-y-6 p-6 sm:p-12">
        <span className="inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-accent">
          <Store className="h-3.5 w-3.5" />
          {t("badge")}
        </span>
        <h1 className="text-4xl font-extrabold leading-tight sm:text-6xl">{t("title")}</h1>
        <p className="text-base opacity-85 sm:text-lg">{t("lead")}</p>
        <p className="inline-flex items-center gap-2 rounded-2xl bg-accent px-4 py-2 text-base font-extrabold text-accent-foreground sm:text-lg">
          <Percent className="h-5 w-5 shrink-0" />
          {t("offer")}
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            href="#apply"
            className="group inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-bold text-navy shadow-lg transition hover:-translate-y-0.5"
          >
            {t("apply")}
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </a>
          <a
            href="#how"
            className="inline-flex items-center gap-2 rounded-xl border border-navy-foreground/40 px-5 py-3 font-bold transition hover:-translate-y-0.5 hover:bg-white/10"
          >
            {t("howLink")}
          </a>
        </div>
      </div>
    </section>
  );
}

function Terms() {
  const { t } = useText();
  const cards: {
    icon: React.ElementType;
    label: string;
    title: string;
    text: string;
    accent?: boolean;
  }[] = [
    {
      icon: Megaphone,
      label: t("freeLabel"),
      title: t("freeTitle"),
      text: t("freeText"),
      accent: true,
    },
    {
      icon: Percent,
      label: t("commissionLabel"),
      title: t("commissionTitle"),
      text: t("commissionText"),
    },
    {
      icon: Truck,
      label: t("deliveryLabel", { price: formatUZS(T.delivery) }),
      title: t("deliveryTitle"),
      text: t("deliveryText", { free: formatUZS(T.freeDeliveryFrom) }),
    },
  ];
  return (
    <section className="space-y-5">
      <h2 className="text-2xl font-extrabold sm:text-3xl">{t("termsTitle")}</h2>
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map(({ icon: Icon, label, title, text, accent }) => (
          <div
            key={title}
            className={cn(
              "space-y-3 rounded-2xl border p-5",
              accent && "border-accent bg-accent/10",
            )}
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-navy text-navy-foreground">
              <Icon className="h-5 w-5" />
            </span>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">{label}</p>
            <h3 className="text-xl font-extrabold">{title}</h3>
            <p className="text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{t("returns")}</p>
    </section>
  );
}

function Steps() {
  const { t } = useText();
  const steps: [Key, Key][] = [
    ["s1", "s1t"],
    ["s2", "s2t"],
    ["s3", "s3t"],
    ["s4", "s4t"],
    ["s5", "s5t"],
  ];
  return (
    <section id="how" className="scroll-mt-24 space-y-5">
      <h2 className="text-2xl font-extrabold sm:text-3xl">{t("stepsTitle")}</h2>
      <ol className="relative space-y-5 before:absolute before:bottom-4 before:left-5 before:top-4 before:w-px before:bg-border">
        {steps.map(([head, text], i) => (
          <li key={head} className="relative flex gap-4">
            <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent font-extrabold text-accent-foreground shadow-md">
              {i + 1}
            </span>
            <div className="pt-1">
              <p className="font-bold">{t(head)}</p>
              <p className="text-sm text-muted-foreground">{t(text)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const EMPTY: ApplicationInput = {
  shopName: "",
  contactName: "",
  phone: "",
  instagram: "",
  telegram: "",
  categories: [],
  itemsRange: "",
  comment: "",
};

function ApplicationForm() {
  const { locale, t } = useText();
  const { user, ready } = useCustomer();
  const [v, setV] = useState<ApplicationInput>(EMPTY);
  const [errors, setErrors] = useState<ApplicationErrors>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [trap, setTrap] = useState("");
  const set =
    (k: keyof ApplicationInput) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setV((x) => ({ ...x, [k]: e.target.value }));
      if (k in errors) setErrors((x) => ({ ...x, [k]: undefined }));
    };
  const toggleCategory = (c: string) =>
    setV((x) => ({
      ...x,
      categories: x.categories.includes(c)
        ? x.categories.filter((y) => y !== c)
        : [...x.categories, c],
    }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateApplication(v);
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    // Bots fill every field, people never see this one.
    if (trap) {
      setResult({ ok: true });
      return;
    }
    setBusy(true);
    const r = await submitApplication(v, locale);
    setBusy(false);
    setResult(r);
  };

  if (result?.ok) {
    return (
      <section
        id="apply"
        className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-6 text-center shadow-sm"
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600">
          <Check className="h-7 w-7" />
        </span>
        <h2 className="text-2xl font-extrabold">{t("doneTitle")}</h2>
        <p className="text-muted-foreground">{t("doneText", { phone: normalizePhone(v.phone) })}</p>
        <p className="text-muted-foreground">{t("doneAccount")}</p>
        <Link
          to="/seller"
          className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-accent-foreground"
        >
          {t("toCabinet")} <ArrowRight className="h-4 w-4" />
        </Link>
      </section>
    );
  }

  const err = (f: ApplicationField) => (errors[f] ? t(`err_${f}` as Key) : undefined);
  if (!ready || !user)
    return (
      <section id="apply" className="scroll-mt-24 space-y-4 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <h2 className="text-2xl font-extrabold">{t("formTitle")}</h2>
        <div className="space-y-2 rounded-xl bg-muted/50 p-4">
          <h3 className="font-bold">{t("signInTitle")}</h3>
          <p className="text-sm text-muted-foreground">{t("signInText")}</p>
        </div>
        {ready && <GoogleSignInButton next="/sell#apply" className="w-full" />}
      </section>
    );
  return (
    <section id="apply" className="scroll-mt-24 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-2xl font-extrabold">{t("formTitle")}</h2>
          <p className="text-sm text-muted-foreground">{t("formLead")}</p>
          <p className="text-xs text-muted-foreground">{t("account", { email: user.email ?? "" })}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={t("shopName")}
            value={v.shopName}
            onChange={set("shopName")}
            error={err("shopName")}
            maxLength={60}
            autoComplete="organization"
          />
          <Input
            label={t("contactName")}
            value={v.contactName}
            onChange={set("contactName")}
            error={err("contactName")}
            maxLength={60}
            autoComplete="name"
          />
          <Input
            label={t("phone")}
            value={v.phone}
            onChange={set("phone")}
            error={err("phone")}
            type="tel"
            inputMode="tel"
            placeholder="+998 90 123 45 67"
            autoComplete="tel"
            maxLength={25}
          />
          <Input
            label={t("instagram")}
            value={v.instagram}
            onChange={set("instagram")}
            error={err("instagram")}
            placeholder="@shop"
            autoCapitalize="none"
            maxLength={120}
          />
          <Input
            label={t("telegram")}
            value={v.telegram}
            onChange={set("telegram")}
            error={err("telegram")}
            placeholder="@shop"
            autoCapitalize="none"
            maxLength={80}
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t("categories")}</legend>
          <div className="flex flex-wrap gap-2">
            {SELLER_CATEGORIES.map((c) => {
              const on = v.categories.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCategory(c)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm transition",
                    on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:border-primary",
                  )}
                >
                  {SELLER_CATEGORY_LABEL[c][locale]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t("items")}</legend>
          <div className="flex flex-wrap gap-2">
            {ITEMS_RANGES.map((r) => (
              <label
                key={r}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1.5 text-sm transition has-[:focus-visible]:ring-2",
                  v.itemsRange === r
                    ? "border-primary bg-primary text-primary-foreground"
                    : "hover:border-primary",
                )}
              >
                <input
                  type="radio"
                  name="items"
                  value={r}
                  checked={v.itemsRange === r}
                  onChange={() => setV((x) => ({ ...x, itemsRange: r }))}
                  className="sr-only"
                />
                {ITEMS_RANGE_LABEL[r][locale]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block space-y-1.5">
          <span className="text-sm font-semibold">{t("comment")}</span>
          <textarea
            value={v.comment}
            onChange={set("comment")}
            rows={3}
            maxLength={500}
            placeholder={t("commentHint")}
            aria-invalid={!!errors.comment}
            className="w-full rounded-xl border px-4 py-3 text-sm outline-none focus:border-primary aria-[invalid=true]:border-destructive"
          />
          {errors.comment && <span className="text-xs text-destructive">{t("err_comment")}</span>}
        </label>
        <input
          type="text"
          name="website"
          value={trap}
          onChange={(e) => setTrap(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="absolute -left-[9999px] h-px w-px opacity-0"
        />
        {result && !result.ok && (
          <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            {t(`fail_${result.reason}` as Key)}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-base font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:bg-accent/90 disabled:opacity-60"
        >
          {busy ? t("sending") : t("send")}
          {!busy && <Send className="h-4 w-4" />}
        </button>
        <p className="text-xs text-muted-foreground">
          {t("privacy")}{" "}
          <Link to="/privacy" className="font-semibold text-primary hover:underline">
            {t("privacyLink")}
          </Link>
        </p>
      </form>
    </section>
  );
}

function Input({
  label,
  error,
  ...props
}: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <input
        {...props}
        aria-invalid={!!error}
        className="w-full rounded-xl border px-4 py-3 text-sm outline-none focus:border-primary aria-[invalid=true]:border-destructive"
      />
      {error && <span className="text-xs text-destructive">{error}</span>}
    </label>
  );
}
