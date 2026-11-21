import { createFileRoute } from "@tanstack/react-router";
import { Empty, PageHeader } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/settings")({ component: Page });

function Page() {
  return <div><PageHeader title="Sozlamalar" /><Empty text="Bu bo'lim hali tayyor emas." /></div>;
}
