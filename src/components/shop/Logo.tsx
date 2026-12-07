import { Link } from "@tanstack/react-router";
import logo from "@/assets/nova-logo-new.jpg.asset.json";
import { tr } from "@/lib/tr";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={tr("Nova Savdo — на главную")}>
      <span className="h-10 w-10 overflow-hidden rounded-xl bg-background">
        <img src={logo.url} alt="" className="h-full w-full scale-[1.5] object-cover object-center" />
      </span>
      {!compact && (
        <span className="leading-none">
          <span className="block text-xl font-extrabold tracking-tight text-secondary-foreground">NOVA</span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Savdo</span>
        </span>
      )}
    </Link>
  );
}
