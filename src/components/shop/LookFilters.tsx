import {
  Briefcase,
  ChevronDown,
  Dumbbell,
  Heart,
  PartyPopper,
  SlidersHorizontal,
  Sun,
} from "lucide-react";
import { useState } from "react";
import {
  LOOK_BUDGETS,
  LOOK_OCCASIONS,
  LOOK_SEASONS,
  type LookOccasion,
  type LookSeason,
} from "@/lib/lookGenerator";
import { cn } from "@/lib/utils";
import { tr, trf } from "@/lib/tr";

export type LookFilterStyle = "cards" | "tabs" | "dropdowns";

export type LookFilterProps = {
  gender: "men" | "women";
  setGender: (g: "men" | "women") => void;
  occasion: LookOccasion;
  setOccasion: (o: LookOccasion) => void;
  budget: number | null;
  setBudget: (b: number | null) => void;
  season: LookSeason;
  pickSeason: (s: LookSeason) => void;
  nowSeason: LookSeason;
  withOuterwear: boolean;
  setWithOuterwear: (v: boolean) => void;
  /** Present only when the shopper already picked things in the builder. */
  mine?: { on: boolean; count: number; set: (on: boolean) => void };
};

const OCCASION_ICONS: Record<LookOccasion, typeof Sun> = {
  everyday: Sun,
  work: Briefcase,
  toy: PartyPopper,
  date: Heart,
  sport: Dumbbell,
};

const seasonLabel = (p: LookFilterProps, value: LookSeason) => {
  const label = tr(LOOK_SEASONS.find((s) => s.value === value)?.label ?? "");
  return value === p.nowSeason ? trf("{label} · сейчас", { label }) : label;
};
const budgetLabel = (budget: number | null) =>
  tr(LOOK_BUDGETS.find((b) => b.value === budget)?.label ?? "Любой бюджет");

export function LookFilters({ style, ...props }: LookFilterProps & { style: LookFilterStyle }) {
  if (style === "tabs") return <TabFilters {...props} />;
  if (style === "dropdowns") return <DropdownFilters {...props} />;
  return <CardFilters {...props} />;
}

// ------------------------------------------------------------ A: cards

/** Big occasion cards; who it's for sits in a small switch, the rest waits behind «Настроить». */
function CardFilters(p: LookFilterProps) {
  const [open, setOpen] = useState(false);
  const summary = [
    seasonLabel(p, p.season),
    budgetLabel(p.budget),
    tr(p.withOuterwear ? "С верхней одеждой" : "Без верхней одежды"),
  ].join(" · ");
  return (
    <div className="mt-3 space-y-3">
      <GenderSwitch {...p} />
      <div
        role="group"
        aria-label={tr("Повод")}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0"
      >
        {LOOK_OCCASIONS.map((o) => {
          const Icon = OCCASION_ICONS[o.value];
          const active = p.occasion === o.value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => p.setOccasion(o.value)}
              className={cn(
                "flex w-24 shrink-0 flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs font-semibold transition-colors sm:w-auto sm:text-sm",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "bg-background hover:border-primary/50",
              )}
            >
              <Icon className="h-5 w-5" />
              {tr(o.label)}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 font-semibold hover:bg-muted"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {tr(open ? "Готово" : "Настроить")}
        </button>
        {!open && <span className="text-muted-foreground">{summary}</span>}
      </div>
      {open && <MorePanel {...p} />}
    </div>
  );
}

// ------------------------------------------------------------ B: tabs

/** One line of occasion tabs; everything else opens from «Фильтры». */
function TabFilters(p: LookFilterProps) {
  const [open, setOpen] = useState(false);
  const changed =
    Number(p.season !== p.nowSeason) + Number(p.budget !== null) + Number(p.gender !== "men");
  return (
    <div className="mt-3">
      <div className="flex items-end gap-3 border-b">
        <div
          role="group"
          aria-label={tr("Повод")}
          className="-mb-px flex min-w-0 flex-1 gap-4 overflow-x-auto scrollbar-none sm:gap-6"
        >
          {LOOK_OCCASIONS.map((o) => {
            const active = p.occasion === o.value;
            return (
              <button
                key={o.value}
                type="button"
                aria-pressed={active}
                onClick={() => p.setOccasion(o.value)}
                className={cn(
                  "shrink-0 whitespace-nowrap border-b-2 pb-2 text-sm font-semibold transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {tr(o.label)}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="mb-1.5 inline-flex shrink-0 items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-semibold hover:bg-muted"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {tr("Фильтры")}
          {changed > 0 && (
            <span className="rounded-full bg-primary px-1.5 text-[10px] text-primary-foreground">
              {changed}
            </span>
          )}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 rounded-2xl border bg-background p-3">
          <GenderSwitch {...p} />
          <MorePanel {...p} bare />
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------ C: dropdowns

/** Every setting is one compact dropdown, all in one row. */
function DropdownFilters(p: LookFilterProps) {
  return (
    <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
      {p.mine && (
        <Dropdown
          label={tr("Подбор")}
          value={p.mine.on ? "mine" : "all"}
          onChange={(v) => p.mine?.set(v === "mine")}
          options={[
            { value: "all", label: tr("Из всего каталога") },
            { value: "mine", label: trf("К моим вещам ({n})", { n: p.mine.count }) },
          ]}
        />
      )}
      <Dropdown
        label={tr("Для кого")}
        value={p.gender}
        onChange={(v) => p.setGender(v as "men" | "women")}
        options={[
          { value: "men", label: tr("Мужчинам") },
          { value: "women", label: tr("Женщинам") },
        ]}
      />
      <Dropdown
        label={tr("Повод")}
        value={p.occasion}
        onChange={(v) => p.setOccasion(v as LookOccasion)}
        options={LOOK_OCCASIONS.map((o) => ({ value: o.value, label: tr(o.label) }))}
      />
      <Dropdown
        label={tr("Сезон")}
        value={p.season}
        onChange={(v) => p.pickSeason(v as LookSeason)}
        options={LOOK_SEASONS.map((s) => ({ value: s.value, label: seasonLabel(p, s.value) }))}
      />
      <Dropdown
        label={tr("Бюджет")}
        value={String(p.budget)}
        onChange={(v) => p.setBudget(v === "null" ? null : Number(v))}
        options={LOOK_BUDGETS.map((b) => ({ value: String(b.value), label: tr(b.label) }))}
      />
      <Dropdown
        label={tr("Верхняя одежда")}
        value={p.withOuterwear ? "yes" : "no"}
        onChange={(v) => p.setWithOuterwear(v === "yes")}
        options={[
          { value: "yes", label: tr("С верхней одеждой") },
          { value: "no", label: tr("Без верхней одежды") },
        ]}
      />
    </div>
  );
}

function Dropdown({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="relative shrink-0">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none rounded-full border bg-background py-1.5 pl-3 pr-8 text-sm font-semibold hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </label>
  );
}

// ------------------------------------------------------------ shared

function GenderSwitch(p: LookFilterProps) {
  return (
    <div
      role="group"
      aria-label={tr("Для кого")}
      className="inline-flex rounded-full border bg-background p-0.5 text-xs font-semibold"
    >
      {(["men", "women"] as const).map((g) => (
        <button
          key={g}
          type="button"
          aria-pressed={p.gender === g}
          onClick={() => p.setGender(g)}
          className={cn(
            "rounded-full px-3 py-1 transition-colors",
            p.gender === g ? "bg-primary text-primary-foreground" : "hover:bg-muted",
          )}
        >
          {tr(g === "men" ? "Мужчинам" : "Женщинам")}
        </button>
      ))}
    </div>
  );
}

/** Season, budget, outerwear and «к моим вещам»: the settings most shoppers never touch. */
function MorePanel(p: LookFilterProps & { bare?: boolean }) {
  return (
    <div className={cn("space-y-2", !p.bare && "rounded-2xl border bg-background p-3")}>
      {p.mine && (
        <Row label={tr("Подбор")}>
          <Pill active={!p.mine.on} onClick={() => p.mine?.set(false)}>
            {tr("Из всего каталога")}
          </Pill>
          <Pill active={p.mine.on} onClick={() => p.mine?.set(true)}>
            {trf("К моим вещам ({n})", { n: p.mine.count })}
          </Pill>
        </Row>
      )}
      <Row label={tr("Сезон")}>
        {LOOK_SEASONS.map((s) => (
          <Pill key={s.value} active={p.season === s.value} onClick={() => p.pickSeason(s.value)}>
            {seasonLabel(p, s.value)}
          </Pill>
        ))}
      </Row>
      <Row label={tr("Бюджет")}>
        {LOOK_BUDGETS.map((b) => (
          <Pill key={b.label} active={p.budget === b.value} onClick={() => p.setBudget(b.value)}>
            {tr(b.label)}
          </Pill>
        ))}
      </Row>
      <Row label={tr("Верхняя одежда")}>
        <Pill active={p.withOuterwear} onClick={() => p.setWithOuterwear(true)}>
          {tr("С верхней одеждой")}
        </Pill>
        <Pill active={!p.withOuterwear} onClick={() => p.setWithOuterwear(false)}>
          {tr("Без верхней одежды")}
        </Pill>
      </Row>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
      <span className="w-28 shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
        {children}
      </div>
    </div>
  );
}

function Pill({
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
        "whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-background hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
