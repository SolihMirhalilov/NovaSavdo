import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/ui";
import { FinanceDashboard } from "@/components/seller/FinanceDashboard";
import { useCurrentSeller } from "@/lib/sellers";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/seller/finance")({ component: Page });

/** The shop's income, expenses and profit: sales from orders plus what the seller enters. */
function Page() {
  const { seller } = useCurrentSeller();
  const locale = useStore((s) => s.locale);
  return (
    <div className="max-w-5xl">
      <PageHeader title={tr("Финансы")} />
      <p className="-mt-2 mb-4 max-w-2xl text-sm text-muted-foreground">
        {tr(
          "Доходы, расходы и прибыль магазина. Продажи на Nuqta считаются сами, а закупку, доставку, налоги и рекламу вы вписываете.",
        )}
      </p>
      <FinanceDashboard sellerId={seller.id} editable locale={locale} />
    </div>
  );
}
