import { alignResult, headOval, type Box } from "./tryOn";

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

/**
 * A photo cut off at the knees or shins leaves the AI no room for the shoes. From the face's size we guess
 * where the feet would be (a standing adult is about 8.6 face-boxes tall from the top of the box) and
 * return how much empty room to add below, as a share of the photo's height. 0 when the feet already fit,
 * when no face is found, or when the photo is a half-length or selfie shot (then nothing is invented).
 */
export async function roomForFeet(photoUrl: string): Promise<number> {
  const detector = await faceDetector();
  if (!detector) return 0;
  const img = await loadImage(photoUrl);
  const face = findFace(detector, img);
  if (!face) return 0;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const feet = face.y + face.height * 8.6;
  if (feet <= h * 1.03 || feet > h * 1.6) return 0;
  const wanted = feet * 1.05 - h;
  const most = Math.min(h * 0.6, 2 * w - h); // keep the picture no taller than 1:2
  const extra = Math.min(wanted, most);
  return extra > h * 0.05 ? extra / h : 0;
}

/** The photo with an empty band added below, filled with the colour of its bottom edge, as a JPEG data: URL. */
export async function addRoomBelow(photoUrl: string, share: number): Promise<string> {
  if (share <= 0) return photoUrl;
  const img = await loadImage(photoUrl);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = Math.round(h * (1 + share));
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const band = Math.max(2, Math.round(h * 0.03));
  const strip = ctx.getImageData(0, h - band, w, band).data;
  let r = 0;
  let g = 0;
  let b = 0;
  const n = strip.length / 4;
  for (let i = 0; i < strip.length; i += 4) {
    r += strip[i]!;
    g += strip[i + 1]!;
    b += strip[i + 2]!;
  }
  ctx.fillStyle = `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})`;
  ctx.fillRect(0, h, w, canvas.height - h);
  return canvas.toDataURL("image/jpeg", 0.92);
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

  // The finished picture is built on the shopper's own photo: the AI's clothes are laid under the
  // shopper's real head, and the head itself is never redrawn. Very large photos are worked at 2048px.
  const k = Math.min(1, 2048 / Math.max(person.naturalWidth, person.naturalHeight));
  const photo = { width: person.naturalWidth * k, height: person.naturalHeight * k };
  const face: Box = {
    x: source.x * k,
    y: source.y * k,
    width: source.width * k,
    height: source.height * k,
  };
  const place = alignResult(face, target, photo, {
    width: result.naturalWidth,
    height: result.naturalHeight,
  });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width);
  canvas.height = Math.round(photo.height);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  // Stretched first so no edge is left empty, then placed under the real head.
  ctx.drawImage(result, 0, 0, canvas.width, canvas.height);
  ctx.drawImage(
    result,
    place.x,
    place.y,
    result.naturalWidth * place.scale,
    result.naturalHeight * place.scale,
  );

  // The shopper's head, straight from their photo, with a soft edge so it meets the new collar smoothly.
  const head = headOval(face);
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const l = layer.getContext("2d")!;
  l.drawImage(person, 0, 0, canvas.width, canvas.height);
  l.globalCompositeOperation = "destination-in";
  const mask = l.createRadialGradient(0, 0, 0.72, 0, 0, 1);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  l.save();
  l.translate(head.cx, head.cy);
  l.scale(head.rx, head.ry);
  l.fillStyle = mask;
  l.fillRect(-1, -1, 2, 2);
  l.restore();
  ctx.drawImage(layer, 0, 0);
  return { image: canvas.toDataURL("image/jpeg", 0.92), kept: true };
}
