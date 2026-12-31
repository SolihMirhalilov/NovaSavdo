import { Bell, BellOff, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Card } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import {
  SELLER_ALERT_BOT,
  telegramGroupCommand,
  telegramGroupLink,
  toolsError,
} from "@/lib/sellerTools";
import { tr, trf } from "@/lib/tr";

const useLinked = (sellerId: string) => {
  const [linked, setLinked] = useState<string | null | undefined>(undefined);
  const load = async () => {
    const r = await supabase
      .from("seller_telegram")
      .select("linked_at")
      .eq("seller_id", sellerId)
      .maybeSingle();
    setLinked(r.data?.linked_at ?? null);
  };
  useEffect(() => {
    void load();
  }, [sellerId]);
  return { linked, load };
};

/** «Магазин» page in the cabinet: the shop only sees whether its order group is connected. */
export function TelegramGroupStatus({ sellerId }: { sellerId: string }) {
  const { linked } = useLinked(sellerId);
  if (linked === undefined) return null;
  return (
    <Card className="mt-4 space-y-1 text-sm">
      <div className="flex items-center gap-2 font-semibold">
        <Bell className="h-4 w-4" />
        {tr("Группа заказов в Telegram")}
      </div>
      {linked ? (
        <p>
          {trf(
            "Подключена {date}. Каждый новый заказ приходит в группу с кнопками «Привёз на склад» и «Нет в наличии», а в 21:00 приходит отчёт за день.",
            { date: new Date(linked).toLocaleDateString() },
          )}
        </p>
      ) : (
        <p className="text-muted-foreground">
          {tr(
            "Пока не подключена. Группу для вашего магазина создаёт и подключает администратор Nuqta.",
          )}
        </p>
      )}
    </Card>
  );
}

/** Main admin: connect a Telegram group to a shop. The owner makes the group, adds the bot and sends the command. */
export function TelegramGroupSetup({ sellerId, shopName }: { sellerId: string; shopName: string }) {
  const { linked, load } = useLinked(sellerId);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    const r = await supabase.rpc("seller_telegram_code", { _seller: sellerId });
    setBusy(false);
    if (r.error || !r.data) {
      toast.error(toolsError(r.error?.message ?? ""));
      return;
    }
    setCode(r.data);
  };
  const unlink = async () => {
    if (!confirm(`Отключить группу заказов магазина «${shopName}»?`)) return;
    setBusy(true);
    const r = await supabase.rpc("seller_telegram_unlink", { _seller: sellerId });
    setBusy(false);
    if (r.error) {
      toast.error(toolsError(r.error.message));
      return;
    }
    setCode(null);
    void load();
  };
  const command = code ? telegramGroupCommand(code) : "";
  const link = code ? telegramGroupLink(code) : null;
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        В группу приходит каждый новый заказ магазина: товар, размер, цвет, сумма и имя покупателя,
        без телефона и адреса. Продавец отвечает кнопками «Привёз на склад» или «Нет в наличии», и
        статус меняется на сайте. В 21:00 приходит отчёт за день.
      </p>
      {linked === undefined ? null : linked ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            Группа подключена {new Date(linked).toLocaleDateString()}
          </span>
          <Btn variant="outline" disabled={busy} onClick={() => void start()}>
            Подключить другую группу
          </Btn>
          <Btn variant="ghost" disabled={busy} onClick={() => void unlink()}>
            <BellOff className="h-4 w-4" />
            Отключить
          </Btn>
        </div>
      ) : (
        !code && (
          <Btn disabled={busy} onClick={() => void start()}>
            Подключить группу
          </Btn>
        )
      )}
      {code && (
        <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
          <ol className="list-decimal space-y-1 pl-5">
            <li>Создайте в Telegram группу для «{shopName}» и добавьте туда продавца.</li>
            {link ? (
              <li>
                Откройте{" "}
                <a href={link} target="_blank" rel="noreferrer" className="text-primary underline">
                  ссылку на бота
                </a>{" "}
                и выберите эту группу. Бот добавится и сам подключит её.
              </li>
            ) : (
              <>
                <li>Добавьте бота Nuqta в группу.</li>
                <li>Отправьте в группу команду ниже.</li>
              </>
            )}
          </ol>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-background px-2 py-1.5">
              {command}
            </code>
            <Btn
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(command);
                toast.success("Скопировано");
              }}
              aria-label="Скопировать команду"
            >
              <Copy className="h-4 w-4" />
            </Btn>
          </div>
          <p className="text-xs text-muted-foreground">
            Код работает один раз в течение суток.
            {!SELLER_ALERT_BOT &&
              " Если бот молчит, допишите к /start имя бота: /start@имя_бота и дальше код."}
          </p>
          <button
            type="button"
            className="text-xs text-primary underline"
            onClick={() => void load()}
          >
            Я отправил, проверить
          </button>
        </div>
      )}
    </div>
  );
}
