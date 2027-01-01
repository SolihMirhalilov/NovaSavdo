import { Link, useRouterState } from "@tanstack/react-router";
import { CheckCircle2, Circle, Eye, EyeOff, Store } from "lucide-react";
import { useEffect, useState } from "react";
import type { Seller } from "@/lib/sellers";
import { fetchReadiness, readinessItems, readinessScore, type Readiness } from "@/lib/shopReadiness";
import { tr, trf } from "@/lib/tr";

/**
 * Top of the cabinet while the shop isn't on the site: what is left to fill in before Nuqta
 * publishes it, or why the admin hid it, and a link to see the shop as buyers will.
 */
export function ShopStatusCard({ seller }: { seller: Seller }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [r, setR] = useState<Readiness | null>(null);
  useEffect(() => {
    let off = false;
    void fetchReadiness([seller.id]).then((m) => {
      if (!off) setR(m[seller.id] ?? null);
    });
    return () => {
      off = true;
    };
    // Reload after the seller moves between pages: they may have just added a product or a logo.
  }, [seller.id, seller.logo, seller.description, seller.phone, path]);

  const paused = seller.status === "paused";
  const score = r ? readinessScore(r) : null;
  return (
    <div
      className={
        "mb-4 space-y-3 rounded-xl border p-3 text-sm " +
        (paused ? "border-destructive/40 bg-destructive/5" : "border-amber-500/40 bg-amber-500/10")
      }
    >
      <div className="flex items-start gap-3">
        {paused ? (
          <EyeOff className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
        ) : (
          <Store className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        )}
        <div className="space-y-1">
          {paused ? (
            <>
              <div className="font-semibold">{tr("Магазин скрыт администратором. Покупатели его не видят.")}</div>
              {seller.status_note && (
                <div>
                  <span className="font-semibold">{tr("Причина:")}</span> {seller.status_note}
                </div>
              )}
              <div className="text-muted-foreground">
                {tr("Исправьте это и напишите Nuqta, чтобы магазин снова открыли.")}
              </div>
            </>
          ) : (
            <>
              <div className="font-semibold">{tr("Магазин открыт, но пока не опубликован.")}</div>
              <div className="text-muted-foreground">
                {score?.ready
                  ? tr("Всё готово. Nuqta проверит магазин и опубликует его, тогда его увидят покупатели.")
                  : tr("Заполните список ниже. Когда всё будет готово, Nuqta проверит магазин и опубликует его.")}
              </div>
            </>
          )}
        </div>
      </div>
      {r && !paused && (
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {readinessItems(r).map((i) => (
            <li key={i.label}>
              <Link
                to={i.to}
                className="flex items-center gap-2 rounded-lg bg-background/70 px-2.5 py-2 hover:bg-background"
              >
                {i.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <span className={i.done ? "text-muted-foreground line-through" : ""}>{tr(i.label)}</span>
                {i.optional && <span className="text-xs text-muted-foreground">{tr("по желанию")}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {score && !paused ? (
          <span className="text-xs text-muted-foreground">
            {trf("Готово {done} из {total}", { done: score.done, total: score.total })}
          </span>
        ) : (
          <span />
        )}
        <a
          href={`/shop/${seller.slug}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <Eye className="h-4 w-4" />
          {tr("Посмотреть, как увидят покупатели")}
        </a>
      </div>
    </div>
  );
}
