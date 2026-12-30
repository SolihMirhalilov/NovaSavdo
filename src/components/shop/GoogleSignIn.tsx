import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { AUTH_TEXT, type AuthTextKey } from "@/lib/authText";
import {
  GOOGLE_CLIENT_ID,
  gisLocale,
  inAppBrowser,
  loadGoogleIdentity,
  makeNonce,
  openInBrowserHref,
  safeNext,
  signInWithGoogle,
  signInWithGoogleIdToken,
} from "@/lib/customerAuth";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function useAuthText() {
  const locale = useStore((s) => s.locale);
  return (key: AuthTextKey) => AUTH_TEXT[key][locale] ?? AUTH_TEXT[key].ru;
}

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5 shrink-0" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * Google's own button. It opens Google's window on this site's address, so Google names the site
 * and not the Supabase project. If Google's script can't load, the older redirect button shows instead.
 * One button signs in, and creates the account the first time.
 */
export function GoogleSignInButton({ next, className }: { next?: string; className?: string }) {
  const t = useAuthText();
  const locale = useStore((s) => s.locale);
  const slot = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"loading" | "google" | "fallback">("loading");
  const [busy, setBusy] = useState(false);
  // Read after mount: the server can't know the browser, and the first render must match it.
  const [inApp, setInApp] = useState(false);
  useEffect(() => { setInApp(inAppBrowser(navigator.userAgent, window as never) !== null); }, []);

  useEffect(() => {
    if (inApp) return;
    let alive = true;
    void (async () => {
      try {
        const [api, nonce] = await Promise.all([loadGoogleIdentity(), makeNonce()]);
        if (!alive || !slot.current) return;
        api.initialize({
          client_id: GOOGLE_CLIENT_ID,
          nonce: nonce.hashed,
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
          callback: async ({ credential }: { credential?: string }) => {
            if (!credential) return;
            setBusy(true);
            try {
              await signInWithGoogleIdToken(credential, nonce.raw);
              window.location.assign(safeNext(next));
            } catch {
              toast.error(t("failed"));
              setBusy(false);
            }
          },
        });
        slot.current.innerHTML = "";
        api.renderButton(slot.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          shape: "rectangular",
          text: "continue_with",
          logo_alignment: "center",
          width: Math.max(200, Math.min(400, slot.current.clientWidth || 320)),
          locale: gisLocale(locale),
        });
        setMode("google");
      } catch {
        if (alive) setMode("fallback");
      }
    })();
    return () => { alive = false; };
  }, [inApp, locale, next]); // eslint-disable-line react-hooks/exhaustive-deps

  if (inApp) return <InAppBrowserHint className={className} />;
  return (
    <div className={cn("space-y-2", className)}>
      <div
        ref={slot}
        data-testid="google-button"
        aria-busy={mode === "loading" || busy}
        className={cn("flex min-h-11 w-full justify-center", mode !== "google" && "hidden", busy && "pointer-events-none opacity-60")}
      />
      {mode === "loading" && <div className="min-h-12 w-full animate-pulse rounded-xl border border-[#dadce0] bg-muted" aria-hidden="true" />}
      {mode === "fallback" && <RedirectButton next={next} />}
      {busy && <p className="text-center text-sm text-muted-foreground">{t("signingIn")}</p>}
    </div>
  );
}

/** The older button: goes to Google through Supabase. Used only when Google's script can't load. */
function RedirectButton({ next }: { next?: string }) {
  const t = useAuthText();
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setBusy(true);
    try {
      await signInWithGoogle(next);
      // The browser now leaves for Google; keep the button disabled until then.
    } catch {
      toast.error(t("failed"));
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void start()}
      disabled={busy}
      className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#dadce0] bg-white px-5 py-3 text-base font-semibold text-[#1f1f1f] shadow-sm transition hover:bg-[#f8f9fa] disabled:opacity-60"
    >
      <GoogleLogo />
      <span>{busy ? t("opening") : t("google")}</span>
    </button>
  );
}

/** "Google shares only…" line with a link to the privacy policy. */
export function GoogleSignInNote() {
  const t = useAuthText();
  return (
    <p className="text-xs text-muted-foreground">
      {t("weGet")}{" "}
      <Link to="/privacy" className="font-semibold text-primary hover:underline">{t("privacy")}</Link>
    </p>
  );
}

/** In Telegram, Instagram and similar apps: Google would refuse, so offer the real browser first. */
function InAppBrowserHint({ className }: { className?: string }) {
  const t = useAuthText();
  const [href, setHref] = useState<string | null>(null);
  useEffect(() => { setHref(openInBrowserHref(window.location.href, navigator.userAgent)); }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success(t("copied"));
    } catch {
      toast.error(window.location.href);
    }
  };
  return (
    <div role="note" className={cn("space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100", className)}>
      <p className="font-semibold">{t("inAppTitle")}</p>
      <p className="text-sm">{t("inAppLead")}</p>
      <div className="flex flex-wrap gap-2">
        {href && <a href={href} className="flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">{t("openBrowser")}</a>}
        <button type="button" onClick={() => void copy()} className="flex min-h-11 items-center rounded-xl border bg-background px-4 text-sm font-semibold text-foreground">{t("copyLink")}</button>
      </div>
    </div>
  );
}
