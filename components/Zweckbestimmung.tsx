import { ZWECKBESTIMMUNG, ZWECK_TITEL } from "@/lib/zweckbestimmung";

/**
 * Zweckbestimmung im gleichen Wortlaut an jeder Stelle (lib/zweckbestimmung.ts).
 * `klein`: Fuß der Website. Sonst als Abschnitt im Fließtext; `ohneTitel`, wenn die Seite die Überschrift selbst setzt.
 * `dicht`: im Kleingedruckten am Ende der Seiten (components/PublicShell.tsx), 8 px zwischen den Absätzen statt 12 px.
 */
export function Zweckbestimmung({ klein = false, ohneTitel = false, dicht = false, className = "" }: { klein?: boolean; ohneTitel?: boolean; dicht?: boolean; className?: string }) {
  if (klein)
    return (
      <div className={`d-f space-y-1.5 ${className}`} data-testid="zweckbestimmung">
        <p className="font-semibold">{ZWECK_TITEL}</p>
        {ZWECKBESTIMMUNG.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>
    );
  return (
    <div className={`${dicht ? "space-y-2" : "space-y-3"} ${className}`.trim()} data-testid="zweckbestimmung">
      {!ohneTitel && <p className="font-semibold">{ZWECK_TITEL}</p>}
      {ZWECKBESTIMMUNG.map((p) => (
        <p key={p}>{p}</p>
      ))}
    </div>
  );
}
