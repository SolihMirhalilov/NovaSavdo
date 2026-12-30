import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { buyerTelegramEnabled, fetchOrderTelegramCode, orderStartLink } from "@/lib/buyerTelegram";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/utils";

/** «Получать этапы в Telegram»: opens the bot with a one-time code for this order. Hidden until the bot is named. */
export function OrderTelegramButton({
  orderId,
  phone,
  className,
}: {
  orderId: string;
  phone: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  if (!buyerTelegramEnabled() || !orderId || !phone) return null;
  const open = async () => {
    setBusy(true);
    try {
      const code = await fetchOrderTelegramCode(orderId, phone);
      const link = code ? orderStartLink(code) : null;
      if (!link) {
        toast.error(tr("Не получилось подключить Telegram. Попробуйте ещё раз чуть позже."));
        return;
      }
      window.location.href = link;
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void open()}
      className={cn(
        "inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60",
        className,
      )}
    >
      <Send className="h-4 w-4" />
      {busy ? tr("Открываем Telegram…") : tr("Получать этапы в Telegram")}
    </button>
  );
}
