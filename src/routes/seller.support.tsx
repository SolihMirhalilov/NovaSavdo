import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/admin/ui";
import { SupportChat } from "@/components/support/SupportChat";
import { useCurrentSeller } from "@/lib/sellers";
import { tr } from "@/lib/tr";

export const Route = createFileRoute("/seller/support")({ component: Page });

/** The shop's chat with the Nuqta admin. */
function Page() {
  const { seller } = useCurrentSeller();
  return (
    <div className="flex h-[calc(100dvh-10rem)] max-w-3xl flex-col md:h-[calc(100dvh-9rem)]">
      <PageHeader title={tr("Поддержка")} />
      <p className="-mt-2 mb-3 hidden text-sm text-muted-foreground sm:block">
        {tr(
          "Напишите администратору Nuqta: вопрос по магазину, заказу, выплате или публикации. Ответ придёт сюда.",
        )}
      </p>
      <SupportChat
        sellerId={seller.id}
        asAdmin={false}
        otherName="Nuqta"
        emptyText={tr("Сообщений пока нет. Задайте вопрос, и администратор ответит здесь.")}
        className="min-h-[18rem] flex-1"
      />
    </div>
  );
}
