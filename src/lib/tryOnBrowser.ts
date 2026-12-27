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

function drawScaled(source: CanvasImageSource, width: number, height: number, maxSide: number, background?: string): HTMLCanvasElement {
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
    return drawScaled(img, img.naturalWidth, img.naturalHeight, maxSide, "#fff").toDataURL("image/jpeg", 0.9);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A product's cut-out PNG on a white background, shrunk, as a JPEG data: URL (models read white better than transparency). */
export async function garmentToDataUrl(src: string, maxSide: number): Promise<string> {
  const img = await loadImage(src);
  return drawScaled(img, img.naturalWidth, img.naturalHeight, maxSide, "#fff").toDataURL("image/jpeg", 0.92);
}

type Detector = { detect: (image: HTMLImageElement | HTMLCanvasElement) => { detections: { boundingBox?: { originX: number; originY: number; width: number; height: number }; categories?: { score: number }[] }[] } };
let detectorPromise: Promise<Detector | null> | undefined;

// MediaPipe's small face detector runs in the shopper's browser; the photo never leaves it for this step.
function faceDetector(): Promise<Detector | null> {
  detectorPromise ??= (async () => {
    try {
      const vision = await import("@mediapipe/tasks-vision");
      const files = await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm");
      return (await vision.FaceDetector.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite",
        },
        runningMode: "IMAGE",
        minDetectionConfidence: 0.5,
      })) as unknown as Detector;
    } catch (error) {
      console.warn("face detector unavailable", error);
      return null;
    }
  })();
  return detectorPromise;
}

function biggestFace(detector: Detector, image: HTMLImageElement): Box | null {
  const faces = detector.detect(image).detections
    .map((d) => d.boundingBox)
    .filter((b): b is NonNullable<typeof b> => Boolean(b && b.width > 0));
  if (!faces.length) return null;
  const box = faces.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
  return { x: box.originX, y: box.originY, width: box.width, height: box.height };
}

/**
 * Puts the shopper's real face from their photo back onto the AI picture, blended at the edges, so the
 * model can't change it. When either face can't be found, or they don't line up, the AI picture comes
 * back unchanged and `kept` is false.
 */
export async function keepOwnFace(personUrl: string, resultUrl: string): Promise<{ image: string; kept: boolean }> {
  const detector = await faceDetector();
  if (!detector) return { image: resultUrl, kept: false };
  const [person, result] = await Promise.all([loadImage(personUrl), loadImage(resultUrl)]);
  const source = biggestFace(detector, person);
  const target = biggestFace(detector, result);
  const boxes = source && target ? faceSwapBoxes(source, target) : null;
  if (!boxes) return { image: resultUrl, kept: false };

  const canvas = document.createElement("canvas");
  canvas.width = result.naturalWidth;
  canvas.height = result.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(result, 0, 0);

  // The face patch, cut out with a soft oval edge.
  const patch = document.createElement("canvas");
  patch.width = Math.max(1, Math.round(boxes.to.width));
  patch.height = Math.max(1, Math.round(boxes.to.height));
  const p = patch.getContext("2d")!;
  p.drawImage(person, boxes.from.x, boxes.from.y, boxes.from.width, boxes.from.height, 0, 0, patch.width, patch.height);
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
