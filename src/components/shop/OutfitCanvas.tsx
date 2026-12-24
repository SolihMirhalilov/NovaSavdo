import { useEffect, useRef, useState } from "react";
import { hasOutfitPng, outfitFlatLayout, outfitImage } from "@/lib/outfit";
import { trimTransparent, type TrimmedImage } from "@/lib/trimImage";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface OutfitCanvasItem {
  product: Product;
  color?: string;
}

/**
 * The look laid out as one flat-lay, the same way the builder shows it: outerwear and top on the
 * left, trousers under them, shoes at the bottom, bag and accessories at the side. Fills its parent,
 * so the parent decides the size.
 */
export function OutfitCanvas({
  items,
  className,
  animateIn = false,
}: {
  items: OutfitCanvasItem[];
  className?: string;
  /** Each piece fades and pops in when it is added (the About page's look demo). */
  animateIn?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [canvasAspect, setCanvasAspect] = useState(0.9);
  const [aspects, setAspects] = useState<Record<string, number>>({});
  const [trims, setTrims] = useState<Record<string, TrimmedImage>>({});

  // Crop the transparent margin off each cut-out PNG once, so pieces sit close together.
  const pngUrls = items
    .filter((item) => hasOutfitPng(item.product, item.color))
    .map((item) => outfitImage(item.product, item.color));
  const pngKey = pngUrls.join("|");
  useEffect(() => {
    let cancelled = false;
    pngUrls
      .filter((url) => !trims[url])
      .forEach((url) => {
        void trimTransparent(url).then((result) => {
          if (!cancelled && result)
            setTrims((current) => (current[url] ? current : { ...current, [url]: result }));
        });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pngKey]);

  // The layout needs the canvas' width ÷ height (it changes between phone and desktop).
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof ResizeObserver === "undefined") return;
    const update = () => {
      if (node.clientWidth && node.clientHeight)
        setCanvasAspect(node.clientWidth / node.clientHeight);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const pieces = items.map(({ product, color }) => {
    const original = outfitImage(product, color);
    const png = hasOutfitPng(product, color);
    return { product, png, original, trimmed: png ? trims[original] : undefined };
  });
  const boxes = outfitFlatLayout(
    pieces.map((piece) => piece.product),
    pieces.map((piece) => piece.trimmed?.aspect ?? aspects[piece.original]),
    canvasAspect,
  );

  return (
    <div ref={ref} className={cn("relative h-full w-full", className)}>
      {pieces.map(({ product, png, original, trimmed }, index) => {
        const box = boxes[index]!;
        // A catalog photo (no cut-out PNG yet) keeps its white background; multiply
        // blends that white into the canvas so it doesn't show as a box.
        return (
          <img
            key={product.id}
            src={trimmed?.src ?? original}
            alt={product.name}
            onLoad={(event) => {
              const img = event.currentTarget;
              if (!trimmed && img.naturalWidth && img.naturalHeight && !aspects[original]) {
                setAspects((current) => ({
                  ...current,
                  [original]: img.naturalWidth / img.naturalHeight,
                }));
              }
            }}
            className={`absolute object-contain transition-all duration-200 ${png ? "drop-shadow-md" : "mix-blend-multiply"} ${animateIn ? "motion-safe:animate-nuqta-pop" : ""}`}
            style={{
              left: `${box.left}%`,
              top: `${box.top}%`,
              width: `${box.width}%`,
              height: `${box.height}%`,
              zIndex: box.zIndex,
              objectPosition: box.align,
            }}
          />
        );
      })}
    </div>
  );
}
