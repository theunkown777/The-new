import type { StandSchritt } from "@/lib/vorschlagStand";

/**
 * Stand eines Vorschlags in einer Zeile (lib/vorschlagStand.ts):
 * „✓ Gespeichert · ✓ Link erzeugt · ○ Geöffnet · ○ Rückmeldung · ○ Bestätigt“. Erledigtes in Salbei mit Haken.
 * Flach, ohne Rahmen: Die Schritte sind Anzeige, keine Knöpfe. Ein gesperrter Link steht mit „–“ da.
 */
export function VorschlagStandZeile({ schritte, titel = "Stand" }: { schritte: StandSchritt[]; titel?: string }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13px]" data-testid="vorschlag-stand">
      <span className="font-semibold text-slate-700">{titel}</span>
      <ol className="flex flex-wrap items-baseline gap-x-3 gap-y-1" aria-label={titel}>
        {schritte.map((s) => (
          <li
            key={s.id}
            data-schritt={s.id}
            data-erledigt={s.erledigt ? "ja" : "nein"}
            className={`inline-flex items-baseline gap-1 ${s.erledigt ? "font-medium text-salbei-800" : "text-slate-600"}`}
          >
            <span aria-hidden="true">{s.erledigt ? "✓" : s.aus ? "–" : "○"}</span>
            {s.titel}
            <span className="sr-only">{s.erledigt ? ": erledigt" : s.aus ? "" : ": noch nicht"}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
