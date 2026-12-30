import { Bell, BellOff, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Btn, Card } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { telegramStartLink, toolsError } from "@/lib/sellerTools";

/** «Магазин» page: connect the shop's Telegram chat for new-order alerts. */
export function TelegramAlerts({ sellerId }: { sellerId: string }) {
  const [linked, setLinked] = useState<string | null | undefined>(undefined);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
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
    if (!confirm("Отключить уведомления о заказах в Telegram?")) return;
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
  const command = code ? `/start seller_${code}` : "";
  const link = code ? telegramStartLink(code) : null;
  return (
    <Card className="mt-4 space-y-3 text-sm">
      <div className="flex items-center gap-2 font-semibold">
        <Bell className="h-4 w-4" />
        Уведомления о заказах в Telegram
      </div>
      <p className="text-muted-foreground">
        Когда покупатель закажет ваш товар, бот Nuqta сразу напишет вам: что заказали, размер и
        цвет. У вас 24 часа, чтобы привезти вещь на склад Nuqta.
      </p>
      {linked === undefined ? null : linked ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            Подключено {new Date(linked).toLocaleDateString()}
          </span>
          <Btn variant="outline" disabled={busy} onClick={() => void start()}>
            Подключить другой чат
          </Btn>
          <Btn variant="ghost" disabled={busy} onClick={() => void unlink()}>
            <BellOff className="h-4 w-4" />
            Отключить
          </Btn>
        </div>
      ) : (
        !code && (
          <Btn disabled={busy} onClick={() => void start()}>
            Подключить Telegram
          </Btn>
        )
      )}
      {code && (
        <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
          {link ? (
            <>
              <p>
                Откройте ссылку в Telegram и нажмите «Старт». Ссылка работает один раз в течение
                суток.
              </p>
              <a href={link} target="_blank" rel="noreferrer" className="inline-block">
                <Btn>Открыть бота</Btn>
              </a>
            </>
          ) : (
            <p>
              Отправьте боту Nuqta эту команду. Она работает один раз в течение суток. Уведомления
              придут в тот чат, откуда вы её отправите.
            </p>
          )}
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
          <button
            type="button"
            className="text-xs text-primary underline"
            onClick={() => void load()}
          >
            Я отправил, проверить
          </button>
        </div>
      )}
    </Card>
  );
}
