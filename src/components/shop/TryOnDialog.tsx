import { Camera, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { flatSlot, isBag, isLayer, outfitImage } from "@/lib/outfit";
import { packItems, type TryOnConfig, type TryOnKind } from "@/lib/tryOn";
import { preloadFaceDetector } from "@/lib/tryOnBrowser";
import { startTryOn, useTryOnJob } from "@/lib/tryOnJob";
import { tr, trf } from "@/lib/tr";
import type { Product } from "@/lib/types";

export interface TryOnPiece {
  product: Product;
  color?: string;
}

function kindOf(product: Product): TryOnKind | null {
  const slot = flatSlot(product);
  if (slot === "upper") return isLayer(product) ? "outer" : "top";
  if (slot === "side") return isBag(product) ? "bag" : null; // other accessories are left out of the photo
  return slot;
}

let configPromise: Promise<TryOnConfig> | undefined;
function loadConfig(): Promise<TryOnConfig> {
  configPromise ??= fetch("/api/try-on")
    .then((r) =>
      r.ok ? (r.json() as Promise<TryOnConfig>) : Promise.reject(new Error(String(r.status))),
    )
    .catch(() => {
      configPromise = undefined;
      return { enabled: false, provider: null, maxSide: 0, maxItems: 0 };
    });
  return configPromise;
}

/** "Try it on yourself": the shopper uploads a photo and sees the look's clothes on it, with their own face kept. */
export function TryOnDialog({
  open,
  onOpenChange,
  pieces,
  onStarted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pieces: TryOnPiece[];
  onStarted?: () => void;
}) {
  const [config, setConfig] = useState<TryOnConfig | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const job = useTryOnJob();
  const busy = job.status === "running";
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    void loadConfig().then(setConfig);
    preloadFaceDetector();
  }, [open]);

  const wearable = pieces.flatMap((piece) => {
    const kind = kindOf(piece.product);
    return kind ? [{ ...piece, kind }] : [];
  });
  const slots = config
    ? packItems(wearable, config.maxItems)
    : wearable.map((w) => ({ items: [w], layout: "column" as const }));
  const used = slots.flatMap((slot) => slot.items);
  const left = pieces.filter((piece) => !used.some((u) => u.product.id === piece.product.id));

  const reset = () => {
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  // The try-on runs in the background: the window closes at once and the picture appears on the page.
  const run = () => {
    if (!config?.enabled || !file || !used.length) return;
    void startTryOn(
      file,
      slots.map((slot) => ({
        layout: slot.layout,
        garments: slot.items.map((piece) => ({
          kind: piece.kind,
          name: piece.product.name,
          src: outfitImage(piece.product, piece.color),
        })),
      })),
      config,
    );
    reset();
    onOpenChange(false);
    onStarted?.();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            {tr("Примерить на себе")}
          </DialogTitle>
          <DialogDescription>
            {tr("Загрузите своё фото, и ИИ покажет на вас вещи из образа. Лицо остаётся вашим.")}
          </DialogDescription>
        </DialogHeader>

        {config && !config.enabled ? (
          <p className="rounded-xl bg-muted p-3 text-sm">{tr("Примерка сейчас недоступна.")}</p>
        ) : (
          <div className="space-y-3">
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              <li>{tr("Фото в полный рост, чтобы были видны ноги, лицом к камере")}</li>
              <li>{tr("Хороший свет, вы одни в кадре")}</li>
              <li>{tr("Облегающая одежда на фото даёт лучший результат")}</li>
            </ul>
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <Button variant="outline" className="w-full" onClick={() => inputRef.current?.click()}>
              <Camera className="mr-2 h-4 w-4" />
              {file ? file.name : tr("Выбрать фото")}
            </Button>
            {left.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {trf("Не войдут в примерку: {list}", {
                  list: left.map((p) => `«${p.product.name}»`).join(", "),
                })}
              </p>
            )}
            <label className="flex items-start gap-2 text-xs">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>
                {tr(
                  "Я согласен, что фото отправится в ИИ-сервис только для этой примерки. Мы его не сохраняем.",
                )}
              </span>
            </label>
            {busy && (
              <p className="rounded-xl bg-muted p-2 text-xs">
                {tr("Прошлая примерка ещё готовится. Новая заменит её.")}
              </p>
            )}
            <Button
              className="w-full"
              onClick={run}
              disabled={!config?.enabled || !file || !agreed || !used.length}
            >
              <Sparkles className="mr-2 h-4 w-4" />
              {tr("Примерить")}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              {tr(
                "Ждать не нужно: картинка появится под образом, а вы пока можете смотреть товары.",
              )}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
