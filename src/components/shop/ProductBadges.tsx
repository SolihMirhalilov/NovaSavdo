import { CARD_BADGE_LIMIT, productBadges } from "@/lib/badges";
import { tr } from "@/lib/tr";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

/** The Nuqta eight-point star from the logo. */
function Star8({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <rect x="5" y="5" width="14" height="14" rx="1" />
      <rect x="5" y="5" width="14" height="14" rx="1" transform="rotate(45 12 12)" />
    </svg>
  );
}

/** Badge pills. Cards (`size="sm"`) show at most CARD_BADGE_LIMIT; the product page (`size="lg"`) shows all. */
export function ProductBadges({
  product,
  size = "sm",
  className,
}: {
  product: Pick<Product, "price" | "oldPrice" | "specs" | "createdAt">;
  size?: "sm" | "lg";
  className?: string;
}) {
  const list = productBadges(product, { limit: size === "sm" ? CARD_BADGE_LIMIT : undefined });
  if (!list.length) return null;
  return (
    <div className={cn("pointer-events-none flex flex-col items-start gap-1", className)}>
      {list.map(({ def, percent }) => (
        <span
          key={def.id}
          className={cn(
            "inline-flex items-center gap-1 rounded-full font-bold uppercase tracking-wide shadow-sm",
            size === "lg" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[10px]",
            def.className,
          )}
        >
          {def.id === "premium" && (
            <Star8 className={size === "lg" ? "h-3.5 w-3.5" : "h-2.5 w-2.5"} />
          )}
          {tr(def.label)}
          {percent ? <span className="normal-case">−{percent}%</span> : null}
        </span>
      ))}
    </div>
  );
}
