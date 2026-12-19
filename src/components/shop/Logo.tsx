import { Link } from "@tanstack/react-router";
import { tr } from "@/lib/tr";

// Nuqta brand files ship with the app (public/brand): one logo for the light theme, one for the dark.
const LOGO_LIGHT = "/brand/nuqta-logo-light.png";
const LOGO_DARK = "/brand/nuqta-logo-dark.png";
const MARK = "/brand/nuqta-mark.png";

function FullLogo({ className = "" }: { className?: string }) {
  return (
    <span className={className}>
      <img src={LOGO_LIGHT} alt="" width={499} height={160} className="h-10 w-auto dark:hidden" />
      <img
        src={LOGO_DARK}
        alt=""
        width={499}
        height={160}
        className="hidden h-10 w-auto dark:block"
      />
    </span>
  );
}

// compact: only the star mark on small screens, the full logo from md up.
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex shrink-0 items-center" aria-label={tr("Nuqta — на главную")}>
      {compact ? (
        <>
          <img src={MARK} alt="" width={256} height={256} className="h-10 w-10 md:hidden" />
          <FullLogo className="hidden md:block" />
        </>
      ) : (
        <FullLogo />
      )}
    </Link>
  );
}
