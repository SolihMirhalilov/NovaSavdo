/**
 * The "picture is coming" placeholder: a soft dotted cloud with light drifting across it, like the
 * image generators show. People who ask their phone for less motion get it standing still.
 */
export function TryOnShimmer({ className = "", label }: { className?: string; label?: string }) {
  return (
    <div className={`overflow-hidden ${className.includes("absolute") ? "" : "relative "}${className}`} role="status" aria-live="polite">
      <div className="tryon-shimmer absolute inset-0" />
      {label && (
        <p className="absolute inset-x-0 bottom-3 text-center text-xs font-medium text-muted-foreground motion-safe:animate-pulse">{label}</p>
      )}
    </div>
  );
}
