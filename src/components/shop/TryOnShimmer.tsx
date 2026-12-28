import { useEffect, useRef } from "react";

/**
 * The "picture is coming" placeholder. "Nuqta" means "dot", so it is drawn from dots in the brand's
 * navy, cream and gold, laid out as girih stars with clouds of light drifting over them.
 * People who ask their phone for less motion get one still frame.
 */

const NAVY = [19, 25, 74];
const ROYAL = [35, 64, 168];
const GOLD = [227, 176, 75];
const CREAM = [244, 241, 234];

const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(",")})`;
const clamp = (v: number) => Math.max(0, Math.min(1, v));

type Dot = { x: number; y: number; size: number; alpha: number; colour: string };

const smooth = (v: number) => v * v * (3 - 2 * v);

/**
 * Girih stars (two overlapping squares, tiled) seen through drifting clouds of light, like a halftone:
 * where a cloud passes, the dots swell and turn gold or blue; elsewhere only the star lines stay, faintly.
 * Three clouds wander on slow, uneven paths and breathe in size, so the picture never repeats the same way.
 */
function girih(width: number, height: number, t: number, ink: number[], push: (d: Dot) => void) {
  const step = 8;
  const s = t / 1000;
  // The whole ornament breathes and turns a touch.
  const breathe = 1 + 0.035 * Math.sin(s * 0.9);
  const tile = 96 * breathe;
  const r = tile * 0.3;
  const turn = 0.04 * Math.sin(s * 0.35);
  const cx = width / 2;
  const cy = height / 2;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const size = Math.min(width, height);
  // Clouds of light: centre wanders on a Lissajous path, radius breathes, each has its own colour.
  const clouds = [
    {
      x: 0.5 + 0.34 * Math.sin(s * 0.53) + 0.08 * Math.sin(s * 1.7),
      y: 0.45 + 0.3 * Math.sin(s * 0.41 + 1.2),
      r: 0.34 + 0.08 * Math.sin(s * 1.1),
      c: GOLD,
      k: 1,
    },
    {
      x: 0.5 + 0.3 * Math.sin(s * 0.37 + 2.1),
      y: 0.55 + 0.34 * Math.sin(s * 0.61 + 0.4) + 0.06 * Math.sin(s * 2.3),
      r: 0.3 + 0.07 * Math.sin(s * 0.8 + 1),
      c: ROYAL,
      k: 0.85,
    },
    {
      x: 0.5 + 0.38 * Math.sin(s * 0.29 + 4),
      y: 0.5 + 0.28 * Math.sin(s * 0.47 + 3),
      r: 0.22 + 0.06 * Math.sin(s * 1.4 + 2),
      c: CREAM,
      k: 0.6,
    },
  ].map((c) => ({ ...c, x: c.x * width, y: c.y * height, r: c.r * size * 1.3 }));
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      // Turn the grid point around the centre, then find it inside its star tile.
      const px = cos * (x - cx) - sin * (y - cy) + cx;
      const py = sin * (x - cx) + cos * (y - cy) + cy;
      const dx = (((px % tile) + tile) % tile) - tile / 2;
      const dy = (((py % tile) + tile) % tile) - tile / 2;
      const square = Math.max(Math.abs(dx), Math.abs(dy));
      const diamond = (Math.abs(dx) + Math.abs(dy)) / Math.SQRT2;
      const edge = Math.min(Math.abs(square - r), Math.abs(diamond - r));
      const inside = square < r || diamond < r;
      const corner = Math.hypot(Math.abs(dx) - tile / 2, Math.abs(dy) - tile / 2) < tile * 0.12;
      const v = edge < 4 ? 1 : corner ? 0.75 : inside ? 0.45 : 0.18;
      // How much light reaches this dot, and whose colour it is.
      let light = 0;
      let cr = 0;
      let cg = 0;
      let cb = 0;
      for (const c of clouds) {
        const d2 = ((x - c.x) ** 2 + (y - c.y) ** 2) / (c.r * c.r);
        const w = c.k * Math.exp(-d2 * 2.2);
        light += w;
        cr += c.c[0]! * w;
        cg += c.c[1]! * w;
        cb += c.c[2]! * w;
      }
      // A fine shimmer so neighbouring dots twinkle a little out of step.
      const twinkle =
        0.5 +
        0.5 * Math.sin(x * 0.21 + y * 0.17 + s * 3.1) * Math.sin(x * 0.07 - y * 0.11 - s * 1.9);
      const l = smooth(clamp(light));
      const tint = light > 0.001 ? [cr / light, cg / light, cb / light] : ink;
      push({
        x,
        y,
        size: 0.35 + 0.55 * v + l * (0.6 + 1.9 * v) * (0.85 + 0.3 * twinkle),
        alpha: clamp(0.08 + 0.32 * v + l * (0.45 + 0.4 * v)),
        colour: mix(v > 0.9 ? mix2(ink, ROYAL, 0.45) : ink, tint, l * 0.95),
      });
    }
  }
}

const mix2 = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);

export function TryOnShimmer({ className = "", label }: { className?: string; label?: string }) {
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
      girih(width, height, t, ink, ({ x, y, size, alpha, colour }) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(x, y, small ? size * 0.8 : size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div
      className={`overflow-hidden bg-muted ${className.includes("absolute") ? "" : "relative "}${className}`}
      role="status"
      aria-live="polite"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />
      {label && (
        <p className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-background/85 px-3 py-1 text-center text-xs font-medium text-foreground/80 backdrop-blur motion-safe:animate-pulse">
          {label}
        </p>
      )}
    </div>
  );
}
