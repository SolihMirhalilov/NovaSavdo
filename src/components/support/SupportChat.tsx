import type React from "react";
import { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Send } from "lucide-react";
import { toast } from "sonner";
import { ErrorBox, Loading } from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { financeError } from "@/lib/sellerFinance";
import { groupByDay, timeOf, useSupportChat } from "@/lib/support";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/utils";

/**
 * The conversation between one shop and Nuqta. The seller's side (asAdmin false) shows the admin's
 * answers on the left; the admin's side shows the shop's messages on the left.
 */
export function SupportChat({
  sellerId,
  asAdmin,
  otherName,
  emptyText,
  className,
}: {
  sellerId: string;
  asAdmin: boolean;
  otherName: string;
  emptyText: string;
  className?: string;
}) {
  const { messages, error, reload } = useSupportChat(sellerId, asAdmin);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const count = messages?.length ?? 0;
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    const r = asAdmin
      ? await supabase.rpc("admin_support_send", { _seller: sellerId, _body: body })
      : await supabase.rpc("seller_support_send", { _seller: sellerId, _body: body });
    setBusy(false);
    if (r.error) {
      toast.error(tr(financeError(r.error.message)));
      return;
    }
    setText("");
    await reload();
  };

  return (
    <div className={cn("flex min-h-0 flex-col rounded-2xl border bg-card", className)}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
        {error ? (
          <ErrorBox error={error} />
        ) : !messages ? (
          <Loading />
        ) : !messages.length ? (
          <p className="py-10 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <div className="space-y-4">
            {groupByDay(messages).map((g) => (
              <div key={g.day} className="space-y-2">
                <div className="text-center text-[11px] text-muted-foreground">{g.day}</div>
                {g.items.map((m) => {
                  const mine = m.from_admin === asAdmin;
                  return (
                    <div key={m.id} className={cn("flex", mine ? "justify-end" : "justify-start")}>
                      <div
                        className={cn(
                          "max-w-[85%] rounded-2xl px-3 py-2 text-sm sm:max-w-[70%]",
                          mine
                            ? "rounded-br-md bg-primary text-primary-foreground"
                            : "rounded-bl-md bg-muted",
                        )}
                      >
                        {!mine && (
                          <div className="mb-0.5 text-xs font-semibold text-primary">
                            {otherName}
                          </div>
                        )}
                        <div className="whitespace-pre-wrap break-words">{m.body}</div>
                        <div
                          className={cn(
                            "mt-0.5 flex items-center justify-end gap-1 text-[10px]",
                            mine ? "text-primary-foreground/75" : "text-muted-foreground",
                          )}
                        >
                          {timeOf(m.created_at)}
                          {mine &&
                            (m.read_at ? (
                              <CheckCheck className="h-3 w-3" aria-label={tr("Прочитано")} />
                            ) : (
                              <Check className="h-3 w-3" aria-label={tr("Отправлено")} />
                            ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
            <div ref={bottom} />
          </div>
        )}
      </div>
      <form onSubmit={(e) => void send(e)} className="flex items-end gap-2 border-t p-2 sm:p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={tr("Напишите сообщение…")}
          aria-label={tr("Сообщение")}
          className="max-h-40 min-h-10 flex-1 resize-none rounded-xl border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40"
        />
        <button
          type="submit"
          disabled={busy || !text.trim()}
          aria-label={tr("Отправить")}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
