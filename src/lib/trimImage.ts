export interface TrimmedImage {
  src: string;
  aspect: number;
}
const trimCache = new Map<string, Promise<TrimmedImage | null>>();

/**
 * Cut-out PNGs often come with a wide transparent margin, which makes a piece look
 * tiny and far from its neighbours. This crops the margin away in the browser and
 * gives back the cropped picture and its width ÷ height. Null when it can't (the
 * picture has no transparency, or its server doesn't allow reading it).
 */
export function trimTransparent(url: string): Promise<TrimmedImage | null> {
  let pending = trimCache.get(url);
  if (!pending) {
    pending = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onerror = () => resolve(null);
      img.onload = () => {
        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) return resolve(null);
          const scan = Math.min(1, 400 / Math.max(w, h));
          const sw = Math.max(1, Math.round(w * scan));
          const sh = Math.max(1, Math.round(h * scan));
          const probe = document.createElement("canvas");
          probe.width = sw;
          probe.height = sh;
          const ctx = probe.getContext("2d", { willReadFrequently: true });
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, sw, sh);
          const data = ctx.getImageData(0, 0, sw, sh).data;
          let minX = sw,
            minY = sh,
            maxX = -1,
            maxY = -1;
          for (let y = 0; y < sh; y++) {
            for (let x = 0; x < sw; x++) {
              if (data[(y * sw + x) * 4 + 3]! > 24) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX < 0) return resolve(null);
          const cx = Math.max(0, Math.floor(minX / scan) - 2);
          const cy = Math.max(0, Math.floor(minY / scan) - 2);
          const cw = Math.min(w - cx, Math.ceil((maxX + 1) / scan) + 2 - cx);
          const ch = Math.min(h - cy, Math.ceil((maxY + 1) / scan) + 2 - cy);
          if (cw >= w * 0.97 && ch >= h * 0.97) return resolve({ src: url, aspect: w / h });
          const out = document.createElement("canvas");
          const outScale = Math.min(1, 900 / Math.max(cw, ch));
          out.width = Math.max(1, Math.round(cw * outScale));
          out.height = Math.max(1, Math.round(ch * outScale));
          out.getContext("2d")!.drawImage(img, cx, cy, cw, ch, 0, 0, out.width, out.height);
          out.toBlob(
            (blob) => resolve(blob ? { src: URL.createObjectURL(blob), aspect: cw / ch } : null),
            "image/png",
          );
        } catch {
          resolve(null);
        }
      };
      img.src = url;
    });
    trimCache.set(url, pending);
  }
  return pending;
}
