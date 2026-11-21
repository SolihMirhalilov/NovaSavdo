import { createFileRoute } from "@tanstack/react-router";
import { Empty, PageHeader } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/promotions")({ component: Page });

function Page() {
  return <div><PageHeader title="Aksiyalar" /><Empty text="Bu bo'lim hali tayyor emas." /></div>;
}
