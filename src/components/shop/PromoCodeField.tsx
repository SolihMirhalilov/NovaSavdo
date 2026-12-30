import { useState } from "react";
import { X } from "lucide-react";
import { formatUZS } from "@/lib/format";
import {
  cartHasShop,
  checkPromoCode,
  normalizePromoCode,
  promoSaving,
  type PromoCheck,
  type PromoLine,
} from "@/lib/sellerPromo";
import { tr, trf } from "@/lib/tr";

/** «Промокод» at checkout: checks a shop's code and shows what it should save on this cart. */
export function PromoCodeField({
  lines,
  value,
  onChange,
}: {
  lines: PromoLine[];
  value: { code: string; check: PromoCheck } | null;
  onChange: (v: { code: string; check: PromoCheck } | null) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async () => {
    const code = normalizePromoCode(text);
    if (!code) return;
    setBusy(true);
    setError("");
    try {
      const check = await checkPromoCode(code);
      if (!check) {
        setError(tr("Такого промокода нет или он уже не действует."));
        return;
      }
      if (!cartHasShop(lines, check.sellerId)) {
        setError(
          trf("Этот промокод для вещей магазина «{shop}», их нет в корзине.", {
            shop: check.sellerName,
          }),
        );
        return;
      }
      onChange({ code, check });
    } finally {
      setBusy(false);
    }
  };

  if (value) {
    const saving = promoSaving(lines, value.check);
    return (
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <b>{value.code}</b>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={tr("Убрать промокод")}
            className="rounded-lg p-1 hover:bg-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-muted-foreground">
          {saving > 0
            ? trf("Скидка {percent}% на вещи магазина «{shop}»: −{sum}", {
                percent: value.check.percent,
                shop: value.check.sellerName,
                sum: formatUZS(saving),
              })
            : trf("У вещей магазина «{shop}» уже есть скидка больше, промокод её не увеличит.", {
                shop: value.check.sellerName,
              })}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <span className="text-sm font-semibold">{tr("Промокод")}</span>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void apply();
            }
          }}
          maxLength={24}
          autoCapitalize="characters"
          className="min-w-0 flex-1 rounded-xl border px-4 py-3 text-sm uppercase outline-none focus:border-primary"
        />
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void apply()}
          className="rounded-xl border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-60"
        >
          {busy ? tr("Проверяем…") : tr("Применить")}
        </button>
      </div>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}
