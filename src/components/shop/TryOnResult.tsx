import { Link, useLocation } from "@tanstack/react-router";
import { Download, RefreshCw, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TryOnShimmer } from "@/components/shop/TryOnShimmer";
import { TRYON_ERRORS, clearTryOn, markTryOnSeen, useTryOnJob } from "@/lib/tryOnJob";
import { tr } from "@/lib/tr";

/** Where the try-on picture appears on the look page: the shimmering placeholder first, then the picture. */
export function TryOnResult({ onRetry }: { onRetry: () => void }) {
  const job = useTryOnJob();
  const ref = useRef<HTMLDivElement>(null);

  // When the picture arrives, the dots stay on top for a moment and dissolve into it.
  const [dissolving, setDissolving] = useState(false);
  const wasRunning = useRef(false);
  useEffect(() => {
    if (job.status === "running") wasRunning.current = true;
    if (job.status === "done" && wasRunning.current) {
      wasRunning.current = false;
      setDissolving(true);
      const timer = setTimeout(() => setDissolving(false), 1000);
      return () => clearTimeout(timer);
    }
    if (job.status !== "done") wasRunning.current = job.status === "running";
    return undefined;
  }, [job.status]);
  useEffect(() => {
    if (job.status === "done" && !job.seen) markTryOnSeen();
  }, [job]);

  if (job.status === "idle") return null;
  // The box follows the picture's own shape, so a full-length photo is never cut at the feet.
  const ratio = Math.min(1.25, Math.max(0.45, job.aspect));

  return (
    <div ref={ref} id="try-on" className="mx-auto w-full max-w-[340px] scroll-mt-40 space-y-2">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Sparkles className="h-4 w-4 text-primary" />
          {job.subject === "mannequin" ? tr("Образ на манекене") : tr("Ваша примерка")}
        </p>
        {job.status !== "running" && (
          <button
            type="button"
            onClick={clearTryOn}
            className="rounded-full p-1 text-muted-foreground hover:bg-muted"
            aria-label={tr("Убрать")}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <div
        className="relative w-full overflow-hidden rounded-3xl border bg-muted"
        style={{ aspectRatio: String(ratio) }}
      >
        {job.status === "running" && (
          <TryOnShimmer
            className="absolute inset-0"
            label={
              job.subject === "mannequin"
                ? tr("Надеваем образ на манекен…")
                : tr("Создаём вашу примерку…")
            }
          />
        )}
        {job.status === "done" && (
          <img
            src={job.image}
            alt={job.subject === "mannequin" ? tr("Манекен в этом образе") : tr("Вы в этом образе")}
            className="tryon-reveal absolute inset-0 h-full w-full object-contain"
          />
        )}
        {job.status === "done" && dissolving && (
          <TryOnShimmer className="tryon-dissolve absolute inset-0" />
        )}
        {job.status === "error" && (
          <div className="absolute inset-0 grid place-items-center p-5 text-center text-sm">
            <div className="space-y-3">
              <p>
                {tr(
                  TRYON_ERRORS[job.error] ??
                    job.subject === "mannequin"
                      ? "Не получилось надеть образ на манекен. Попробуйте ещё раз."
                      : "Не получилось примерить. Попробуйте другое фото или ещё раз.",
                )}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {tr("Попробовать ещё раз")}
              </button>
            </div>
          </div>
        )}
      </div>
      {job.status === "done" && (
        <>
          {job.subject === "person" && !job.faceKept && (
            <p className="rounded-xl bg-muted p-2 text-xs">
              {tr(
                "Не получилось найти лицо на фото, поэтому ИИ мог его изменить. Попробуйте фото, где лицо видно чётче и крупнее.",
              )}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {tr(
              "Это картинка от ИИ: посадка и оттенки могут немного отличаться от настоящих вещей.",
            )}
          </p>
          <div className="flex gap-2">
            <a
              href={job.image}
              download="nuqta-obraz.jpg"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
            >
              <Download className="h-4 w-4" />
              {tr("Сохранить")}
            </a>
            <button
              type="button"
              onClick={onRetry}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold"
            >
              <RefreshCw className="h-4 w-4" />
              {job.subject === "mannequin" ? tr("На себе или ещё раз") : tr("Другое фото")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/** On other pages: a small badge that shows the try-on is still being made, then that it's ready. */
export function TryOnBadge() {
  const job = useTryOnJob();
  const { pathname } = useLocation();
  if (pathname.startsWith("/create-your-look")) return null;
  if (job.status !== "running" && !(job.status === "done" && !job.seen)) return null;
  return (
    <Link
      to="/create-your-look"
      hash="try-on"
      className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full border bg-background/95 py-1.5 pl-1.5 pr-3.5 text-xs font-semibold shadow-lg backdrop-blur md:bottom-6"
    >
      {job.status === "running" ? (
        <TryOnShimmer className="h-8 w-8 rounded-full" />
      ) : (
        <img src={job.image} alt="" className="h-8 w-8 rounded-full object-cover" />
      )}
      {job.status === "running" ? tr("Примерка готовится…") : tr("Примерка готова")}
    </Link>
  );
}
