import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bot } from "lucide-react";
import { formatUZS } from "@/lib/format";
import { hasOutfitPng } from "@/lib/outfit";
import { useStore } from "@/lib/store";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/utils";

/** Shared pieces of the About and Sellers pages: scroll reveals, counters and the Telegram demo. */

export const MARK = "/brand/nuqta-mark.png";

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  return reduced;
}

/**
 * True once the element has scrolled into view (and stays true). Starts true, so the server
 * render and anything already on screen are never hidden.
 */
export function useInView<T extends Element>(margin = "0px 0px -12% 0px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;
    setInView(false);
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: margin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}

/** Fades and slides its children in when they scroll into view. */
export function Reveal({
  children,
  className,
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li";
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <Tag
      ref={ref as React.Ref<never>}
      style={{ transitionDelay: inView ? `${delay}ms` : "0ms" }}
      className={cn(
        "transition-all duration-700 ease-out motion-reduce:transition-none",
        inView
          ? "translate-y-0 opacity-100"
          : "translate-y-8 opacity-0 motion-reduce:translate-y-0 motion-reduce:opacity-100",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

/** Counts up to `value` once it is in view. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const started = useRef(false);
  useEffect(() => {
    if (!inView || reduced || started.current || value <= 0) {
      if (reduced || started.current) setShown(value);
      return;
    }
    started.current = true;
    const start = performance.now();
    const duration = 1400;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    setShown(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced, value]);
  return (
    <span ref={ref} className="tabular-nums">
      {shown}
      {suffix}
    </span>
  );
}

export function Stat({
  value,
  label,
  suffix,
  gold = false,
}: {
  value: number;
  label: string;
  suffix?: string;
  gold?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border p-5 transition hover:-translate-y-1 hover:shadow-lg",
        gold ? "border-accent/60 bg-accent/10" : "bg-card",
      )}
    >
      <p
        className={cn(
          "text-4xl font-extrabold sm:text-5xl",
          gold ? "text-accent-foreground dark:text-accent" : "text-primary",
        )}
      >
        <CountUp value={value} suffix={suffix} />
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

/** A Telegram-style phone showing the seller flow, message by message, with a real product from the catalogue. */
export function ChatDemo() {
  const products = useStore((s) => s.products);
  const reduced = useReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>("0px");
  const product = useMemo(() => {
    const real = (p: (typeof products)[number]) =>
      p.images.length > 0 && p.images[0] !== "/placeholder.svg";
    return (
      products.find(
        (p) => p.outfit?.enabled && hasOutfitPng(p) && real(p) && p.images.length >= 2,
      ) ?? products.find(real)
    );
  }, [products]);
  const STEPS = 5;
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (reduced) {
      setStep(STEPS);
      return;
    }
    if (!inView) return;
    const id = setTimeout(
      () => setStep((s) => (s >= STEPS ? 0 : s + 1)),
      step >= STEPS ? 3500 : step === 0 ? 600 : 1300,
    );
    return () => clearTimeout(id);
  }, [step, reduced, inView]);

  const photos = product ? product.images.slice(0, 3) : [];
  const colors = product?.variants.colors?.slice(0, 3).join(", ");
  const bubbleMe =
    "ml-auto rounded-2xl rounded-br-sm bg-[#effdde] text-[#13194A] motion-safe:animate-nuqta-pop dark:bg-[#2b5278] dark:text-white";
  const bubbleBot =
    "mr-auto rounded-2xl rounded-bl-sm bg-white text-[#13194A] motion-safe:animate-nuqta-pop dark:bg-[#182533] dark:text-white";

  return (
    <div ref={ref} className="mx-auto w-full max-w-[320px]">
      <div className="rounded-[2.5rem] border-[10px] border-navy bg-navy shadow-2xl">
        <div className="overflow-hidden rounded-[1.8rem] bg-[#dfe7ef] dark:bg-[#0e1621]">
          <div className="flex items-center gap-2 bg-navy px-4 py-3 text-navy-foreground">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-foreground">
              <Bot className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-bold">Nuqta bot</p>
              <p className="text-[11px] opacity-70">{tr("пример")}</p>
            </div>
          </div>
          <div className="flex h-[420px] flex-col justify-end gap-2 p-3 text-[13px]">
            {step >= 1 && photos.length > 0 && (
              <div
                className={cn(
                  bubbleMe,
                  "grid gap-1 p-1",
                  photos.length >= 3
                    ? "w-48 grid-cols-3"
                    : photos.length === 2
                      ? "w-32 grid-cols-2"
                      : "w-20 grid-cols-1",
                )}
              >
                {photos.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt=""
                    className="aspect-square w-full rounded-lg bg-white object-cover"
                  />
                ))}
              </div>
            )}
            {step >= 2 && product && (
              <div className={cn(bubbleMe, "px-3 py-2 font-semibold")}>
                {formatUZS(product.price)}
              </div>
            )}
            {step >= 3 && product && (
              <div className={cn(bubbleBot, "max-w-[85%] space-y-1 px-3 py-2")}>
                <p className="font-bold">✨ {tr("Карточка готова")}</p>
                <p className="line-clamp-2">{product.name}</p>
                {colors && (
                  <p className="text-xs opacity-70">
                    {tr("Цвета")}: {colors}
                  </p>
                )}
              </div>
            )}
            {step >= 3 && (
              <div className="mr-auto grid w-[85%] grid-cols-3 gap-1 motion-safe:animate-nuqta-pop">
                {[tr("Цена"), tr("Цвета"), tr("Категория")].map((b) => (
                  <span
                    key={b}
                    className="rounded-lg bg-white/80 py-1.5 text-center text-xs font-semibold text-[#13194A] dark:bg-[#182533] dark:text-white"
                  >
                    {b}
                  </span>
                ))}
                <span
                  className={cn(
                    "col-span-3 rounded-lg py-1.5 text-center text-xs font-bold transition-colors",
                    step >= 4
                      ? "bg-accent text-accent-foreground"
                      : "bg-white/80 text-[#13194A] dark:bg-[#182533] dark:text-white",
                  )}
                >
                  {/* The bot's own button reads this way in every language. */}✅ На сайт
                </span>
              </div>
            )}
            {step >= 5 && (
              <div className={cn(bubbleBot, "px-3 py-2 font-semibold")}>
                🎉 {tr("Товар на сайте и в конструкторе образа")}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
