/** Dots for the try-on placeholder: girih stars on an even grid of equal dots, with a gold wave. */

export const NAVY = [19, 25, 74];
export const ROYAL = [35, 64, 168];
export const GOLD = [227, 176, 75];
export const CREAM = [244, 241, 234];

const clamp = (v: number) => Math.max(0, Math.min(1, v));

type Dot = { x: number; y: number; alpha: number; colour: string };

const smooth = (v: number) => v * v * (3 - 2 * v);
// Ease in and out, so the light speeds up in the middle and slows at the edges, like Google's loader.
const ease = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * v);

/** Every dot has the same size; only its brightness and colour change. */
export const DOT_RADIUS = 1.25;
const STEP = 7;

/**
 * Girih stars (two overlapping squares, tiled) on an even grid of equal dots. The star lines are
 * brighter dots, not bigger ones. A soft gold wave sweeps across on a smooth ease, and a faint blue
 * glow drifts behind it, so the light flows the way Gemini's does without any dot changing size.
 */
export function girih(
  width: number,
  height: number,
  t: number,
  ink: number[],
  push: (d: Dot) => void,
) {
  const s = t / 1000;
  const tile = 96;
  const r = tile * 0.3;
  // One sweep every 3 s, from beyond the top-left corner to beyond the bottom-right one.
  const cycle = 3;
  const p = ease((s % cycle) / cycle);
  const span = width + height;
  const band = -0.2 * span + p * 1.4 * span;
  const bandWidth = Math.max(70, span * 0.22);
  // A faint glow wandering slowly behind the wave.
  const gx = width * (0.5 + 0.3 * Math.sin(s * 0.45));
  const gy = height * (0.5 + 0.25 * Math.sin(s * 0.33 + 1.3));
  const gr = Math.min(width, height) * 0.6;
  for (let y = STEP / 2; y < height; y += STEP) {
    for (let x = STEP / 2; x < width; x += STEP) {
      const dx = (((x % tile) + tile) % tile) - tile / 2;
      const dy = (((y % tile) + tile) % tile) - tile / 2;
      const square = Math.max(Math.abs(dx), Math.abs(dy));
      const diamond = (Math.abs(dx) + Math.abs(dy)) / Math.SQRT2;
      const edge = Math.min(Math.abs(square - r), Math.abs(diamond - r));
      const inside = square < r || diamond < r;
      const v = edge < 3.5 ? 1 : inside ? 0.4 : 0.15;
      const wave = Math.exp(-(((x + y - band) / bandWidth) ** 2));
      const glow = 0.35 * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / (gr * gr));
      const lw = smooth(clamp(wave));
      const lg = clamp(glow);
      const base = v > 0.9 ? mix2(ink, ROYAL, 0.4) : ink;
      const tinted = mix2(mix2(base, ROYAL, lg), GOLD, lw * (0.8 + 0.2 * v));
      push({
        x,
        y,
        alpha: clamp(0.12 + 0.45 * v + lg * 0.25 + lw * (0.5 + 0.4 * v)),
        colour: `rgb(${tinted.map(Math.round).join(",")})`,
      });
    }
  }
}

const mix2 = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);
