import { Link } from "@tanstack/react-router";
import { ArrowRight, WandSparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { formatUZS } from "@/lib/format";
import { useStore } from "@/lib/store";
import { itemsWord, tr, trf } from "@/lib/tr";
import {
  fetchWeeklyLooks,
  lookItemsParam,
  lookTitle,
  shownWeeklyLooks,
  type WeeklyLook,
} from "@/lib/weeklyLooks";
import { OutfitCanvas } from "./OutfitCanvas";

/**
 * «Образы недели» on the home page: ready looks the admin picked, each as one flat-lay with its
 * price and a button that opens the builder with these pieces. Hidden while there are none.
 */
export function WeeklyLooks() {
  const products = useStore((s) => s.products);
  const locale = useStore((s) => s.locale);
  const [looks, setLooks] = useState<WeeklyLook[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetchWeeklyLooks()
      .then((l) => {
        if (!cancelled) setLooks(l);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const shown = shownWeeklyLooks(looks, products);
  if (!shown.length) return null;

  return (
    <section className="space-y-3" data-testid="weekly-looks">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold sm:text-2xl">{tr("Образы недели")}</h2>
          <p className="text-sm text-muted-foreground">
            {tr(
              "Готовые луки из вещей разных магазинов. Поменяйте любую вещь и купите весь образ одним заказом.",
            )}
          </p>
        </div>
        <Link
          to="/create-your-look"
          className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-primary sm:inline-flex"
        >
          {tr("Собрать свой")} <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {shown.map(({ look, items }) => {
          const total = items.reduce((s, i) => s + i.product.price, 0);
          return (
            <article
              key={look.id}
              className="w-[78%] shrink-0 snap-start overflow-hidden rounded-3xl border bg-card sm:w-auto"
            >
              <Link
                to="/create-your-look"
                search={{ items: lookItemsParam(items) }}
                className="block aspect-[10/11] bg-muted/50 p-3"
              >
                <OutfitCanvas items={items} />
              </Link>
              <div className="space-y-2 p-4">
                <h3 className="line-clamp-1 font-bold">{lookTitle(look, locale)}</h3>
                <p className="text-sm text-muted-foreground">
                  {trf("{n} {items} · {sum}", {
                    n: items.length,
                    items: itemsWord(items.length),
                    sum: formatUZS(total),
                  })}
                </p>
                <Link
                  to="/create-your-look"
                  search={{ items: lookItemsParam(items) }}
                  className="flex items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
                >
                  <WandSparkles className="h-4 w-4" /> {tr("Собрать этот образ")}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
