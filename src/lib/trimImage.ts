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
          // A picture with no transparent corner is an ordinary photo, not a cut-out: leave it as it is.
          if (cw >= w * 0.97 && ch >= h * 0.97 && data[3]! > 250)
            return resolve({ src: url, aspect: w / h });
          const out = document.createElement("canvas");
          const outScale = Math.min(1, 900 / Math.max(cw, ch));
          out.width = Math.max(1, Math.round(cw * outScale));
          out.height = Math.max(1, Math.round(ch * outScale));
          const outCtx = out.getContext("2d", { willReadFrequently: true })!;
          outCtx.drawImage(img, cx, cy, cw, ch, 0, 0, out.width, out.height);
          const pixels = outCtx.getImageData(0, 0, out.width, out.height);
          cleanCutout(pixels.data, out.width, out.height);
          outCtx.putImageData(pixels, 0, 0);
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

/**
 * Tidies a cut-out in place (RGBA pixels, row by row):
 * - drops small specks that came loose from the background removal (pieces under 0.6% of the
 *   picture's area that stand apart from the main piece), so no stray scraps float next to it;
 * - shaves one pixel off the outline and softens it, which takes away the light rim left by the
 *   old background and the stair-step look of a hard-cut edge.
 */
export function cleanCutout(data: Uint8ClampedArray, w: number, h: number): void {
  const n = w * h;
  const solid = new Uint8Array(n);
  let area = 0;
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3]! > 100) {
      solid[i] = 1;
      area++;
    }
  }
  if (!area) return;

  // 1. Small loose pieces.
  const label = new Int32Array(n);
  const sizes: number[] = [0];
  const stack: number[] = [];
  for (let start = 0; start < n; start++) {
    if (!solid[start] || label[start]) continue;
    const id = sizes.length;
    let size = 0;
    label[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop()!;
      size++;
      const x = p % w;
      const neighbours = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const q of neighbours) {
        if (q >= 0 && q < n && solid[q] && !label[q]) {
          label[q] = id;
          stack.push(q);
        }
      }
    }
    sizes.push(size);
  }
  const minPiece = Math.max(12, area * 0.006);
  const drop = sizes.map((size) => size < minPiece);
  for (let i = 0; i < n; i++) {
    if (label[i] && drop[label[i]!]) data[i * 4 + 3] = 0;
  }

  // 2. Shave and soften the outline.
  const alpha = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) alpha[i] = data[i * 4 + 3]!;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]!);
  const eroded = new Uint8ClampedArray(n);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x]!;
      eroded[y * w + x] = a
        ? Math.min(a, at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1))
        : 0;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const e = eroded[i]!;
      let min = 255,
        max = 0,
        sum = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx,
            yy = y + dy;
          const v = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : eroded[yy * w + xx]!;
          sum += v;
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
      // Only the outline is softened; the inside of the piece stays sharp.
      data[i * 4 + 3] = max - min > 60 ? Math.min(e, Math.round(sum / 9)) : e;
    }
  }
}
