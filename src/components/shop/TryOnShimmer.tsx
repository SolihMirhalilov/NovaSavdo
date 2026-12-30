import { useEffect, useRef } from "react";
import { CREAM, DOT_RADIUS, NAVY, girih } from "./girihDots";

/**
 * The "picture is coming" placeholder. "Nuqta" means "dot", so it is drawn from dots in the brand's
 * navy, cream and gold, laid out as girih stars on an even grid, with a soft gold wave flowing across.
 * People who ask their phone for less motion get one still frame.
 */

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
      const t = now - start;
      girih(width, height, t, ink, ({ x, y, alpha, colour }) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(x, y, DOT_RADIUS, 0, Math.PI * 2);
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
