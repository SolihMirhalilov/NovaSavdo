import { cn } from "@/lib/utils";
import { tr } from "@/lib/tr";
import { MY_SIZE_CHOICES, type MySizes, type SizeKind, type SizeOptions } from "@/lib/sizes";

/** Size buttons for the product page. */
export function SizeChips({
  options,
  value,
  onChange,
  invalid,
}: {
  options: SizeOptions;
  value?: string;
  onChange: (size: string) => void;
  invalid?: boolean;
}) {
  return (
    <div id="size-picker">
      <p className={cn("mb-2 text-sm font-semibold", invalid && "text-destructive")}>
        {options.byHeight ? tr("Рост, см") : tr("Размер")}
        {value ? `: ${value}` : ""}
      </p>
      <div
        className={cn(
          "flex flex-wrap gap-2 rounded-xl",
          invalid && "ring-2 ring-destructive ring-offset-2 ring-offset-background",
        )}
        role="radiogroup"
        aria-label={tr("Размер")}
      >
        {options.sizes.map((size) => (
          <button
            key={size}
            type="button"
            role="radio"
            aria-checked={size === value}
            onClick={() => onChange(size)}
            className={cn(
              "min-w-11 rounded-lg border-2 px-3 py-1.5 text-sm font-medium",
              size === value
                ? "border-primary bg-primary text-primary-foreground"
                : "hover:border-primary/40",
            )}
          >
            {size}
          </button>
        ))}
      </div>
      {invalid && (
        <p className="mt-1.5 text-xs font-semibold text-destructive">{tr("Выберите размер")}</p>
      )}
      {!options.fromShop && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {tr("Выберите свой обычный размер. Менеджер уточнит его, когда позвонит.")}
        </p>
      )}
    </div>
  );
}

/** A compact size dropdown for the cart and the look builder. */
export function SizeSelect({
  options,
  value,
  onChange,
  invalid,
  className,
}: {
  options: SizeOptions;
  value?: string;
  onChange: (size: string) => void;
  invalid?: boolean;
  className?: string;
}) {
  const label = options.byHeight ? tr("Рост, см") : tr("Размер");
  return (
    <label className={cn("inline-flex items-center gap-1.5 text-xs", className)}>
      <span className={cn("text-muted-foreground", invalid && "font-semibold text-destructive")}>
        {label}:
      </span>
      <select
        value={value ?? ""}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        aria-invalid={invalid || undefined}
        aria-label={label}
        className={cn(
          "rounded-md border bg-background px-1.5 py-1 text-xs font-semibold outline-none focus:border-primary",
          invalid && "border-destructive text-destructive",
        )}
      >
        {!value && <option value="">{tr("Выбрать")}</option>}
        {options.sizes.map((size) => (
          <option key={size} value={size}>
            {size}
          </option>
        ))}
      </select>
    </label>
  );
}

const MY_SIZE_LABELS: Record<SizeKind, string> = { top: "Верх", bottom: "Брюки", shoes: "Обувь" };

/** "My sizes": set once on the look page; every item in the look takes them. */
export function MySizesPanel({
  value,
  onChange,
}: {
  value: MySizes;
  onChange: (kind: SizeKind, size: string | undefined) => void;
}) {
  return (
    <div className="rounded-xl bg-primary/5 p-2.5">
      <p className="text-xs font-bold">{tr("Мои размеры")}</p>
      <p className="mb-2 text-[11px] text-muted-foreground">
        {tr("Укажите их один раз, и они подставятся во все вещи образа.")}
      </p>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(MY_SIZE_LABELS) as SizeKind[]).map((kind) => (
          <label key={kind} className="min-w-0 space-y-1">
            <span className="block truncate text-[11px] text-muted-foreground">
              {tr(MY_SIZE_LABELS[kind])}
            </span>
            <select
              value={value[kind] ?? ""}
              onChange={(e) => onChange(kind, e.target.value || undefined)}
              className={cn(
                "w-full rounded-lg border bg-background px-2 py-1.5 text-sm font-semibold outline-none focus:border-primary",
                !value[kind] && "text-muted-foreground",
              )}
            >
              <option value="">—</option>
              {MY_SIZE_CHOICES[kind].map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}
