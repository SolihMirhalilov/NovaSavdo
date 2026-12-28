import { faceSwapBoxes, type Box } from "./tryOn";

/** Browser-only helpers for the AI try-on: shrinking images and putting the shopper's own face back. */

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image failed to load: ${src.slice(0, 60)}`));
    img.src = src;
  });
}

function drawScaled(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxSide: number,
  background?: string,
): HTMLCanvasElement {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d")!;
  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The shopper's photo, turned the right way up and shrunk, as a JPEG data: URL. */
export async function photoToDataUrl(file: File, maxSide: number): Promise<string> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      const canvas = drawScaled(bitmap, bitmap.width, bitmap.height, maxSide, "#fff");
      bitmap.close();
      return canvas.toDataURL("image/jpeg", 0.9);
    } catch {
      // fall through to <img>
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return drawScaled(img, img.naturalWidth, img.naturalHeight, maxSide, "#fff").toDataURL(
      "image/jpeg",
      0.9,
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A product's cut-out PNG on a white background, shrunk, as a JPEG data: URL (models read white better than transparency). */
export async function garmentToDataUrl(src: string, maxSide: number): Promise<string> {
  const img = await loadImage(src);
  return drawScaled(img, img.naturalWidth, img.naturalHeight, maxSide, "#fff").toDataURL(
    "image/jpeg",
    0.92,
  );
}

/**
 * Two or three clothing pictures drawn as one, so the free model (four pictures at most) still sees
 * the whole look: "column" stacks them (trousers above shoes), "row" puts them side by side.
 */
export async function garmentsToDataUrl(
  srcs: string[],
  layout: "row" | "column",
  maxSide: number,
): Promise<string> {
  if (srcs.length === 1) return garmentToDataUrl(srcs[0]!, maxSide);
  const imgs = await Promise.all(srcs.map(loadImage));
  const gap = 0.04;
  // Lay the pictures out at a common height (row) or width (column), then shrink the sheet to fit.
  const sizes = imgs.map((img) =>
    layout === "row"
      ? { w: (img.naturalWidth / img.naturalHeight) * 1000, h: 1000 }
      : { w: 1000, h: (img.naturalHeight / img.naturalWidth) * 1000 },
  );
  const along = (z: { w: number; h: number }) => (layout === "row" ? z.w : z.h);
  const total = sizes.reduce((sum, z) => sum + along(z), 0) * (1 + gap * (imgs.length - 1));
  const sheetW = layout === "row" ? total : 1000;
  const sheetH = layout === "row" ? 1000 : total;
  const scale = Math.min(1, maxSide / Math.max(sheetW, sheetH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(sheetW * scale));
  canvas.height = Math.max(1, Math.round(sheetH * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let at = 0;
  imgs.forEach((img, i) => {
    const z = sizes[i]!;
    const x = layout === "row" ? at : 0;
    const y = layout === "row" ? 0 : at;
    ctx.drawImage(img, x * scale, y * scale, z.w * scale, z.h * scale);
    at += along(z) * (1 + gap);
  });
  return canvas.toDataURL("image/jpeg", 0.92);
}

type Detector = {
  detect: (image: HTMLImageElement | HTMLCanvasElement) => {
    detections: {
      boundingBox?: { originX: number; originY: number; width: number; height: number };
      categories?: { score: number }[];
    }[];
  };
};
let detectorPromise: Promise<Detector | null> | undefined;

// MediaPipe's small face detector runs in the shopper's browser; the photo never leaves it for this step.
function faceDetector(): Promise<Detector | null> {
  detectorPromise ??= (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const files = await vision.FilesetResolver.forVisionTasks("/mediapipe");
      return (await vision.FaceDetector.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: "/mediapipe/blaze_face_short_range.tflite",
        },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.35,
      })) as unknown as Detector;
    } catch (error) {
      console.warn("face detector unavailable", error);
      return null;
    }
  })();
  return detectorPromise;
}

/** Starts loading the face finder early (when the try-on window opens), so it's ready when the AI answers. */
export function preloadFaceDetector(): void {
  void faceDetector();
}

type Source = HTMLImageElement | HTMLCanvasElement;
const sizeOf = (img: Source) =>
  img instanceof HTMLImageElement
    ? { w: img.naturalWidth, h: img.naturalHeight }
    : { w: img.width, h: img.height };

function biggestIn(detector: Detector, image: Source): Box | null {
  const faces = detector
    .detect(image)
    .detections.map((d) => d.boundingBox)
    .filter((b): b is NonNullable<typeof b> => Boolean(b && b.width > 0));
  if (!faces.length) return null;
  const box = faces.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
  return { x: box.originX, y: box.originY, width: box.width, height: box.height };
}

/**
 * The face in a photo. The browser's face finder is made for selfies and misses the small face in a
 * full-length photo, so when the whole picture finds nothing it looks again in enlarged pieces of the
 * upper part, where a standing person's head is.
 */
function findFace(detector: Detector, image: Source): Box | null {
  const whole = biggestIn(detector, image);
  if (whole) return whole;
  const { w, h } = sizeOf(image);
  const pieces = [
    { x: 0, y: 0, w, h: h * 0.5 },
    { x: w * 0.2, y: 0, w: w * 0.6, h: h * 0.35 },
    { x: 0, y: 0, w, h: h * 0.3 },
    { x: w * 0.25, y: h * 0.1, w: w * 0.5, h: h * 0.3 },
  ];
  for (const piece of pieces) {
    const scale = 640 / Math.max(piece.w, piece.h);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(piece.w * scale));
    canvas.height = Math.max(1, Math.round(piece.h * scale));
    canvas
      .getContext("2d")!
      .drawImage(image, piece.x, piece.y, piece.w, piece.h, 0, 0, canvas.width, canvas.height);
    const found = biggestIn(detector, canvas);
    if (found)
      return {
        x: piece.x + found.x / scale,
        y: piece.y + found.y / scale,
        width: found.width / scale,
        height: found.height / scale,
      };
  }
  return null;
}

/** Shifts the patch's colours so its light and skin tone match the AI picture around the face. */
function matchColours(
  patch: CanvasRenderingContext2D,
  target: CanvasRenderingContext2D,
  box: Box,
): void {
  const w = patch.canvas.width;
  const h = patch.canvas.height;
  const from = patch.getImageData(0, 0, w, h);
  const to = target.getImageData(Math.round(box.x), Math.round(box.y), w, h);
  const stats = (data: Uint8ClampedArray) => {
    const sum = [0, 0, 0];
    const sq = [0, 0, 0];
    let n = 0;
    for (let y = Math.round(h * 0.25); y < h * 0.75; y++) {
      for (let x = Math.round(w * 0.25); x < w * 0.75; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] === 0) continue;
        for (let c = 0; c < 3; c++) {
          sum[c] = sum[c]! + data[i + c]!;
          sq[c] = sq[c]! + data[i + c]! ** 2;
        }
        n++;
      }
    }
    return [0, 1, 2].map((c) => {
      const mean = sum[c]! / Math.max(1, n);
      return { mean, sd: Math.sqrt(Math.max(1, sq[c]! / Math.max(1, n) - mean * mean)) };
    });
  };
  const a = stats(from.data);
  const b = stats(to.data);
  for (let i = 0; i < from.data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      // Half way between their own colours and the AI picture's, so the face stays theirs.
      const ratio = 1 + (Math.min(1.5, Math.max(0.67, b[c]!.sd / a[c]!.sd)) - 1) * 0.5;
      const shifted =
        (from.data[i + c]! - a[c]!.mean) * ratio + a[c]!.mean + (b[c]!.mean - a[c]!.mean) * 0.5;
      from.data[i + c] = shifted;
    }
  }
  patch.putImageData(from, 0, 0);
}

/**
 * Puts the shopper's real face from their photo back onto the AI picture, blended at the edges, so the
 * model can't change it. When either face can't be found, or they don't line up, the AI picture comes
 * back unchanged and `kept` is false.
 */
export async function keepOwnFace(
  personUrl: string,
  resultUrl: string,
): Promise<{ image: string; kept: boolean }> {
  const detector = await faceDetector();
  if (!detector) return { image: resultUrl, kept: false };
  const [person, result] = await Promise.all([loadImage(personUrl), loadImage(resultUrl)]);
  const source = findFace(detector, person);
  if (!source) return { image: resultUrl, kept: false };
  const target = findFace(detector, result);
  // The AI picture keeps the photo's shape and the person's place, so if the AI's face can't be found
  // (or came out a strange shape), the face goes back where it was in the photo.
  const sameSpot: Box = {
    x: (source.x / person.naturalWidth) * result.naturalWidth,
    y: (source.y / person.naturalHeight) * result.naturalHeight,
    width: (source.width / person.naturalWidth) * result.naturalWidth,
    height: (source.height / person.naturalHeight) * result.naturalHeight,
  };
  const found = (target && faceSwapBoxes(source, target)) || faceSwapBoxes(source, sameSpot);
  if (!found) return { image: resultUrl, kept: false };

  // Work at up to twice the AI picture's size, so the shopper's real face stays sharp instead of being
  // squeezed down to the AI's resolution.
  const scale = Math.max(1, Math.min(2, person.naturalHeight / result.naturalHeight));
  const up = (b: Box): Box => ({
    x: b.x * scale,
    y: b.y * scale,
    width: b.width * scale,
    height: b.height * scale,
  });
  const boxes = { from: found.from, to: up(found.to) };

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(result.naturalWidth * scale);
  canvas.height = Math.round(result.naturalHeight * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(result, 0, 0, canvas.width, canvas.height);

  // The face patch, cut out with a soft oval edge.
  const patch = document.createElement("canvas");
  patch.width = Math.max(1, Math.round(boxes.to.width));
  patch.height = Math.max(1, Math.round(boxes.to.height));
  const p = patch.getContext("2d")!;
  p.imageSmoothingQuality = "high";
  p.drawImage(
    person,
    boxes.from.x,
    boxes.from.y,
    boxes.from.width,
    boxes.from.height,
    0,
    0,
    patch.width,
    patch.height,
  );
  try {
    matchColours(p, ctx, boxes.to);
  } catch {
    // colour matching is a nicety; the face still goes back without it
  }
  p.globalCompositeOperation = "destination-in";
  const cx = patch.width / 2;
  const cy = patch.height / 2;
  const r = Math.max(cx, cy);
  const mask = p.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  p.save();
  p.translate(cx, cy);
  p.scale(cx / r, cy / r);
  p.translate(-cx, -cy);
  p.fillStyle = mask;
  p.fillRect(-r * 4, -r * 4, r * 8, r * 8);
  p.restore();

  ctx.drawImage(patch, boxes.to.x, boxes.to.y);
  return { image: canvas.toDataURL("image/jpeg", 0.92), kept: true };
}
