import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { fetchActivePoint, safeMapUrl, type AssemblyPoint } from "@/lib/assembly";
import { tr } from "@/lib/tr";

/** Where the shop brings its items. Shown on the cabinet's orders page. */
export function AssemblyPointCard() {
  const [point, setPoint] = useState<AssemblyPoint | null | undefined>(undefined);
  useEffect(() => {
    void fetchActivePoint().then(setPoint);
  }, []);
  if (point === undefined) return null;
  if (!point) {
    return (
      <p className="mb-3 rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
        {tr("Адрес точки сборки Nuqta появится здесь. Пока уточните его у менеджера.")}
      </p>
    );
  }
  const map = safeMapUrl(point.map_url);
  return (
    <div className="mb-3 flex gap-3 rounded-xl border p-3 text-sm">
      <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
      <div className="space-y-0.5">
        <p className="font-semibold">
          {tr("Куда привезти вещи:")} {point.name}
        </p>
        <p>
          {point.address}
          {point.landmark ? `, ${point.landmark}` : ""}
        </p>
        {(point.hours || point.phone) && (
          <p className="text-muted-foreground">
            {[point.hours, point.phone].filter(Boolean).join(" · ")}
          </p>
        )}
        {map && (
          <a
            href={map}
            target="_blank"
            rel="noreferrer noopener"
            className="text-primary underline"
          >
            {tr("Открыть на карте")}
          </a>
        )}
      </div>
    </div>
  );
}
