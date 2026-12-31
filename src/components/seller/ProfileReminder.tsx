import { Link, useRouterState } from "@tanstack/react-router";
import { Store } from "lucide-react";
import type { Seller } from "@/lib/sellers";
import { missingProfile } from "@/lib/sellerSignup";
import { tr, trf } from "@/lib/tr";

/** A line on top of the cabinet until the shop has a logo, a description and a link for buyers. */
export function ProfileReminder({ seller }: { seller: Seller }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const missing = missingProfile(seller);
  if (!missing.length || path.startsWith("/seller/profile")) return null;
  return (
    <Link
      to="/seller/profile"
      className="mb-4 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm hover:bg-primary/10"
    >
      <Store className="h-5 w-5 shrink-0 text-primary" />
      <span>
        <span className="font-semibold">{tr("Заполните профиль магазина.")}</span>{" "}
        {trf("Не хватает: {list}. Покупатели видят это на странице магазина.", {
          list: missing.map((m) => tr(m)).join(", "),
        })}
      </span>
    </Link>
  );
}
