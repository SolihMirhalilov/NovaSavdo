import { Link } from "@tanstack/react-router";
import { tr } from "@/lib/tr";

// Logo lives in our own Supabase Storage (public bucket), not on Lovable's asset CDN.
const LOGO_URL = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/product-images/site/logo.jpg`;

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={tr("Nova Savdo — на главную")}>
      <span className="h-10 w-10 overflow-hidden rounded-xl bg-background">
        <img src={LOGO_URL} alt="" className="h-full w-full scale-[1.5] object-cover object-center" />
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
