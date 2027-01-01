import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Empty, ErrorBox, Loading, PageHeader, Select } from "@/components/admin/ui";
import { SupportChat } from "@/components/support/SupportChat";
import { supabase } from "@/integrations/supabase/client";
import { meta } from "@/lib/meta";
import {
  CHAT_POLL_MS,
  SUPPORT_READ_EVENT,
  timeOf,
  usePolling,
  type SupportThread,
} from "@/lib/support";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/support")({
  head: () => meta("Чаты продавцов", "Переписка магазинов с администратором Nuqta"),
  component: Page,
});

type ShopName = { id: string; name: string; status: string };

const STATUS: Record<string, string> = { draft: "ждёт публикации", paused: "скрыт", active: "" };

/** Every shop's conversation with the admin: the list with unread counts and the open chat. */
function Page() {
  const [threads, setThreads] = useState<SupportThread[] | null>(null);
  const [shops, setShops] = useState<ShopName[]>([]);
  const [err, setErr] = useState<unknown>(null);
  const [open, setOpen] = useState<string | null>(null);
  const load = useCallback(async () => {
    const r = await supabase.rpc("admin_support_threads");
    if (r.error) setErr(r.error);
    else {
      setErr(null);
      setThreads(r.data ?? []);
    }
  }, []);
  usePolling(() => void load(), CHAT_POLL_MS);
  useEffect(() => {
    const on = () => void load();
    window.addEventListener(SUPPORT_READ_EVENT, on);
    return () => window.removeEventListener(SUPPORT_READ_EVENT, on);
  }, [load]);
  useEffect(() => {
    void supabase
      .from("sellers")
      .select("id,name,status")
      .order("name")
      .then((r) => setShops((r.data ?? []) as ShopName[]));
  }, []);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("shop");
    if (id) setOpen(id);
  }, []);

  const current = open ? (threads?.find((t) => t.seller_id === open) ?? null) : null;
  const currentName = current?.seller_name ?? shops.find((s) => s.id === open)?.name ?? "";
  const unreadTotal = (threads ?? []).reduce((a, t) => a + t.unread, 0);

  return (
    <div className="flex h-[calc(100dvh-8rem)] flex-col md:h-[calc(100dvh-9rem)]">
      <PageHeader
        title={unreadTotal ? `Чаты продавцов · ${unreadTotal} новых` : "Чаты продавцов"}
        actions={
          <Select
            value=""
            onChange={(e) => e.target.value && setOpen(e.target.value)}
            aria-label="Написать магазину"
          >
            <option value="">Написать магазину…</option>
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        }
      />
      {err ? (
        <ErrorBox error={err} />
      ) : !threads ? (
        <Loading />
      ) : (
        <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[18rem_1fr]">
          <div
            className={cn(
              "min-h-0 overflow-y-auto rounded-2xl border bg-card",
              open && "hidden md:block",
            )}
          >
            {!threads.length ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Сообщений от магазинов пока нет. Когда продавец напишет в «Поддержку» в кабинете,
                чат появится здесь.
              </p>
            ) : (
              <ul className="divide-y">
                {threads.map((t) => (
                  <li key={t.seller_id}>
                    <button
                      type="button"
                      onClick={() => setOpen(t.seller_id)}
                      className={cn(
                        "flex w-full items-start gap-2 px-3 py-3 text-left hover:bg-muted",
                        open === t.seller_id && "bg-muted",
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span
                            className={cn(
                              "truncate text-sm",
                              t.unread ? "font-bold" : "font-medium",
                            )}
                          >
                            {t.seller_name}
                          </span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            {new Date(t.last_at).toLocaleDateString("ru-RU", {
                              timeZone: "Asia/Tashkent",
                              day: "2-digit",
                              month: "2-digit",
                            })}{" "}
                            {timeOf(t.last_at)}
                          </span>
                        </div>
                        <div className="truncate text-xs text-muted-foreground">
                          {t.last_from_admin ? "Вы: " : ""}
                          {t.last_body}
                        </div>
                        {STATUS[t.seller_status] && (
                          <div className="text-[11px] text-amber-600 dark:text-amber-400">
                            {STATUS[t.seller_status]}
                          </div>
                        )}
                      </div>
                      {t.unread > 0 && (
                        <span className="mt-0.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">
                          {t.unread}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className={cn("flex min-h-0 flex-col", !open && "hidden md:flex")}>
            {!open ? (
              <Empty text="Выберите чат слева или начните новый кнопкой «Написать магазину»." />
            ) : (
              <>
                <div className="mb-2 flex items-center gap-2">
                  <button
                    type="button"
                    className="-ml-2 grid h-10 w-10 place-items-center rounded-lg hover:bg-muted md:hidden"
                    onClick={() => setOpen(null)}
                    aria-label="Назад к чатам"
                  >
                    <ArrowLeft className="h-5 w-5" />
                  </button>
                  <h2 className="truncate font-semibold">{currentName}</h2>
                </div>
                <SupportChat
                  key={open}
                  sellerId={open}
                  asAdmin
                  otherName={currentName}
                  emptyText="Сообщений пока нет. Напишите магазину первым."
                  className="min-h-[20rem] flex-1"
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
