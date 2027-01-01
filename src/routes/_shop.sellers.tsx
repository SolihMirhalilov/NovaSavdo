import type React from "react";
// One page for sellers: what Nuqta gives a shop, the terms, and opening a shop right here.
import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Bot,
  ChevronDown,
  ClipboardCheck,
  Handshake,
  Languages,
  Megaphone,
  MessageCircle,
  Percent,
  Phone,
  PhoneCall,
  Scissors,
  Send,
  Shirt,
  Sparkles,
  Store,
  Truck,
  Users,
} from "lucide-react";
import { OpenShop } from "@/components/seller/OpenShop";
import { CategoryIcon } from "@/components/shop/CategoryIcon";
import { ChatDemo, MARK, Reveal, Stat } from "@/components/shop/landing";
import { InstagramIcon } from "@/components/shop/SocialLinks";
import {
  INSTAGRAM_HANDLE,
  INSTAGRAM_URL,
  TELEGRAM_BOT_HANDLE,
  TELEGRAM_BOT_URL,
  TELEGRAM_CHANNEL_URL,
  telHref,
} from "@/lib/contacts";
import { fetchOutfitMaxDiscount } from "@/lib/db";
import { meta } from "@/lib/meta";
import { hasOutfitPng } from "@/lib/outfit";
import { SELLER_TERMS as T } from "@/lib/sellerApplication";
import { useStore } from "@/lib/store";
import { tr, trf } from "@/lib/tr";

/** A price in sums that reads the same while the page hydrates (tr() follows the render locale). */
const sum = (n: number) => `${new Intl.NumberFormat("ru-RU").format(n).replace(/\u00a0/g, " ")} ${tr("сум")}`;

export const Route = createFileRoute("/_shop/sellers")({
  head: () =>
    meta(
      tr("Продавцам"),
      tr("Откройте свой магазин на Nuqta за пару минут: товары из Telegram, продажи в готовых образах и заказы, которые подтверждает менеджер."),
    ),
  component: Sellers,
});

function Sellers() {
  const phone = useStore((s) => s.settings.phone);
  const products = useStore((s) => s.products);
  const [max, setMax] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchOutfitMaxDiscount()
      .then((n) => {
        if (!cancelled) setMax(n);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
  const lookReady = products.filter((p) => p.outfit?.enabled && hasOutfitPng(p)).length;

  return (
    <div className="space-y-16 overflow-x-clip pb-6 sm:space-y-24">
      <Hero />

      {products.length > 0 && (
        <Reveal as="section" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          <Stat value={products.length} label={tr("товаров уже в каталоге")} />
          {lookReady > 0 && (
            <Stat value={lookReady} label={tr("вещей готовы для конструктора образа")} />
          )}
          {max > 0 && (
            <Stat value={max} suffix="%" label={tr("максимальная скидка за образ")} gold />
          )}
        </Reveal>
      )}

      <Benefits />
      <HowItWorks />
      <Terms />
      <Open />
      <Categories />
      <Questions />
      <Apply phone={phone} />
    </div>
  );
}

function Hero() {
  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] bg-navy text-navy-foreground">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-stars opacity-70 motion-safe:animate-nuqta-drift"
      />
      <div
        aria-hidden
        className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-accent/35 blur-3xl motion-safe:animate-nuqta-glow"
      />
      <div
        aria-hidden
        className="absolute -bottom-32 -right-20 -z-10 h-96 w-96 rounded-full bg-[#2340A8]/50 blur-3xl [animation-delay:-3s] motion-safe:animate-nuqta-glow"
      />

      <div className="grid w-full items-center gap-10 p-6 sm:p-12 lg:grid-cols-[1.2fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Link
            to="/about"
            className="inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-accent transition hover:bg-accent/20 motion-safe:animate-nuqta-pop"
          >
            <Handshake className="h-3.5 w-3.5" />
            {tr("Партнёрство")}
          </Link>
          <h1 className="font-script text-5xl font-bold leading-[0.95] motion-safe:animate-nuqta-pop sm:text-7xl">
            {tr("Продавайте вместе с Nuqta")}
          </h1>
          <p className="max-w-xl text-base opacity-85 sm:text-lg">
            {tr(
              "Откройте свой магазин за пару минут. Ваши вещи попадают в каталог и в готовые образы, которые собирают покупатели, а заказы подтверждает менеджер Nuqta.",
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <a
              href="#open"
              className="group inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent/90"
            >
              {tr("Открыть магазин")}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </a>
            <a
              href="#how"
              className="inline-flex items-center gap-2 rounded-xl border border-navy-foreground/40 px-5 py-3 font-bold transition hover:-translate-y-0.5 hover:bg-white/10"
            >
              {tr("Как это работает")}
            </a>
          </div>
        </div>

        <div className="relative mx-auto hidden h-72 w-72 sm:block lg:h-80 lg:w-80">
          <svg
            aria-hidden
            viewBox="0 0 200 200"
            className="absolute inset-0 h-full w-full text-accent motion-safe:animate-nuqta-spin"
          >
            <circle
              cx="100"
              cy="100"
              r="96"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="2 7"
              opacity="0.8"
            />
          </svg>
          <div
            aria-hidden
            className="absolute inset-12 rounded-full bg-accent/25 blur-2xl motion-safe:animate-nuqta-glow"
          />
          <img
            src={MARK}
            alt="Nuqta"
            width={256}
            height={256}
            className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_10px_30px_rgba(227,176,75,0.45)] motion-safe:animate-nuqta-float"
          />
          <Orbit className="left-0 top-6" delay="0s">
            <Store className="h-5 w-5" />
            {tr("Ваш магазин")}
          </Orbit>
          <Orbit className="right-0 top-1/3" delay="-1.5s">
            <Shirt className="h-5 w-5" />
            {tr("Образ")}
          </Orbit>
          <Orbit className="bottom-4 left-6" delay="-3s">
            <Users className="h-5 w-5" />
            {tr("Покупатели")}
          </Orbit>
        </div>
      </div>

      <a
        href="#benefits"
        aria-label={tr("Листайте вниз")}
        className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 opacity-70 transition hover:opacity-100 lg:block"
      >
        <ChevronDown className="h-7 w-7 motion-safe:animate-bounce" />
      </a>
    </section>
  );
}

/** A small floating label around the star mark. */
function Orbit({
  children,
  className,
  delay,
}: {
  children: React.ReactNode;
  className: string;
  delay: string;
}) {
  return (
    <span
      style={{ animationDelay: delay }}
      className={`absolute inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-sm font-bold backdrop-blur motion-safe:animate-nuqta-float ${className}`}
    >
      {children}
    </span>
  );
}

function Benefits() {
  const cards: { icon: React.ReactNode; title: string; text: string }[] = [
    {
      icon: <Bot className="h-6 w-6" />,
      title: tr("Товар из Telegram"),
      text: tr(
        "Пришлите фото альбомом и цену. Название, категорию и цвета бот заполнит сам, вы только проверяете.",
      ),
    },
    {
      icon: <Scissors className="h-6 w-6" />,
      title: tr("Фото без фона"),
      text: tr("Бот вырезает вещь из фото, чтобы она встала в конструктор образа рядом с другими."),
    },
    {
      icon: <Shirt className="h-6 w-6" />,
      title: tr("Продажи в образах"),
      text: tr(
        "Покупатели собирают образ из вещей разных разделов и получают скидку за комплект, поэтому берут сразу несколько вещей.",
      ),
    },
    {
      icon: <Sparkles className="h-6 w-6" />,
      title: tr("Примерка с ИИ"),
      text: tr("Покупатель может примерить образ на своём фото прямо на сайте."),
    },
    {
      icon: <Languages className="h-6 w-6" />,
      title: tr("Три языка"),
      text: tr("Ваши товары видят на узбекском, русском и английском."),
    },
    {
      icon: <PhoneCall className="h-6 w-6" />,
      title: tr("Заказы подтверждает менеджер"),
      text: tr(
        "Покупатель оставляет имя и телефон, менеджер Nuqta звонит, подтверждает заказ и договаривается о доставке.",
      ),
    },
  ];
  return (
    <section
      id="benefits"
      className="relative isolate scroll-mt-24 overflow-hidden rounded-[2rem] bg-navy px-5 py-12 text-navy-foreground sm:px-12 sm:py-16"
    >
      <div aria-hidden className="absolute inset-0 -z-10 bg-stars opacity-40" />
      <div
        aria-hidden
        className="absolute -right-32 top-1/3 -z-10 h-96 w-96 rounded-full bg-accent/20 blur-3xl motion-safe:animate-nuqta-glow"
      />
      <Reveal className="mb-10 max-w-2xl space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-accent">
          {tr("Что вы получаете")}
        </p>
        <h2 className="text-3xl font-extrabold sm:text-4xl">
          {tr("Магазин, который продаёт вещи образами")}
        </h2>
      </Reveal>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card, i) => (
          <Reveal key={card.title} delay={i * 90}>
            <div className="group h-full rounded-2xl border border-white/10 bg-white/5 p-6 backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-accent/60 hover:bg-white/10">
              <span className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-accent text-accent-foreground transition group-hover:rotate-6 group-hover:scale-110">
                {card.icon}
              </span>
              <h3 className="mb-2 text-lg font-bold">{card.title}</h3>
              <p className="text-sm opacity-80">{card.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps: [string, string][] = [
    [
      tr("Откройте магазин"),
      tr("Войдите через Google и впишите название магазина и контакты. Кабинет продавца откроется сразу."),
    ],
    [
      tr("Добавьте товары"),
      tr("Фото, цены, размеры и остатки в кабинете, списком из таблицы или через Telegram-бот."),
    ],
    [
      tr("Nuqta публикует магазин"),
      tr("Мы проверяем магазин и открываем его покупателям. До этого его видите только вы."),
    ],
    [
      tr("Ваши вещи продаются"),
      tr("Покупатели находят их в каталоге и в образах, а менеджер подтверждает каждый заказ."),
    ],
  ];
  return (
    <section id="how" className="scroll-mt-24">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <Reveal className="space-y-3">
            <p className="text-sm font-bold uppercase tracking-widest text-primary">
              {tr("Как это работает")}
            </p>
            <h2 className="text-3xl font-extrabold sm:text-4xl">
              {tr("Четыре шага до первых продаж")}
            </h2>
          </Reveal>
          <ol className="relative space-y-5 before:absolute before:bottom-4 before:left-5 before:top-4 before:w-px before:bg-border">
            {steps.map(([head, text], i) => (
              <Reveal as="li" key={head} delay={i * 120} className="relative flex gap-4">
                <span className="relative z-10 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent font-extrabold text-accent-foreground shadow-md">
                  {i + 1}
                </span>
                <div className="pt-1">
                  <p className="font-bold">{head}</p>
                  <p className="text-sm text-muted-foreground">{text}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
        <Reveal delay={150} className="min-w-0">
          <ChatDemo />
        </Reveal>
      </div>
    </section>
  );
}

function Categories() {
  const categories = useStore((s) => s.categories);
  const roots = categories
    .filter((c) => !c.parentId && c.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);
  if (!roots.length) return null;
  return (
    <section className="space-y-6">
      <Reveal className="max-w-2xl space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">
          {tr("Кому подходит")}
        </p>
        <h2 className="text-3xl font-extrabold sm:text-4xl">{tr("Разделы, где ждут ваши товары")}</h2>
        <p className="text-muted-foreground">
          {tr("Вот какие разделы уже есть в магазине.")}
        </p>
      </Reveal>
      <div className="flex flex-wrap gap-3">
        {roots.map((c, i) => (
          <Reveal key={c.id} delay={i * 60}>
            <Link
              to="/category/$slug"
              params={{ slug: c.slug }}
              className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2.5 font-semibold transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md"
            >
              <CategoryIcon name={c.icon} className="h-5 w-5 text-primary" />
              {c.name}
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Questions() {
  const items: [string, string][] = [
    [
      tr("Сколько стоит открыть магазин?"),
      trf("Открыть магазин бесплатно. С продаж берётся комиссия {percent}%, а первые {shops} магазинов работают {months} месяца без комиссии.", { percent: T.commissionPercent, shops: T.freeShops, months: T.freeMonths }),
    ],
    [
      tr("Когда покупатели увидят мой магазин?"),
      tr("Когда Nuqta проверит и опубликует его. Пока магазин не опубликован, вы спокойно добавляете товары, а покупатели его не видят."),
    ],
    [
      tr("Нужен ли свой сайт?"),
      tr("Нет. Достаточно аккаунта Google, фотографий товара и Instagram или Telegram магазина."),
    ],
    [
      tr("Какие фото нужны?"),
      tr("Несколько фото товара одним альбомом. Вещь без фона для конструктора бот вырежет сам."),
    ],
    [
      tr("Как платят покупатели?"),
      tr("При получении. Онлайн-оплаты на сайте нет, менеджер подтверждает заказ звонком."),
    ],
  ];
  return (
    <section className="space-y-6">
      <Reveal className="max-w-2xl space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">
          {tr("Вопросы")}
        </p>
        <h2 className="text-3xl font-extrabold sm:text-4xl">{tr("Частые вопросы продавцов")}</h2>
      </Reveal>
      <div className="grid gap-3 lg:grid-cols-2">
        {items.map(([q, a], i) => (
          <Reveal key={q} delay={i * 80}>
            <details className="group h-full rounded-2xl border bg-card p-5 transition open:border-primary/40 open:shadow-md">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
                {q}
                <ChevronDown className="h-5 w-5 shrink-0 text-primary transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{a}</p>
            </details>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Apply({ phone }: { phone?: string }) {
  const links = [
    { href: TELEGRAM_CHANNEL_URL, label: tr("Telegram-канал"), handle: "@Nuqta_market", Icon: Send },
    { href: TELEGRAM_BOT_URL, label: tr("Telegram-бот"), handle: TELEGRAM_BOT_HANDLE, Icon: MessageCircle },
    { href: INSTAGRAM_URL, label: "Instagram", handle: INSTAGRAM_HANDLE, Icon: InstagramIcon },
  ];
  return (
    <Reveal
      as="section"
      className="relative isolate scroll-mt-24 overflow-hidden rounded-[2rem] bg-navy px-6 py-12 text-center text-navy-foreground sm:py-16"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-stars opacity-60 motion-safe:animate-nuqta-drift"
      />
      <div
        aria-hidden
        className="absolute left-1/2 top-1/2 -z-10 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/25 blur-3xl motion-safe:animate-nuqta-glow"
      />
      <span className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-accent text-accent-foreground shadow-lg motion-safe:animate-nuqta-float">
        <ClipboardCheck className="h-8 w-8" />
      </span>
      <h2 className="mx-auto max-w-2xl text-3xl font-extrabold sm:text-4xl">
        {tr("Остались вопросы?")}
      </h2>
      <p className="mx-auto mt-3 max-w-xl opacity-85">
        {tr("Позвоните или напишите нам: поможем открыть магазин и добавить первые товары.")}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        {phone && (
          <a
            href={telHref(phone)}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-lg font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent/90"
          >
            <Phone className="h-5 w-5" />
            {phone}
          </a>
        )}
      </div>
      <ul className="mx-auto mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
        {links.map(({ href, label, handle, Icon }) => (
          <li key={href}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-sm transition hover:-translate-y-0.5 hover:border-accent/60 hover:bg-white/10"
            >
              <Icon className="h-4 w-4 text-accent" />
              <span className="opacity-80">{label}:</span>
              <span className="font-semibold">{handle}</span>
            </a>
          </li>
        ))}
      </ul>
      <Link
        to="/about"
        className="mt-8 inline-flex items-center gap-2 text-sm font-semibold opacity-80 transition hover:opacity-100"
      >
        {tr("Подробнее о Nuqta")} <ArrowRight className="h-4 w-4" />
      </Link>
    </Reveal>
  );
}

function Terms() {
  const cards: { icon: React.ElementType; label: string; title: string; text: string; accent?: boolean }[] = [
    {
      icon: Megaphone,
      label: trf("Первым {n} магазинам", { n: T.freeShops }),
      title: trf("{n} месяца без комиссии", { n: T.freeMonths }),
      text: trf("Взамен вы рассказываете о Nuqta у себя: {stories} сторис и {posts} пост в месяц и ссылка на Nuqta в шапке профиля.", { stories: T.storiesPerMonth, posts: T.postsPerMonth }),
      accent: true,
    },
    {
      icon: Percent,
      label: trf("После {n} месяцев", { n: T.freeMonths }),
      title: trf("{n}% с продажи", { n: T.commissionPercent }),
      text: tr("Комиссия берётся с каждой проданной вещи. Открыть магазин бесплатно."),
    },
    {
      icon: Truck,
      label: trf("{price} за заказ", { price: sum(T.delivery) }),
      title: tr("Доставку платит покупатель"),
      text: trf("Одна доставка на весь заказ, сколько бы магазинов в нём ни было. От {free} доставка для покупателя бесплатная, её оплачивает Nuqta.", { free: sum(T.freeDeliveryFrom) }),
    },
  ];
  return (
    <section id="terms" className="scroll-mt-24 space-y-6">
      <Reveal className="max-w-2xl space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">{tr("Условия")}</p>
        <h2 className="text-3xl font-extrabold sm:text-4xl">{tr("Сколько это стоит")}</h2>
      </Reveal>
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map(({ icon: Icon, label, title, text, accent }, i) => (
          <Reveal key={title} delay={i * 90}>
            <div className={`h-full space-y-3 rounded-2xl border bg-card p-5 ${accent ? "border-accent bg-accent/10" : ""}`}>
              <span className="grid h-10 w-10 place-items-center rounded-full bg-navy text-navy-foreground">
                <Icon className="h-5 w-5" />
              </span>
              <p className="text-xs font-bold uppercase tracking-widest text-primary">{label}</p>
              <h3 className="text-xl font-extrabold">{title}</h3>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </Reveal>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">
        {trf("Заказ вы привозите в точку сборки Nuqta за {hours} часа. Возвраты: если вещь не подошла, обратную доставку платит покупатель. Если вещь с браком, платит магазин.", { hours: T.dropOffHours })}
      </p>
    </section>
  );
}

/** Opening a shop: sign in, a short form, and the cabinet opens. Old links to #apply land here too. */
function Open() {
  return (
    <section className="relative scroll-mt-24">
      <span id="open" className="absolute -top-24" aria-hidden />
      <span id="apply" className="absolute -top-24" aria-hidden />
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_1.15fr]">
        <Reveal className="space-y-4">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">{tr("Без заявки и ожидания")}</p>
          <h2 className="text-3xl font-extrabold sm:text-4xl">{tr("Откройте магазин прямо сейчас")}</h2>
          <p className="text-muted-foreground">
            {tr("Магазин и кабинет продавца открываются сразу. Заполняйте профиль, добавляйте товары, фото, размеры и остатки. Покупатели увидят магазин, когда Nuqta его проверит и опубликует.")}
          </p>
          <ul className="space-y-2 text-sm">
            {[
              tr("Кабинет: товары, склад, заказы, отчёт и скидки"),
              tr("Своя страница магазина с логотипом и описанием"),
              tr("Заказы приходят в вашу группу в Telegram"),
            ].map((x) => (
              <li key={x} className="flex items-start gap-2">
                <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {x}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={120}>
          <OpenShop />
        </Reveal>
      </div>
    </section>
  );
}
