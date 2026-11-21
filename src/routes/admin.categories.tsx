import { createFileRoute } from "@tanstack/react-router";
import { Empty, PageHeader } from "@/components/admin/ui";

export const Route = createFileRoute("/admin/categories")({ component: Page });

function Page() {
  return <div><PageHeader title="Kategoriyalar" /><Empty text="Bu bo'lim hali tayyor emas." /></div>;
}
