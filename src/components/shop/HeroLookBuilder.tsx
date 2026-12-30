import { Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, Plus } from "lucide-react";
import { useEffect, useMemo } from "react";
import { trackLookShown } from "@/lib/track";
import {
  currentSeason,
  generateLooks,
  itemPart,
  seasonWantsOuterwear,
  type GeneratedLook,
  type LookPart,
} from "@/lib/lookGenerator";
import type { Category, Product } from "@/lib/types";
import { tr } from "@/lib/tr";
import { OutfitCanvas } from "./OutfitCanvas";

const PART_LABELS: Record<LookPart, string> = {
  outer: "Верхняя одежда",
  set: "Комплект",
  top: "Верх",
  bottom: "Брюки",
  shoes: "Обувь",
  extra: "Аксессуар",
};

/** One everyday look for this season from the catalogue, men's first; null when none fits. */
export function heroLook(products: Product[], categories: Category[], date = new Date()): GeneratedLook | null {
  const season = currentSeason(date);
  for (const gender of ["men", "women"] as const) {
    const { looks } = generateLooks({
      products,
      categories,
      gender,
      occasion: "everyday",
      budget: null,
      withOuterwear: seasonWantsOuterwear(season),
      season,
      limit: 1,
      coverAll: false,
    });
    if (looks[0]?.items.length) return looks[0];
  }
  return null;
}

/**
 * The hero's right side: a small picture of the look builder, so a shopper sees at once that the
 * site puts a look together from pieces they pick. The whole card leads to the Obraz page.
 */
export function HeroLookBuilder({ look }: { look: GeneratedLook }) {
  const items = look.items.slice(0, 4);
  const ids = items.map((item) => item.product.id).join(",");
  useEffect(() => {
    if (ids) trackLookShown(ids.split(","));
  }, [ids]);
  return (
    <Link
      to="/create-your-look"
      className="group block rounded-3xl bg-card p-4 text-card-foreground shadow-2xl transition hover:-translate-y-0.5 lg:p-5"
    >
      <p className="text-lg font-extrabold leading-tight lg:text-xl">{tr("Собрать свой образ")}</p>
      <p className="mt-0.5 text-xs text-muted-foreground lg:text-sm">{tr("Выберите вещи, сайт соберёт их в один образ")}</p>
      <div className="mt-3 grid grid-cols-[1fr_minmax(0,9.5rem)] gap-3">
        <div className="relative min-h-0 overflow-hidden rounded-2xl bg-muted p-2">
          <div className="relative h-full min-h-[15rem]">
            <OutfitCanvas key={look.key} animateIn items={items.map((i) => ({ product: i.product, color: i.color }))} />
          </div>
        </div>
        <div className="flex flex-col gap-2">
          {items.map((item) => (
            <div key={item.product.id + (item.color ?? "")} className="flex items-center gap-2 rounded-xl border bg-background p-1.5">
              <img src={item.product.images[0]} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0">
                <p className="truncate text-[11px] text-muted-foreground">{tr(PART_LABELS[itemPart(item)])}</p>
                <p className="flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {tr("Выбрано")}
                </p>
              </div>
            </div>
          ))}
          <div className="flex flex-1 items-center justify-center gap-1 rounded-xl border-2 border-dashed px-2 py-2 text-xs font-semibold text-muted-foreground">
            <Plus className="h-3.5 w-3.5" /> {tr("Добавить ещё")}
          </div>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground">
        <div className="min-w-0">
          <p className="text-sm font-extrabold lg:text-base">{tr("Скидка за образ")}</p>
          <p className="truncate text-xs opacity-80">{tr("Скидка для образов с курткой или пальто")}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-accent-foreground">
          {tr("Начать")} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}
