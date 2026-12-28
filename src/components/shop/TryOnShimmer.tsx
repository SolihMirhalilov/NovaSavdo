import { useEffect, useRef } from "react";

/**
 * The "picture is coming" placeholder. "Nuqta" means "dot", so it is drawn from dots in the brand's
 * navy, cream and gold, laid out as an Eastern ornament with a gold light running through it.
 * People who ask their phone for less motion get one still frame.
 */
export type ShimmerPattern = "girih" | "suzani" | "star";
const PATTERN: ShimmerPattern = "girih";

const NAVY = [19, 25, 74];
const ROYAL = [35, 64, 168];
const GOLD = [227, 176, 75];
const CREAM = [244, 241, 234];

const mix = (a: number[], b: number[], t: number) => `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(",")})`;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

type Dot = { x: number; y: number; v: number; w: number };

/** Eight-pointed girih stars (two overlapping squares), tiled; a gold band sweeps across corner to corner. */
function girih(width: number, height: number, t: number, push: (d: Dot) => void) {
  const step = 8;
  const tile = 96;
  const r = tile * 0.3;
  const diag = width + height;
  const phase = ((t / 2600) % 1) * 1.6 - 0.3;
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      const dx = ((x % tile) + tile) % tile - tile / 2;
      const dy = ((y % tile) + tile) % tile - tile / 2;
      const square = Math.max(Math.abs(dx), Math.abs(dy));
      const diamond = (Math.abs(dx) + Math.abs(dy)) / Math.SQRT2;
      const edge = Math.min(Math.abs(square - r), Math.abs(diamond - r));
      const inside = square < r || diamond < r;
      const corner = Math.hypot(Math.abs(dx) - tile / 2, Math.abs(dy) - tile / 2) < tile * 0.12;
      const v = edge < 4 ? 1 : corner ? 0.8 : inside ? 0.4 : 0.05;
      const w = Math.exp(-(((x + y) / diag - phase) ** 2) / 0.012);
      push({ x, y, v, w });
    }
  }
}

/** A suzani rosette: rings of dots with eight petals turning slowly; gold rings ripple out from the middle. */
function suzani(width: number, height: number, t: number, push: (d: Dot) => void) {
  const cx = width / 2;
  const cy = height / 2;
  const max = Math.hypot(cx, cy);
  const phase = (t / 2400) % 1;
  for (let ring = 1; ring * 9 < max; ring++) {
    const radius = ring * 9;
    const count = Math.max(6, Math.round((2 * Math.PI * radius) / 9));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      if (x < 0 || y < 0 || x > width || y > height) continue;
      const petal = Math.abs(Math.cos(4 * a + ring * 0.32 + t / 3000)) ** 3;
      const v = ring % 5 === 0 ? 1 : 0.2 + 0.8 * petal;
      const d = radius / max;
      const w = Math.max(Math.exp(-((d - phase) ** 2) / 0.004), Math.exp(-((d - phase + 0.5) ** 2) / 0.004));
      push({ x, y, v, w });
    }
  }
}

/** The Nuqta star itself, in dots, with a gold light going round it and a gold dot in the middle. */
function star(width: number, height: number, t: number, push: (d: Dot) => void) {
  const step = 9;
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.36 * (1 + 0.03 * Math.sin(t / 700));
  const turn = (t / 2200) * Math.PI * 2;
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      const dx = x - cx;
      const dy = y - cy;
      const square = Math.max(Math.abs(dx), Math.abs(dy));
      const diamond = (Math.abs(dx) + Math.abs(dy)) / Math.SQRT2;
      const shape = Math.min(square, diamond) / r;
      const centre = Math.hypot(dx, dy) < r * 0.16;
      const v = centre ? 1 : shape < 1 ? 0.55 + 0.45 * (shape > 0.88 ? 1 : 0) : 0.12;
      let diff = Math.atan2(dy, dx) - turn;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      const w = centre ? 0.6 + 0.4 * Math.sin(t / 400) : shape < 1.05 ? Math.exp(-(diff ** 2) / 0.25) : 0;
      push({ x, y, v, w });
    }
  }
}

const PATTERNS = { girih, suzani, star };

export function TryOnShimmer({ className = "", label, pattern = PATTERN }: { className?: string; label?: string; pattern?: ShimmerPattern }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr);
      if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const dark = document.documentElement.classList.contains("dark");
      const ink = dark ? CREAM : NAVY;
      const small = width < 80;
      const t = now - start;
      PATTERNS[pattern](width, height, t, ({ x, y, v, w }) => {
        const glow = clamp(w);
        const size = (small ? 0.9 : 1.15) * (0.45 + 0.75 * v) * (1 + 0.7 * glow * v);
        ctx.globalAlpha = clamp(0.1 + 0.85 * v + 0.3 * glow * v);
        ctx.fillStyle = glow > 0.05 ? mix(v > 0.9 ? ROYAL : ink, GOLD, glow) : v > 0.9 ? mix(ink, ROYAL, dark ? 0 : 0.5) : mix(ink, ink, 0);
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [pattern]);

  return (
    <div className={`overflow-hidden bg-muted ${className.includes("absolute") ? "" : "relative "}${className}`} role="status" aria-live="polite">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {label && (
        <p className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-background/85 px-3 py-1 text-center text-xs font-medium text-foreground/80 backdrop-blur motion-safe:animate-pulse">{label}</p>
      )}
    </div>
  );
}
