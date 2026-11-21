import { createFileRoute } from "@tanstack/react-router";
import { Empty, PageHeader } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/homepage")({ component: Page });

function Page() {
  return <div><PageHeader title="Bosh sahifa bloklari" /><Empty text="Bu bo'lim hali tayyor emas." /></div>;
}
