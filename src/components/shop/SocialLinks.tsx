import { Bot, Send } from "lucide-react";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, TELEGRAM_BOT_HANDLE, TELEGRAM_BOT_URL, TELEGRAM_CHANNEL_URL } from "@/lib/contacts";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/utils";

/** Instagram glyph (a plain outline, not the brand logo file). */
export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

const links = [
  { href: TELEGRAM_CHANNEL_URL, label: "Telegram-канал", handle: "@Nuqta_market", Icon: Send },
  { href: TELEGRAM_BOT_URL, label: "Telegram-бот", handle: TELEGRAM_BOT_HANDLE, Icon: Bot },
  { href: INSTAGRAM_URL, label: "Instagram", handle: INSTAGRAM_HANDLE, Icon: InstagramIcon },
] as const;

/** Icon-only links for the thin bar above the header. */
export function SocialIconLinks({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      {links.map(({ href, label, Icon }) => (
        <a key={href} href={href} target="_blank" rel="noopener noreferrer" aria-label={tr(label)} title={tr(label)} className="rounded p-0.5 hover:bg-white/10">
          <Icon className="h-3.5 w-3.5" />
        </a>
      ))}
    </span>
  );
}

/** Links with names and handles, for the footer. */
export function SocialList() {
  return (
    <ul className="space-y-1.5 text-sm text-muted-foreground">
      {links.map(({ href, label, handle, Icon }) => (
        <li key={href}>
          <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-primary">
            <Icon className="h-4 w-4" />
            <span>{tr(label)}: <span className="font-medium text-foreground">{handle}</span></span>
          </a>
        </li>
      ))}
    </ul>
  );
}
