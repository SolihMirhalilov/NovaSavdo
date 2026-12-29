import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Bot,
  Check,
  ChevronDown,
  ClipboardCheck,
  Heart,
  Languages,
  LayoutDashboard,
  Percent,
  Phone,
  PhoneCall,
  Search,
  ShoppingBag,
  Store,
  WandSparkles,
} from "lucide-react";
import { OutfitCanvas } from "@/components/shop/OutfitCanvas";
import { fetchOutfitMaxDiscount } from "@/lib/db";
import { formatUZS } from "@/lib/format";
import {
  currentSeason,
  generateLooks,
  itemPart,
  type GeneratedLook,
  type LookPart,
} from "@/lib/lookGenerator";
import { meta } from "@/lib/meta";
import { hasOutfitPng } from "@/lib/outfit";
import { useStore } from "@/lib/store";
import { tr, trf } from "@/lib/tr";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_shop/about")({
  head: () =>
    meta(
      tr("О Nuqta"),
      tr("Для кого Nuqta, что он умеет и как работает для покупателей и продавцов."),
    ),
  component: About,
});

const MARK = "/brand/nuqta-mark.png";

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

/**
 * True once the element has scrolled into view (and stays true). Starts true, so the server
 * render and anything already on screen are never hidden.
 */
function useInView<T extends Element>(margin = "0px 0px -12% 0px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;
    setInView(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}

/** Fades and slides its children in when they scroll into view. */
function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li";
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <Tag
      ref={ref as React.Ref<never>}
      style={{ transitionDelay: inView ? `${delay}ms` : "0ms" }}
      className={cn(
        "transition-all duration-700 ease-out motion-reduce:transition-none",
        inView
          ? "translate-y-0 opacity-100"
          : "translate-y-8 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Counts up to `value` once it is in view. */
function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const started = useRef(false);
  useEffect(() => {
    if (!inView || reduced || started.current || value <= 0) {
      if (reduced || started.current) setShown(value);
      return;
    }
    started.current = true;
    const start = performance.now();
    const duration = 1400;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setShown(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, value]);
  return (
    <span ref={ref} className="tabular-nums">
      {shown}
      {suffix}
    </span>
  );
}

function About() {
  const phone = useStore((s) => s.settings.phone);
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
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

  const topCategories = categories.filter((c) => !c.parentId && c.isActive).length;
  const lookReady = products.filter((p) => p.outfit?.enabled && hasOutfitPng(p)).length;

  return (
    <div className="space-y-16 overflow-x-clip pb-6 sm:space-y-24">
      <Hero />

      {products.length > 0 && (
        <Reveal as="section" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat value={products.length} label={tr("товаров в каталоге")} />
          {topCategories > 0 && <Stat value={topCategories} label={tr("разделов магазина")} />}
          {lookReady > 0 && (
            <Stat value={lookReady} label={tr("вещей готовы для конструктора образа")} />
          )}
          {max > 0 && (
            <Stat value={max} suffix="%" label={tr("максимальная скидка за образ")} gold />
          )}
        </Reveal>
      )}

      <LookDemo max={max} />
      <WhyNuqta max={max} />
      <Sellers />
      <Buyers />
      <Contact phone={phone} />
    </div>
  );
}

function Hero() {
  const words = [tr("готовый образ"), tr("ваш стиль"), tr("целый комплект")];
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % words.length), 2400);
    return () => clearInterval(id);
  }, [reduced, words.length]);

  return (
    <section className="relative isolate flex min-h-[86svh] items-center overflow-hidden rounded-[2rem] bg-navy text-navy-foreground sm:min-h-[620px]">
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-stars opacity-70 motion-safe:animate-nuqta-drift"
      />
      <div
        aria-hidden
        className="absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-accent/40 blur-3xl motion-safe:animate-nuqta-glow"
      />
      <div
        aria-hidden
        className="absolute -bottom-32 -left-20 -z-10 h-96 w-96 rounded-full bg-[#2340A8]/50 blur-3xl [animation-delay:-3s] motion-safe:animate-nuqta-glow"
      />

      <div className="grid w-full items-center gap-8 p-6 sm:p-12 lg:grid-cols-[1.25fr_1fr]">
        <div className="order-2 space-y-6 lg:order-1">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent/10 px-3 py-1 text-xs font-bold uppercase tracking-widest text-accent motion-safe:animate-nuqta-pop">
            {tr("О Nuqta")}
          </span>
          <h1 className="font-script text-5xl font-bold leading-[0.95] motion-safe:animate-nuqta-pop sm:text-7xl">
            {tr("Магазин, где собирают образ целиком")}
          </h1>
          <p className="text-xl font-semibold sm:text-2xl">
            {tr("Не каталог вещей, а")}{" "}
            <span key={index} className="inline-block motion-safe:animate-nuqta-pop">
              <span className="bg-linear-to-r from-accent via-[#fff1c9] to-accent bg-[length:200%_100%] bg-clip-text text-transparent motion-safe:animate-nuqta-shine">
                {words[index]}
              </span>
            </span>
          </p>
          <p className="max-w-xl text-base opacity-85 sm:text-lg">
            {tr(
              "Nuqta — интернет-магазин одежды, аксессуаров и товаров для дома в Узбекистане. Здесь можно не только купить вещь, но и собрать из товаров магазина целый образ и получить на него скидку.",
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/"
              className="group inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent/90"
            >
              {tr("Перейти в магазин")}{" "}
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </Link>
            <a
              href="#sellers"
              className="inline-flex items-center gap-2 rounded-xl border border-navy-foreground/40 px-5 py-3 font-bold transition hover:-translate-y-0.5 hover:bg-white/10"
            >
              <Store className="h-4 w-4" />
              {tr("Продавцам и партнёрам")}
            </a>
          </div>
        </div>

        <div className="relative order-1 mx-auto grid h-40 w-40 place-items-center sm:h-80 sm:w-80 lg:order-2">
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
          <svg
            aria-hidden
            viewBox="0 0 200 200"
            className="absolute inset-4 h-[calc(100%-2rem)] w-[calc(100%-2rem)] sm:inset-6 sm:h-[calc(100%-3rem)] sm:w-[calc(100%-3rem)] text-navy-foreground motion-safe:animate-nuqta-spin-reverse"
          >
            <circle
              cx="100"
              cy="100"
              r="96"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeDasharray="30 12"
              opacity="0.35"
            />
          </svg>
          <div
            aria-hidden
            className="absolute inset-8 rounded-full bg-accent/25 sm:inset-12 blur-2xl motion-safe:animate-nuqta-glow"
          />
          <img
            src={MARK}
            alt="Nuqta"
            width={256}
            height={256}
            className="relative h-20 w-20 drop-shadow-[0_10px_30px_rgba(227,176,75,0.45)] motion-safe:animate-nuqta-float sm:h-40 sm:w-40"
          />
        </div>
      </div>

      <a
        href="#look-demo"
        aria-label={tr("Листайте вниз")}
        className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 opacity-70 transition hover:opacity-100 sm:block"
      >
        <ChevronDown className="h-7 w-7 motion-safe:animate-bounce" />
      </a>
    </section>
  );
}

function Stat({
  value,
  label,
  suffix,
  gold = false,
}: {
  value: number;
  label: string;
  suffix?: string;
  gold?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-5 transition hover:-translate-y-1 hover:shadow-lg",
        gold ? "border-accent/60 bg-accent/10" : "bg-card",
      )}
    >
      <p
        className={cn(
          "text-4xl font-extrabold sm:text-5xl",
          gold ? "text-accent-foreground dark:text-accent" : "text-primary",
        )}
      >
        <CountUp value={value} suffix={suffix} />
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

const PART_ORDER: LookPart[] = ["set", "bottom", "top", "shoes", "outer", "extra"];
const PART_LABEL: Record<LookPart, string> = {
  set: "Комплект",
  top: "Верх",
  outer: "Верхняя одежда",
  bottom: "Брюки",
  shoes: "Обувь",
  extra: "Аксессуар",
};

/** A real look from the catalogue, put together piece by piece on a loop. */
function LookDemo({ max }: { max: number }) {
  const products = useStore((s) => s.products);
  const categories = useStore((s) => s.categories);
  const reduced = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>("0px");

  const looks = useMemo(() => {
    if (!products.length) return [] as GeneratedLook[];
    const season = currentSeason();
    const pick = (gender: "men" | "women") =>
      generateLooks({
        products,
        categories,
        gender,
        occasion: "everyday",
        budget: null,
        withOuterwear: true,
        season,
        limit: 3,
      }).looks[0];
    return [pick("men"), pick("women")].filter((l): l is GeneratedLook => Boolean(l));
  }, [products, categories]);

  const [lookIndex, setLookIndex] = useState(0);
  const [count, setCount] = useState(0);
  const look = looks.length ? looks[lookIndex % looks.length]! : null;
  const items = useMemo(
    () =>
      look
        ? [...look.items].sort(
            (a, b) => PART_ORDER.indexOf(itemPart(a)) - PART_ORDER.indexOf(itemPart(b)),
          )
        : [],
    [look],
  );

  useEffect(() => {
    if (!items.length) return;
    if (reduced) {
      setCount(items.length);
      return;
    }
    if (!inView) return;
    const done = count >= items.length;
    const id = setTimeout(
      () => {
        if (done) {
          setCount(0);
          setLookIndex((i) => i + 1);
        } else setCount((c) => c + 1);
      },
      count === 0 ? 500 : done ? 3600 : 1100,
    );
    return () => clearTimeout(id);
  }, [count, items.length, reduced, inView]);

  if (!look) return null;
  const shown = items.slice(0, count);
  const total = shown.reduce((sum, item) => sum + item.product.price, 0);
  const hasOuter = shown.some((item) => itemPart(item) === "outer");

  return (
    <section id="look-demo" className="scroll-mt-24">
      <div ref={ref} className="grid items-center gap-8 lg:grid-cols-2">
        <Reveal className="min-w-0 space-y-5">
          <p className="text-sm font-bold uppercase tracking-widest text-primary">
            {tr("Главная фишка")}
          </p>
          <h2 className="text-3xl font-extrabold sm:text-4xl">
            {tr("Образ собирается за секунды")}
          </h2>
          <p className="text-muted-foreground">
            {tr(
              "Так работает конструктор «Образ»: покупатель выбирает вещи, сайт сам раскладывает их в один образ и считает скидку. Ниже настоящий образ из товаров магазина.",
            )}
          </p>
          <ul className="space-y-2">
            {items.map((item, i) => {
              const on = i < count;
              return (
                <li
                  key={`${look.key}-${item.product.id}`}
                  className={cn(
                    "flex items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-all duration-500",
                    on ? "border-primary/40 bg-card shadow-sm" : "opacity-40",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-6 w-6 shrink-0 place-items-center rounded-full transition-colors",
                      on ? "bg-primary text-primary-foreground" : "bg-muted",
                    )}
                  >
                    {on && <Check className="h-3.5 w-3.5" />}
                  </span>
                  <span className="w-28 shrink-0 font-semibold">
                    {tr(PART_LABEL[itemPart(item)])}
                  </span>
                  <span className="truncate text-muted-foreground">{item.product.name}</span>
                </li>
              );
            })}
          </ul>
          <div className="flex min-h-9 flex-wrap items-center gap-3">
            <span className="text-2xl font-extrabold tabular-nums">{formatUZS(total)}</span>
            {hasOuter && max > 0 && (
              <span
                key={`${look.key}-badge`}
                className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-sm font-bold text-accent-foreground motion-safe:animate-nuqta-pop"
              >
                <Percent className="h-3.5 w-3.5" />
                {trf("скидка за образ с курткой до {n}%", { n: max })}
              </span>
            )}
          </div>
          <Link
            to="/create-your-look"
            className="inline-flex items-center gap-2 font-bold text-primary hover:underline"
          >
            <WandSparkles className="h-4 w-4" />
            {tr("Собрать свой образ")} <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>

        <Reveal delay={150} className="min-w-0">
          <div className="relative overflow-hidden rounded-[2rem] border bg-card p-4 shadow-xl">
            <div aria-hidden className="absolute inset-0 bg-stars opacity-[0.07] dark:opacity-20" />
            <div className="relative h-[360px] sm:h-[440px]">
              <OutfitCanvas
                key={look.key}
                animateIn
                items={shown.map((item) => ({ product: item.product, color: item.color }))}
              />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function WhyNuqta({ max }: { max: number }) {
  const cards: { icon: React.ReactNode; title: string; text: string }[] = [
    {
      icon: <WandSparkles className="h-6 w-6" />,
      title: tr("Образ вместо отдельных вещей"),
      text: tr(
        "Покупатель собирает комплект в конструкторе или берёт готовый лук и добавляет всё в корзину одной кнопкой.",
      ),
    },
    {
      icon: <Percent className="h-6 w-6" />,
      title: tr("Скидка за комплект"),
      text:
        max > 0
          ? trf(
              "Когда в образе есть куртка или пальто, скидка считается сама, до {n}%. Это повод взять весь образ, а не одну вещь.",
              { n: max },
            )
          : tr(
              "Когда в образе есть куртка или пальто, скидка считается сама. Это повод взять весь образ, а не одну вещь.",
            ),
    },
    {
      icon: <Bot className="h-6 w-6" />,
      title: tr("Каталог пополняется из Telegram"),
      text: tr(
        "Продавец отправляет фото и цену в бот, а ИИ сам заполняет карточку и вырезает вещь без фона для конструктора.",
      ),
    },
    {
      icon: <LayoutDashboard className="h-6 w-6" />,
      title: tr("Всё в одной панели"),
      text: tr(
        "Заказы, остатки, скидки за образ и статистика собраны в панели управления магазина.",
      ),
    },
    {
      icon: <Languages className="h-6 w-6" />,
      title: tr("Три языка"),
      text: tr("Сайт работает на узбекском, русском и английском, есть светлая и тёмная тема."),
    },
    {
      icon: <Heart className="h-6 w-6" />,
      title: tr("Просто для покупателя"),
      text: tr(
        "Заказ без регистрации и без онлайн-оплаты: менеджер звонит, подтверждает заказ и договаривается о доставке.",
      ),
    },
  ];
  return (
    <section className="relative isolate overflow-hidden rounded-[2rem] bg-navy px-5 py-12 text-navy-foreground sm:px-12 sm:py-16">
      <div aria-hidden className="absolute inset-0 -z-10 bg-stars opacity-40" />
      <div
        aria-hidden
        className="absolute -right-32 top-1/3 -z-10 h-96 w-96 rounded-full bg-accent/20 blur-3xl motion-safe:animate-nuqta-glow"
      />
      <Reveal className="mb-10 max-w-2xl space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-accent">
          {tr("Для партнёров и инвесторов")}
        </p>
        <h2 className="text-3xl font-extrabold sm:text-4xl">
          {tr("Почему Nuqta — больше, чем магазин")}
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

function Sellers() {
  const steps: [string, string][] = [
    [
      tr("Отправьте фото в Telegram-бот"),
      tr("Пришлите фото товара одним альбомом и напишите цену."),
    ],
    [
      tr("Бот заполнит карточку"),
      tr(
        "Название, категорию и цвета он берёт из фото, а для конструктора вырезает вещь без фона.",
      ),
    ],
    [
      tr("Проверьте и поправьте"),
      tr("Кнопками можно поменять цену, цвета, категорию, фото по цветам, стиль и для кого вещь."),
    ],
    [
      tr("Нажмите «✅ На сайт»"),
      tr("Товар появится в каталоге и в конструкторе образа со всеми цветами."),
    ],
  ];
  return (
    <section id="sellers" className="scroll-mt-24">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <Reveal className="space-y-3">
            <p className="text-sm font-bold uppercase tracking-widest text-primary">
              {tr("Продавцам")}
            </p>
            <h2 className="text-3xl font-extrabold sm:text-4xl">
              {tr("Товар на сайте прямо из Telegram")}
            </h2>
            <p className="text-muted-foreground">
              {tr(
                "Не нужно заполнять карточки вручную: всё делается в чате с ботом за несколько нажатий.",
              )}
            </p>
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

/** A Telegram-style phone showing the seller flow, message by message, with a real product from the catalogue. */
function ChatDemo() {
  const products = useStore((s) => s.products);
  const reduced = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>("0px");
  const product = useMemo(() => {
    const real = (p: (typeof products)[number]) =>
      p.images.length > 0 && p.images[0] !== "/placeholder.svg";
    return (
      products.find(
        (p) => p.outfit?.enabled && hasOutfitPng(p) && real(p) && p.images.length >= 2,
      ) ?? products.find(real)
    );
  }, [products]);
  const STEPS = 5;
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduced) {
      setStep(STEPS);
      return;
    }
    if (!inView) return;
    const id = setTimeout(
      () => setStep((s) => (s >= STEPS ? 0 : s + 1)),
      step >= STEPS ? 3500 : step === 0 ? 600 : 1300,
    );
    return () => clearTimeout(id);
  }, [step, reduced, inView]);

  const photos = product ? product.images.slice(0, 3) : [];
  const colors = product?.variants.colors?.slice(0, 3).join(", ");
  const bubbleMe =
    "ml-auto rounded-2xl rounded-br-sm bg-[#effdde] text-[#13194A] motion-safe:animate-nuqta-pop dark:bg-[#2b5278] dark:text-white";
  const bubbleBot =
    "mr-auto rounded-2xl rounded-bl-sm bg-white text-[#13194A] motion-safe:animate-nuqta-pop dark:bg-[#182533] dark:text-white";

  return (
    <div ref={ref} className="mx-auto w-full max-w-[320px]">
      <div className="rounded-[2.5rem] border-[10px] border-navy bg-navy shadow-2xl">
        <div className="overflow-hidden rounded-[1.8rem] bg-[#dfe7ef] dark:bg-[#0e1621]">
          <div className="flex items-center gap-2 bg-navy px-4 py-3 text-navy-foreground">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-foreground">
              <Bot className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-bold">Nuqta bot</p>
              <p className="text-[11px] opacity-70">{tr("пример")}</p>
            </div>
          </div>
          <div className="flex h-[420px] flex-col justify-end gap-2 p-3 text-[13px]">
            {step >= 1 && photos.length > 0 && (
              <div
                className={cn(
                  bubbleMe,
                  "grid gap-1 p-1",
                  photos.length >= 3
                    ? "w-48 grid-cols-3"
                    : photos.length === 2
                      ? "w-32 grid-cols-2"
                      : "w-20 grid-cols-1",
                )}
              >
                {photos.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt=""
                    className="aspect-square w-full rounded-lg bg-white object-cover"
                  />
                ))}
              </div>
            )}
            {step >= 2 && product && (
              <div className={cn(bubbleMe, "px-3 py-2 font-semibold")}>
                {formatUZS(product.price)}
              </div>
            )}
            {step >= 3 && product && (
              <div className={cn(bubbleBot, "max-w-[85%] space-y-1 px-3 py-2")}>
                <p className="font-bold">✨ {tr("Карточка готова")}</p>
                <p className="line-clamp-2">{product.name}</p>
                {colors && (
                  <p className="text-xs opacity-70">
                    {tr("Цвета")}: {colors}
                  </p>
                )}
              </div>
            )}
            {step >= 3 && (
              <div className="mr-auto grid w-[85%] grid-cols-3 gap-1 motion-safe:animate-nuqta-pop">
                {[tr("Цена"), tr("Цвета"), tr("Категория")].map((b) => (
                  <span
                    key={b}
                    className="rounded-lg bg-white/80 py-1.5 text-center text-xs font-semibold text-[#13194A] dark:bg-[#182533] dark:text-white"
                  >
                    {b}
                  </span>
                ))}
                <span
                  className={cn(
                    "col-span-3 rounded-lg py-1.5 text-center text-xs font-bold transition-colors",
                    step >= 4
                      ? "bg-accent text-accent-foreground"
                      : "bg-white/80 text-[#13194A] dark:bg-[#182533] dark:text-white",
                  )}
                >
                  {/* The bot's own button reads this way in every language. */}✅ На сайт
                </span>
              </div>
            )}
            {step >= 5 && (
              <div className={cn(bubbleBot, "px-3 py-2 font-semibold")}>
                🎉 {tr("Товар на сайте и в конструкторе образа")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Buyers() {
  const steps: { icon: React.ReactNode; head: string; text: string }[] = [
    {
      icon: <Search className="h-5 w-5" />,
      head: tr("Выберите товары"),
      text: tr("В каталоге, через поиск или в конструкторе образа."),
    },
    {
      icon: <ShoppingBag className="h-5 w-5" />,
      head: tr("Положите в корзину"),
      text: tr("Выберите размер и цвет. Скидка за образ видна сразу."),
    },
    {
      icon: <ClipboardCheck className="h-5 w-5" />,
      head: tr("Оформите заказ"),
      text: tr("Имя, телефон и, если нужно, адрес доставки."),
    },
    {
      icon: <PhoneCall className="h-5 w-5" />,
      head: tr("Дождитесь звонка"),
      text: tr("Менеджер подтвердит заказ и доставку. Оплата при получении."),
    },
  ];
  return (
    <section className="space-y-8">
      <Reveal className="max-w-2xl space-y-3">
        <p className="text-sm font-bold uppercase tracking-widest text-primary">
          {tr("Покупателям")}
        </p>
        <h2 className="text-3xl font-extrabold sm:text-4xl">{tr("Заказ в четыре шага")}</h2>
      </Reveal>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((s, i) => (
          <Reveal key={s.head} delay={i * 100}>
            <div className="group relative h-full overflow-hidden rounded-2xl border bg-card p-5 transition hover:-translate-y-1 hover:shadow-lg">
              <span
                aria-hidden
                className="absolute -right-2 -top-4 font-script text-8xl font-bold text-accent/20 transition group-hover:text-accent/40"
              >
                {i + 1}
              </span>
              <span className="relative mb-3 grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground">
                {s.icon}
              </span>
              <p className="relative font-bold">{s.head}</p>
              <p className="relative text-sm text-muted-foreground">{s.text}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

function Contact({ phone }: { phone?: string }) {
  return (
    <Reveal
      as="section"
      className="relative isolate overflow-hidden rounded-[2rem] bg-navy px-6 py-12 text-center text-navy-foreground sm:py-16"
    >
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-stars opacity-60 motion-safe:animate-nuqta-drift"
      />
      <div
        aria-hidden
        className="absolute left-1/2 top-1/2 -z-10 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/25 blur-3xl motion-safe:animate-nuqta-glow"
      />
      <img
        src={MARK}
        alt=""
        width={256}
        height={256}
        className="mx-auto mb-5 h-16 w-16 motion-safe:animate-nuqta-float"
      />
      <h2 className="mx-auto max-w-2xl text-3xl font-extrabold sm:text-4xl">
        {tr("Хотите продавать на Nuqta или стать партнёром?")}
      </h2>
      <p className="mx-auto mt-3 max-w-xl opacity-85">
        {tr("Оставьте заявку или позвоните нам: расскажем, как подключиться, и ответим на вопросы.")}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <a
          href="/sell"
          className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-lg font-bold text-navy shadow-lg transition hover:-translate-y-0.5"
        >
          <Store className="h-5 w-5" />
          {tr("Оставить заявку")}
        </a>
        {phone && (
          <a
            href={`tel:${phone.replace(/\s/g, "")}`}
            className="inline-flex items-center gap-2 rounded-xl bg-accent px-6 py-3 text-lg font-bold text-accent-foreground shadow-lg shadow-accent/20 transition hover:-translate-y-0.5 hover:bg-accent/90"
          >
            <Phone className="h-5 w-5" />
            {phone}
          </a>
        )}
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-navy-foreground/40 px-6 py-3 text-lg font-bold transition hover:-translate-y-0.5 hover:bg-white/10"
        >
          {tr("Перейти в магазин")} <ArrowRight className="h-5 w-5" />
        </Link>
      </div>
    </Reveal>
  );
}
