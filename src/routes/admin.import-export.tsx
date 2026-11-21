import { createFileRoute } from "@tanstack/react-router";
import { Empty, PageHeader } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/import-export")({ component: Page });

function Page() {
  return <div><PageHeader title="Import / Eksport" /><Empty text="Bu bo'lim hali tayyor emas." /></div>;
}
