import { Link } from "@tanstack/react-router";
import { RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatUZS } from "@/lib/format";
import {
  defaultWithOuterwear,
  displayColor,
  generateLooks,
  LOOK_BUDGETS,
  LOOK_OCCASIONS,
  LOOK_STYLES,
  type GeneratedLook,
  type LookOccasion,
  type LookPart,
} from "@/lib/lookGenerator";
import { hasOutfitPng, outfitFlatLayout, outfitImage, type OutfitSelection } from "@/lib/outfit";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";

const PER_PAGE = 3;
const CANVAS_ASPECT = 10 / 11;

const MISSING_WORDS: Record<LookPart, string> = {
  set: "верха с брюками",
  top: "рубашек и свитеров",
  bottom: "брюк",
  shoes: "обуви",
  outer: "верхней одежды",
  extra: "аксессуаров",
};

/**
 * "Готовые луки": the site puts complete looks together by the colour, style and budget rules in
 * lookGenerator, and lists the products each look is made of. A look can be moved into the builder,
 * where the shopper can swap items and add it to the cart with the look discount.
 */
export function LookSuggestions({
  products,
  categories,
  selections,
  preferMine,
  onUse,
}: {
  products: Product[];
  categories: Category[];
  selections: OutfitSelection[];
  /** Start with looks around the items already picked (the shopper came from a product page). */
  preferMine: boolean;
  onUse: (look: GeneratedLook) => void;
}) {
  const [gender, setGender] = useState<"men" | "women">("men");
  const [occasion, setOccasion] = useState<LookOccasion>("everyday");
  const [budget, setBudget] = useState<number | null>(null);
  const [withOuterwear, setWithOuterwear] = useState(() => defaultWithOuterwear());
  const [mine, setMine] = useState(preferMine);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (preferMine) setMine(true);
  }, [preferMine]);
  const useMine = mine && selections.length > 0;
  const anchorKey = useMine
    ? selections.map((s) => `${s.productId}:${s.color ?? ""}`).join("|")
    : "";

  const result = useMemo(
    () =>
      generateLooks({
        products,
        categories,
        gender,
        occasion,
        budget,
        withOuterwear,
        anchors: useMine ? selections : [],
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, categories, gender, occasion, budget, withOuterwear, anchorKey],
  );
  useEffect(() => setPage(0), [gender, occasion, budget, withOuterwear, anchorKey]);

  const pages = Math.max(1, Math.ceil(result.looks.length / PER_PAGE));
  const shown = result.looks.slice((page % pages) * PER_PAGE, (page % pages) * PER_PAGE + PER_PAGE);

  const pick = (look: GeneratedLook) => {
    setMine(false);
    onUse(look);
  };

  return (
    <section className="rounded-3xl border bg-primary/5 p-4 sm:p-5" aria-label="Готовые луки">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Sparkles className="h-5 w-5 text-primary" />
            Готовые луки
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Сайт сам подбирает вещи, которые подходят друг к другу по цвету и стилю, в вашем
            бюджете.
          </p>
        </div>
        {result.looks.length > PER_PAGE && (
          <button
            onClick={() => setPage((p) => p + 1)}
            className="flex items-center gap-1.5 rounded-full border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Другие варианты
          </button>
        )}
      </div>

      <div className="mt-3 space-y-2">
        {selections.length > 0 && (
          <ChipRow label="Подбор">
            <Chip active={!useMine} onClick={() => setMine(false)}>
              Из всего каталога
            </Chip>
            <Chip active={useMine} onClick={() => setMine(true)}>
              К моим вещам ({selections.length})
            </Chip>
          </ChipRow>
        )}
        <ChipRow label="Для кого">
          <Chip active={gender === "men"} onClick={() => setGender("men")}>
            Мужчинам
          </Chip>
          <Chip active={gender === "women"} onClick={() => setGender("women")}>
            Женщинам
          </Chip>
        </ChipRow>
        <ChipRow label="Повод">
          {LOOK_OCCASIONS.map((o) => (
            <Chip key={o.value} active={occasion === o.value} onClick={() => setOccasion(o.value)}>
              {o.label}
            </Chip>
          ))}
        </ChipRow>
        <ChipRow label="Бюджет">
          {LOOK_BUDGETS.map((b) => (
            <Chip key={b.label} active={budget === b.value} onClick={() => setBudget(b.value)}>
              {b.label}
            </Chip>
          ))}
          <Chip active={withOuterwear} onClick={() => setWithOuterwear((v) => !v)}>
            {withOuterwear ? "✓ " : ""}С верхней одеждой
          </Chip>
        </ChipRow>
      </div>

      {result.droppedOuterwear && (
        <p className="mt-3 text-xs text-muted-foreground">
          Подходящей верхней одежды для этого повода и бюджета пока нет, поэтому показываем луки без
          неё.
        </p>
      )}

      {result.looks.length ? (
        <>
          <div className="-mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
            {shown.map((look) => (
              <LookCard key={look.key} look={look} onUse={() => pick(look)} />
            ))}
          </div>
          {pages > 1 && (
            <p className="mt-1 text-center text-[11px] text-muted-foreground">
              Варианты {(page % pages) * PER_PAGE + 1}–{(page % pages) * PER_PAGE + shown.length} из{" "}
              {result.looks.length}
            </p>
          )}
        </>
      ) : (
        <EmptyState
          useMine={useMine}
          gender={gender}
          missing={result.missing}
          cheapest={result.cheapest}
          onAnyBudget={() => setBudget(null)}
          onCatalog={() => setMine(false)}
        />
      )}
    </section>
  );
}

function EmptyState({
  useMine,
  gender,
  missing,
  cheapest,
  onAnyBudget,
  onCatalog,
}: {
  useMine: boolean;
  gender: "men" | "women";
  missing: LookPart[];
  cheapest?: number;
  onAnyBudget: () => void;
  onCatalog: () => void;
}) {
  let text: string;
  let action: { label: string; onClick: () => void } | null = null;
  if (cheapest !== undefined) {
    text = `В этот бюджет лук пока не собирается. Самый недорогой подходящий лук стоит ${formatUZS(cheapest)}.`;
    action = { label: "Показать без ограничения бюджета", onClick: onAnyBudget };
  } else if (useMine) {
    text =
      "К выбранным вещам не нашлось подходящего лука. Попробуйте другой повод или уберите одну из вещей.";
    action = { label: "Подобрать из всего каталога", onClick: onCatalog };
  } else if (missing.length) {
    text = `Пока не хватает вещей, чтобы собрать ${gender === "women" ? "женский" : "мужской"} лук для этого повода: нет ${listRu(missing.map((m) => MISSING_WORDS[m]))}. Можно собрать образ самому ниже.`;
  } else {
    text = "Для этого повода лук пока не собирается. Можно собрать образ самому ниже.";
  }
  return (
    <div className="mt-3 rounded-2xl border border-dashed bg-background p-4 text-center text-sm text-muted-foreground">
      <p>{text}</p>
      {action && (
        <button
          onClick={action.onClick}
          className="mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
        >
          {action.label}
        </button>
      )}
    </div>
  );
}

function listRu(words: string[]): string {
  return words.length < 2
    ? words.join("")
    : `${words.slice(0, -1).join(", ")} и ${words[words.length - 1]}`;
}

function ChipRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div
        className="-mr-4 flex gap-1.5 overflow-x-auto pr-4 scrollbar-none sm:mr-0 sm:flex-wrap sm:pr-0"
        role="group"
        aria-label={label}
      >
        {children}
      </div>
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function LookCard({ look, onUse }: { look: GeneratedLook; onUse: () => void }) {
  const items = look.items;
  const boxes = outfitFlatLayout(
    items.map((i) => i.product),
    [],
    CANVAS_ASPECT,
  );
  const style = LOOK_STYLES.find((s) => s.value === look.style)?.label ?? look.style;
  return (
    <article className="flex w-[82%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border bg-card sm:w-auto">
      <div className="relative aspect-[10/11] w-full bg-muted">
        {items.map((item, index) => {
          const box = boxes[index]!;
          const png = hasOutfitPng(item.product, item.color);
          return (
            <img
              key={item.product.id}
              src={outfitImage(item.product, item.color)}
              alt={item.product.name}
              loading="lazy"
              className={cn(
                "absolute object-contain",
                png ? "drop-shadow-md" : "mix-blend-multiply",
              )}
              style={{
                left: `${box.left}%`,
                top: `${box.top}%`,
                width: `${box.width}%`,
                height: `${box.height}%`,
                zIndex: box.zIndex,
                objectPosition: box.align,
              }}
            />
          );
        })}
        <span className="absolute left-2 top-2 z-50 rounded-full bg-background/90 px-2 py-0.5 text-[11px] font-semibold">
          {style}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          Из чего собран лук
        </p>
        <ul className="flex-1 divide-y">
          {items.map((item) => (
            <li key={item.product.id} className="flex items-center gap-2 py-1.5">
              <Link to="/product/$slug" params={{ slug: item.product.slug }} className="shrink-0">
                <img
                  src={item.product.images[0]}
                  alt=""
                  loading="lazy"
                  className="h-10 w-10 rounded-lg bg-muted object-cover"
                />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to="/product/$slug"
                  params={{ slug: item.product.slug }}
                  className="line-clamp-1 text-xs font-medium hover:text-primary"
                >
                  {item.product.name}
                </Link>
                {item.color && (
                  <p className="text-[11px] text-muted-foreground">{displayColor(item.color)}</p>
                )}
              </div>
              <span className="whitespace-nowrap text-xs font-semibold">
                {formatUZS(item.product.price)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between border-t pt-2">
          <span className="text-xs text-muted-foreground">
            {items.length} {items.length >= 5 ? "вещей" : "вещи"}, без скидки
          </span>
          <span className="text-base font-extrabold">{formatUZS(look.total)}</span>
        </div>
        <button
          onClick={onUse}
          className="mt-2 w-full rounded-xl bg-primary py-2 text-sm font-bold text-primary-foreground hover:bg-primary/90"
        >
          Выбрать этот лук
        </button>
      </div>
    </article>
  );
}
