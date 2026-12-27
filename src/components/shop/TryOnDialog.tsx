import { Camera, Download, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { flatSlot, isLayer, outfitImage } from "@/lib/outfit";
import { pickItems, type TryOnConfig, type TryOnItem, type TryOnKind } from "@/lib/tryOn";
import { garmentToDataUrl, keepOwnFace, photoToDataUrl, preloadFaceDetector } from "@/lib/tryOnBrowser";
import { tr, trf } from "@/lib/tr";
import type { Product } from "@/lib/types";

export interface TryOnPiece {
  product: Product;
  color?: string;
}

function kindOf(product: Product): TryOnKind | null {
  const slot = flatSlot(product);
  if (slot === "upper") return isLayer(product) ? "outer" : "top";
  if (slot === "side") return null; // bags and accessories are left out of the photo
  return slot;
}

let configPromise: Promise<TryOnConfig> | undefined;
function loadConfig(): Promise<TryOnConfig> {
  configPromise ??= fetch("/api/try-on")
    .then((r) => (r.ok ? (r.json() as Promise<TryOnConfig>) : Promise.reject(new Error(String(r.status)))))
    .catch(() => {
      configPromise = undefined;
      return { enabled: false, provider: null, maxSide: 0, maxItems: 0 };
    });
  return configPromise;
}

const ERRORS: Record<string, string> = {
  rate_limited: "Слишком много примерок подряд. Попробуйте через 10 минут.",
  too_big: "Фото слишком большое. Попробуйте другое.",
  disabled: "Примерка сейчас недоступна.",
};

/** "Try it on yourself": the shopper uploads a photo and sees the look's clothes on it, with their own face kept. */
export function TryOnDialog({ open, onOpenChange, pieces }: { open: boolean; onOpenChange: (open: boolean) => void; pieces: TryOnPiece[] }) {
  const [config, setConfig] = useState<TryOnConfig | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [faceKept, setFaceKept] = useState(true);
  const [step, setStep] = useState("");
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
  const used = config ? pickItems(wearable, config.maxItems) : wearable;
  const left = pieces.filter((piece) => !used.some((u) => u.product.id === piece.product.id));

  const reset = () => {
    setResult(null);
    setError(null);
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const run = async () => {
    if (!config?.enabled || !file || !used.length) return;
    setBusy(true);
    setError(null);
    try {
      setStep(tr("Готовим фото…"));
      // A small copy goes to the AI; a sharper one stays in the browser for putting the face back.
      const [person, sharp] = await Promise.all([photoToDataUrl(file, config.maxSide), photoToDataUrl(file, 1600)]);
      const shape = await new Promise<number>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img.naturalWidth / Math.max(1, img.naturalHeight));
        img.onerror = () => resolve(0.75);
        img.src = person;
      });
      const items: TryOnItem[] = await Promise.all(
        used.map(async (piece) => ({ kind: piece.kind, name: piece.product.name, image: await garmentToDataUrl(outfitImage(piece.product, piece.color), config.maxSide) })),
      );
      setStep(tr("ИИ одевает вас в образ…"));
      const response = await fetch("/api/try-on", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ person, items, aspect: shape }) });
      const data = (await response.json().catch(() => ({}))) as { image?: string; error?: string };
      if (!response.ok || !data.image) throw new Error(data.error || "ai_failed");
      setStep(tr("Возвращаем ваше лицо…"));
      const { image, kept } = await keepOwnFace(sharp, data.image);
      setFaceKept(kept);
      setResult(image);
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(tr(ERRORS[code] ?? "Не получилось примерить. Попробуйте другое фото или ещё раз."));
    } finally {
      setStep("");
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { onOpenChange(next); if (!next) reset(); } }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5" />{tr("Примерить на себе")}</DialogTitle>
          <DialogDescription>{tr("Загрузите своё фото, и ИИ покажет на вас вещи из образа. Лицо остаётся вашим.")}</DialogDescription>
        </DialogHeader>

        {config && !config.enabled ? (
          <p className="rounded-xl bg-muted p-3 text-sm">{tr("Примерка сейчас недоступна.")}</p>
        ) : result ? (
          <div className="space-y-3">
            <img src={result} alt={tr("Вы в этом образе")} className="w-full rounded-2xl border" />
            {!faceKept && (
              <p className="rounded-xl bg-muted p-2 text-xs">{tr("Не получилось найти лицо на фото, поэтому ИИ мог его изменить. Попробуйте фото, где лицо видно чётче и крупнее.")}</p>
            )}
            <p className="text-xs text-muted-foreground">{tr("Это картинка от ИИ: посадка и оттенки могут немного отличаться от настоящих вещей.")}</p>
            <div className="flex gap-2">
              <Button asChild variant="outline" className="flex-1"><a href={result} download="nuqta-obraz.jpg"><Download className="mr-2 h-4 w-4" />{tr("Сохранить")}</a></Button>
              <Button variant="outline" className="flex-1" onClick={reset}><RefreshCw className="mr-2 h-4 w-4" />{tr("Другое фото")}</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              <li>{tr("Фото в полный рост, лицом к камере")}</li>
              <li>{tr("Хороший свет, вы одни в кадре")}</li>
              <li>{tr("Облегающая одежда на фото даёт лучший результат")}</li>
            </ul>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <Button variant="outline" className="w-full" onClick={() => inputRef.current?.click()} disabled={busy}>
              <Camera className="mr-2 h-4 w-4" />{file ? file.name : tr("Выбрать фото")}
            </Button>
            {left.length > 0 && (
              <p className="text-xs text-muted-foreground">{trf("Не войдут в примерку: {list}", { list: left.map((p) => `«${p.product.name}»`).join(", ") })}</p>
            )}
            <label className="flex items-start gap-2 text-xs">
              <input type="checkbox" className="mt-0.5" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} disabled={busy} />
              <span>{tr("Я согласен, что фото отправится в ИИ-сервис только для этой примерки. Мы его не сохраняем.")}</span>
            </label>
            {error && <p className="rounded-xl bg-destructive/10 p-2 text-xs text-destructive">{error}</p>}
            <Button className="w-full" onClick={() => void run()} disabled={!config?.enabled || !file || !agreed || busy || !used.length}>
              {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{step || tr("Примеряем…")}</> : <><Sparkles className="mr-2 h-4 w-4" />{tr("Примерить")}</>}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
