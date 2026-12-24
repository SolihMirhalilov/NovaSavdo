import type React from "react";
import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowRight,
  Camera,
  Heart,
  Languages,
  LayoutDashboard,
  Percent,
  Phone,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  UserCheck,
  WandSparkles,
} from "lucide-react";
import { fetchOutfitMaxDiscount } from "@/lib/db";
import { meta } from "@/lib/meta";
import { useStore } from "@/lib/store";
import { tr, trf } from "@/lib/tr";

export const Route = createFileRoute("/_shop/about")({
  head: () => meta(tr("О Nuqta"), tr("Для кого Nuqta, что он умеет и как работает для покупателей и продавцов.")),
  component: About,
});

function About() {
  const phone = useStore((s) => s.settings.phone);
  const [max, setMax] = useState(0);
  useEffect(() => {
    let cancelled = false;
    fetchOutfitMaxDiscount().then((n) => { if (!cancelled) setMax(n); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const features: { icon: React.ReactNode; title: string; text: string }[] = [
    { icon: <WandSparkles className="h-5 w-5" />, title: tr("Конструктор «Образ»"), text: tr("Выберите куртку, брюки, обувь, верх и аксессуары и сразу увидите, как они выглядят вместе. Весь образ добавляется в корзину одной кнопкой.") },
    { icon: <Sparkles className="h-5 w-5" />, title: tr("Готовые луки"), text: tr("Выберите, для кого лук, сезон, повод и бюджет, и сайт сам соберёт варианты из товаров магазина. Любую вещь в нём можно заменить.") },
    { icon: <Percent className="h-5 w-5" />, title: tr("Скидка за образ"), text: max > 0 ? trf("Соберите образ с курткой или пальто, и скидка посчитается сама, до {n}%.", { n: max }) : tr("Соберите образ с курткой или пальто, и скидка посчитается сама.") },
    { icon: <UserCheck className="h-5 w-5" />, title: tr("Заказ без регистрации"), text: tr("Нужны только имя и телефон. Онлайн-оплата не нужна: оплата при получении.") },
    { icon: <Truck className="h-5 w-5" />, title: tr("Звонок и доставка"), text: tr("После заказа менеджер позвонит, подтвердит заказ и договорится о доставке.") },
    { icon: <Heart className="h-5 w-5" />, title: tr("Избранное и мои заказы"), text: tr("Сохраняйте понравившиеся вещи и смотрите свои заказы в кабинете.") },
    { icon: <Languages className="h-5 w-5" />, title: tr("Три языка и тёмная тема"), text: tr("Сайт работает на узбекском, русском и английском, есть светлая и тёмная тема.") },
  ];

  const buyerSteps: [string, string][] = [
    [tr("Выберите товары"), tr("В каталоге, через поиск или в конструкторе образа.")],
    [tr("Положите в корзину"), tr("Выберите размер и цвет. Скидка за образ видна сразу.")],
    [tr("Оформите заказ"), tr("Имя, телефон и, если нужно, адрес доставки.")],
    [tr("Дождитесь звонка"), tr("Менеджер подтвердит заказ и доставку. Оплата при получении.")],
  ];

  const sellerSteps: [string, string][] = [
    [tr("Отправьте фото в Telegram-бот"), tr("Пришлите фото товара одним альбомом и напишите цену.")],
    [tr("Бот заполнит карточку"), tr("Название, категорию и цвета он берёт из фото, а для конструктора вырезает вещь без фона.")],
    [tr("Проверьте и поправьте"), tr("Кнопками можно поменять цену, цвета, категорию, фото по цветам, стиль и для кого вещь.")],
    [tr("Нажмите «✅ На сайт»"), tr("Товар появится в каталоге и в конструкторе образа со всеми цветами.")],
  ];

  return (
    <div className="space-y-12 pb-4">
      <section className="relative overflow-hidden rounded-3xl bg-navy text-navy-foreground">
        <div aria-hidden className="absolute inset-0 bg-stars" />
        <div className="relative space-y-5 p-6 sm:p-12">
          <span className="inline-block rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">{tr("О Nuqta")}</span>
          <h1 className="max-w-3xl font-script text-5xl font-bold leading-none sm:text-7xl">{tr("Магазин, где собирают образ целиком")}</h1>
          <p className="max-w-2xl text-base opacity-90 sm:text-lg">{tr("Nuqta — интернет-магазин одежды, аксессуаров и товаров для дома в Узбекистане. Здесь можно не только купить вещь, но и собрать из товаров магазина целый образ и получить на него скидку.")}</p>
          <ShopButtons />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold">{tr("Для кого Nuqta")}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Audience icon={<ShoppingBag className="h-6 w-6" />} title={tr("Покупателям")} text={tr("Тем, кто хочет быстро купить одежду и сразу подобрать к ней остальное: верх, низ, обувь и аксессуары.")} />
          <Audience icon={<Store className="h-6 w-6" />} title={tr("Продавцам")} text={tr("Тем, кто продаёт через Nuqta: товар из Telegram попадает на сайт в несколько нажатий, без ручного заполнения карточек.")} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-extrabold">{tr("Что умеет Nuqta")}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="space-y-2 rounded-2xl border bg-card p-5">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-accent/20 text-primary">{f.icon}</span>
              <h3 className="font-bold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Steps icon={<ShoppingBag className="h-5 w-5" />} title={tr("Как это работает для покупателей")} steps={buyerSteps} />
        <Steps icon={<Camera className="h-5 w-5" />} title={tr("Как это работает для продавцов")} steps={sellerSteps} note={<><LayoutDashboard className="mt-0.5 h-4 w-4 shrink-0" />{tr("Заказы, остатки, скидки за образ и статистика собраны в панели управления магазина.")}</>} />
      </div>

      <section className="relative overflow-hidden rounded-3xl bg-navy text-navy-foreground">
        <div aria-hidden className="absolute inset-0 bg-stars" />
        <div className="relative flex flex-col gap-5 p-6 sm:p-10 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <h2 className="text-2xl font-extrabold">{tr("Посмотрите, что уже есть в Nuqta")}</h2>
            {phone && <p className="flex items-center gap-1.5 text-sm opacity-85"><Phone className="h-4 w-4" />{tr("Если есть вопросы — звоните:")} <a href={`tel:${phone.replace(/\s/g, "")}`} className="font-semibold underline-offset-2 hover:underline">{phone}</a></p>}
          </div>
          <ShopButtons />
        </div>
      </section>
    </div>
  );
}

function ShopButtons() {
  return (
    <div className="flex flex-wrap gap-3">
      <Link to="/" className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-accent-foreground hover:bg-accent/90">{tr("Перейти в магазин")} <ArrowRight className="h-4 w-4" /></Link>
      <Link to="/create-your-look" className="inline-flex items-center gap-2 rounded-xl border border-navy-foreground/40 px-5 py-3 font-bold hover:bg-white/10"><WandSparkles className="h-4 w-4" />{tr("Собрать образ")}</Link>
    </div>
  );
}

function Audience({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-4 rounded-2xl border bg-card p-5">
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">{icon}</span>
      <div className="space-y-1"><h3 className="text-lg font-bold">{title}</h3><p className="text-sm text-muted-foreground">{text}</p></div>
    </div>
  );
}

function Steps({ icon, title, steps, note }: { icon: React.ReactNode; title: string; steps: [string, string][]; note?: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-3xl bg-muted p-5 sm:p-7">
      <h2 className="flex items-center gap-2 text-xl font-extrabold"><span className="text-primary">{icon}</span>{title}</h2>
      <ol className="space-y-4">
        {steps.map(([head, text], i) => (
          <li key={head} className="flex gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span>
            <div><p className="font-bold">{head}</p><p className="text-sm text-muted-foreground">{text}</p></div>
          </li>
        ))}
      </ol>
      {note && <p className="flex gap-2 border-t pt-4 text-sm text-muted-foreground">{note}</p>}
    </section>
  );
}
