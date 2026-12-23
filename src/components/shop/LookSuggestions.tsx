import { Link } from "@tanstack/react-router";
import { Check, Plus, RefreshCw, Repeat2, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { formatUZS } from "@/lib/format";
import {
  ADDABLE_PARTS,
  currentSeason,
  displayColor,
  generateLooks,
  LOOK_BUDGETS,
  LOOK_OCCASIONS,
  LOOK_SEASONS,
  LOOK_STYLES,
  itemPart,
  REMOVABLE_PARTS,
  removeLookItem,
  replaceLookItem,
  seasonWantsOuterwear,
  swapOptions,
  type GeneratedLook,
  type LookItem,
  type LookOccasion,
  type LookPart,
  type LookSeason,
} from "@/lib/lookGenerator";
import { hasOutfitPng, outfitImage, type OutfitSelection } from "@/lib/outfit";
import { OutfitCanvas } from "./OutfitCanvas";
import type { Category, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useStore } from "@/lib/store";
import { itemsWord, joinList, tr, trf } from "@/lib/tr";

const MISSING_WORDS: Record<LookPart, string> = {
  set: "верха с брюками",
  top: "рубашек и свитеров",
  bottom: "брюк",
  shoes: "обуви",
  outer: "верхней одежды",
  extra: "аксессуаров",
};

const PART_LABELS: Record<LookPart, string> = {
  outer: "Верхняя одежда",
  set: "Комплект",
  top: "Верх",
  bottom: "Брюки",
  shoes: "Обувь",
  extra: "Аксессуар",
};

const ADD_LABELS: Record<LookPart, string> = {
  outer: "Добавить верхнюю одежду",
  extra: "Добавить аксессуар",
  set: "",
  top: "",
  bottom: "",
  shoes: "",
};

type Slot = { kind: "swap"; index: number } | { kind: "add"; part: LookPart };

/**
 * "Собери свой лук": the site puts a complete look together by the colour, style and budget rules in
 * lookGenerator and shows it big, with every product listed. The shopper can swap any item for
 * another that matches the rest of the look, take out outerwear or an accessory, pick one of the
 * other ready looks, and move the result into the builder below to choose sizes and buy it.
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
  useStore((s) => s.locale); // re-render the texts when the language changes
  const [gender, setGender] = useState<"men" | "women">("men");
  const [occasion, setOccasion] = useState<LookOccasion>("everyday");
  const [budget, setBudget] = useState<number | null>(null);
  const [nowSeason] = useState(() => currentSeason());
  const [season, setSeason] = useState<LookSeason>(nowSeason);
  const [withOuterwear, setWithOuterwear] = useState(() => seasonWantsOuterwear(nowSeason));
  const pickSeason = (next: LookSeason) => {
    setSeason(next);
    setWithOuterwear(seasonWantsOuterwear(next));
  };
  const [mine, setMine] = useState(preferMine);
  const [mainIndex, setMainIndex] = useState(0);
  const [edited, setEdited] = useState<GeneratedLook | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);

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
        season,
        anchors: useMine ? selections : [],
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, categories, gender, occasion, budget, withOuterwear, season, anchorKey],
  );
  useEffect(() => {
    setMainIndex(0);
    setEdited(null);
    setSlot(null);
  }, [gender, occasion, budget, withOuterwear, season, anchorKey]);

  const count = result.looks.length;
  const main = count ? result.looks[mainIndex % count]! : null;
  const look = edited ?? main;
  const others = count
    ? Array.from({ length: Math.min(3, count - 1) }, (_, i) => (mainIndex + 1 + i) % count)
    : [];

  const options = useMemo(() => {
    if (!look || !slot) return [];
    return swapOptions({
      products,
      categories,
      gender,
      occasion,
      budget,
      season,
      look,
      index: slot.kind === "swap" ? slot.index : null,
      part: slot.kind === "add" ? slot.part : undefined,
    });
  }, [products, categories, gender, occasion, budget, season, look, slot]);

  // Parts that can be added (outerwear, an accessory) and have at least one match.
  const addable = useMemo(() => {
    if (!look) return [];
    const has = new Set(look.items.map((item) => itemPart(item)));
    return ADDABLE_PARTS.filter(
      (part) =>
        !has.has(part) &&
        swapOptions({
          products,
          categories,
          gender,
          occasion,
          budget,
          season,
          look,
          index: null,
          part,
          limit: 1,
        }).length > 0,
    );
  }, [products, categories, gender, occasion, budget, season, look]);

  const showLook = (index: number) => {
    setMainIndex(index);
    setEdited(null);
    setSlot(null);
  };
  const pick = () => {
    if (!look) return;
    setMine(false);
    onUse(look);
  };

  return (
    <section
      className="rounded-3xl border bg-primary/5 p-4 sm:p-5"
      aria-label={tr("Собери свой лук")}
    >
      <div>
        <h2 className="flex items-center gap-2 text-lg font-extrabold">
          <Sparkles className="h-5 w-5 text-primary" />
          {tr("Собери свой лук")}
        </h2>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          {tr(
            "Сайт подобрал вещи, которые подходят друг к другу по цвету и стилю. Любую вещь можно заменить.",
          )}
        </p>
      </div>

      <div className="mt-3 space-y-2">
        {selections.length > 0 && (
          <ChipRow label={tr("Подбор")}>
            <Chip active={!useMine} onClick={() => setMine(false)}>
              {tr("Из всего каталога")}
            </Chip>
            <Chip active={useMine} onClick={() => setMine(true)}>
              {trf("К моим вещам ({n})", { n: selections.length })}
            </Chip>
          </ChipRow>
        )}
        <ChipRow label={tr("Для кого")}>
          <Chip active={gender === "men"} onClick={() => setGender("men")}>
            {tr("Мужчинам")}
          </Chip>
          <Chip active={gender === "women"} onClick={() => setGender("women")}>
            {tr("Женщинам")}
          </Chip>
        </ChipRow>
        <ChipRow label={tr("Сезон")}>
          {LOOK_SEASONS.map((o) => (
            <Chip key={o.value} active={season === o.value} onClick={() => pickSeason(o.value)}>
              {o.value === nowSeason
                ? trf("{label} · сейчас", { label: tr(o.label) })
                : tr(o.label)}
            </Chip>
          ))}
        </ChipRow>
        <ChipRow label={tr("Повод")}>
          {LOOK_OCCASIONS.map((o) => (
            <Chip key={o.value} active={occasion === o.value} onClick={() => setOccasion(o.value)}>
              {tr(o.label)}
            </Chip>
          ))}
        </ChipRow>
        <ChipRow label={tr("Бюджет")}>
          {LOOK_BUDGETS.map((b) => (
            <Chip key={b.label} active={budget === b.value} onClick={() => setBudget(b.value)}>
              {tr(b.label)}
            </Chip>
          ))}
          <Chip active={withOuterwear} onClick={() => setWithOuterwear((v) => !v)}>
            {withOuterwear ? "✓ " : ""}
            {tr("С верхней одеждой")}
          </Chip>
        </ChipRow>
      </div>

      {result.droppedOuterwear && (
        <p className="mt-3 text-xs text-muted-foreground">
          {tr(
            "Подходящей верхней одежды для этого сезона, повода и бюджета пока нет, поэтому показываем луки без неё.",
          )}
        </p>
      )}

      {look ? (
        <>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="relative">
              <LookCollage items={look.items} />
              <span className="absolute left-3 top-3 z-10 rounded-full bg-background/90 px-2.5 py-1 text-xs font-semibold shadow-sm">
                {tr(LOOK_STYLES.find((s) => s.value === look.style)?.label ?? look.style)}
              </span>
              {count > 1 && (
                <button
                  onClick={() => showLook(mainIndex + 1)}
                  className="absolute right-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-xs font-semibold shadow-sm hover:bg-background"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {tr("Другой лук")}
                </button>
              )}
            </div>

            <div className="flex flex-col rounded-2xl border bg-card p-3 sm:p-4">
              <p className="text-sm font-bold">{tr("Из чего собран лук")}</p>
              <ul className="mt-1 flex-1 divide-y">
                {look.items.map((item, index) => {
                  const part = itemPart(item);
                  const open = slot?.kind === "swap" && slot.index === index;
                  return (
                    <li key={item.product.id} className="py-2">
                      <ItemRow
                        item={item}
                        part={part}
                        open={open}
                        onSwap={() => setSlot(open ? null : { kind: "swap", index })}
                        onRemove={
                          REMOVABLE_PARTS.includes(part)
                            ? () => {
                                setEdited(removeLookItem(look, index));
                                setSlot(null);
                              }
                            : undefined
                        }
                      />
                      {open && (
                        <OptionStrip
                          options={options}
                          current={item}
                          onPick={(option) => {
                            setEdited(replaceLookItem(look, index, option));
                            setSlot(null);
                          }}
                        />
                      )}
                    </li>
                  );
                })}
              </ul>
              {addable.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-2">
                  {addable.map((part) => {
                    const open = slot?.kind === "add" && slot.part === part;
                    return (
                      <button
                        key={part}
                        onClick={() => setSlot(open ? null : { kind: "add", part })}
                        className={cn(
                          "flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold",
                          open ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted",
                        )}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {tr(ADD_LABELS[part])}
                      </button>
                    );
                  })}
                </div>
              )}
              {slot?.kind === "add" && (
                <OptionStrip
                  options={options}
                  onPick={(option) => {
                    setEdited(replaceLookItem(look, null, option));
                    setSlot(null);
                  }}
                />
              )}
              <div className="mt-3 flex items-center justify-between border-t pt-3">
                <span className="text-xs text-muted-foreground">
                  {look.items.length} {itemsWord(look.items.length)}
                </span>
                <span className="text-lg font-extrabold">{formatUZS(look.total)}</span>
              </div>
              <button
                onClick={pick}
                className="mt-2 w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90"
              >
                {tr("Выбрать этот лук")}
              </button>
              <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
                {tr("Ниже можно выбрать размеры и добавить лук в корзину.")}
              </p>
            </div>
          </div>

          {others.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-bold">{tr("Другие варианты")}</p>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {others.map((index) => {
                  const other = result.looks[index]!;
                  return (
                    <button
                      key={other.key}
                      onClick={() => showLook(index)}
                      aria-label={trf("Показать лук за {sum}", { sum: formatUZS(other.total) })}
                      className="flex flex-col overflow-hidden rounded-2xl border bg-card text-left transition hover:border-primary"
                    >
                      <LookCollage items={other.items} small />
                      <span className="block px-2 py-1.5 text-xs font-bold sm:text-sm">
                        {formatUZS(other.total)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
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

/** The look as one flat-lay, laid out the same way as the builder's preview below. */
function LookCollage({ items, small = false }: { items: LookItem[]; small?: boolean }) {
  return (
    <div
      className={cn(
        "aspect-square w-full overflow-hidden bg-muted",
        small ? "p-1" : "rounded-2xl p-3 sm:p-5",
      )}
    >
      <OutfitCanvas items={items.map((item) => ({ product: item.product, color: item.color }))} />
    </div>
  );
}

function ItemRow({
  item,
  part,
  open,
  onSwap,
  onRemove,
}: {
  item: LookItem;
  part: LookPart;
  open: boolean;
  onSwap: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <Link to="/product/$slug" params={{ slug: item.product.slug }} className="shrink-0">
        <img
          src={item.product.images[0]}
          alt=""
          loading="lazy"
          className="h-12 w-12 rounded-xl bg-muted object-cover sm:h-14 sm:w-14"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {tr(PART_LABELS[part])}
        </p>
        <Link
          to="/product/$slug"
          params={{ slug: item.product.slug }}
          className="line-clamp-2 text-sm font-medium leading-snug hover:text-primary"
        >
          {item.product.name}
        </Link>
        <p className="line-clamp-1 text-xs text-muted-foreground">
          <span className="whitespace-nowrap font-semibold text-foreground">
            {formatUZS(item.product.price)}
          </span>
          {item.color ? ` · ${displayColor(item.color)}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={onSwap}
          aria-expanded={open}
          className={cn(
            "flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-semibold",
            open ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted",
          )}
        >
          <Repeat2 className="h-3.5 w-3.5" />
          {tr("Заменить")}
        </button>
        {onRemove && (
          <button
            onClick={onRemove}
            aria-label={trf("Убрать {name}", { name: item.product.name })}
            className="rounded-full border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function OptionStrip({
  options,
  current,
  onPick,
}: {
  options: { product: Product; color?: string; total: number }[];
  current?: LookItem;
  onPick: (option: { product: Product; color?: string }) => void;
}) {
  if (!options.length)
    return (
      <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
        {tr("Других вещей, которые подходят к этому луку, пока нет.")}
      </p>
    );
  return (
    <div className="-mx-1 mt-2 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none">
      {options.map((option) => {
        const diff = current ? option.product.price - current.product.price : option.product.price;
        return (
          <button
            key={option.product.id}
            onClick={() => onPick(option)}
            className="group w-28 shrink-0 overflow-hidden rounded-xl border bg-background text-left hover:border-primary"
          >
            <div className="relative aspect-square bg-muted">
              <img
                src={outfitImage(option.product, option.color)}
                alt={option.product.name}
                loading="lazy"
                className={cn(
                  "h-full w-full object-contain p-1",
                  !hasOutfitPng(option.product, option.color) && "mix-blend-multiply",
                )}
              />
              <span className="absolute right-1 top-1 hidden rounded-full bg-primary p-0.5 text-primary-foreground group-hover:block">
                <Check className="h-3 w-3" />
              </span>
            </div>
            <div className="p-1.5">
              <p className="line-clamp-1 text-[11px] font-medium">{option.product.name}</p>
              {option.color && (
                <p className="line-clamp-1 text-[10px] text-muted-foreground">
                  {displayColor(option.color)}
                </p>
              )}
              <p className="text-xs font-bold">{formatUZS(option.product.price)}</p>
              {current && diff !== 0 && (
                <p
                  className={cn(
                    "text-[10px] font-semibold",
                    diff > 0 ? "text-muted-foreground" : "text-emerald-600",
                  )}
                >
                  {diff > 0 ? "+" : "−"}
                  {formatUZS(Math.abs(diff))}
                </p>
              )}
            </div>
          </button>
        );
      })}
    </div>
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
    text = trf(
      "В этот бюджет лук пока не собирается. Самый недорогой подходящий лук стоит {sum}.",
      {
        sum: formatUZS(cheapest),
      },
    );
    action = { label: tr("Показать без ограничения бюджета"), onClick: onAnyBudget };
  } else if (useMine) {
    text = tr(
      "К выбранным вещам не нашлось подходящего лука. Попробуйте другой повод или уберите одну из вещей.",
    );
    action = { label: tr("Подобрать из всего каталога"), onClick: onCatalog };
  } else if (missing.length) {
    text = trf(
      "Пока не хватает вещей, чтобы собрать {gender} лук для этого сезона и повода: нет {list}. Можно собрать образ самому ниже.",
      {
        gender: tr(gender === "women" ? "женский" : "мужской"),
        list: joinList(missing.map((m) => tr(MISSING_WORDS[m]))),
      },
    );
  } else {
    text = tr("Для этого повода лук пока не собирается. Можно собрать образ самому ниже.");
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
