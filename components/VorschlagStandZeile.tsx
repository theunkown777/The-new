import type { StandSchritt } from "@/lib/vorschlagStand";

/**
 * Stand eines Vorschlags in einer Zeile (lib/vorschlagStand.ts):
 * „✓ Gespeichert · ✓ Link erzeugt · ○ Geöffnet · ○ Rückmeldung · ○ Bestätigt“. Erledigtes in Salbei mit Haken.
 */
export function VorschlagStandZeile({ schritte, titel = "Stand" }: { schritte: StandSchritt[]; titel?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px]" data-testid="vorschlag-stand">
      <span className="font-semibold text-slate-700">{titel}</span>
      <ol className="flex flex-wrap items-center gap-1.5" aria-label={titel}>
        {schritte.map((s) => (
          <li
            key={s.id}
            data-schritt={s.id}
            data-erledigt={s.erledigt ? "ja" : "nein"}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${s.erledigt ? "border-salbei-300 bg-salbei-50 text-salbei-800" : "border-slate-300 bg-white text-slate-600"}`}
          >
            <span aria-hidden="true">{s.erledigt ? "✓" : "○"}</span>
            {s.titel}
            <span className="sr-only">{s.erledigt ? ": erledigt" : ": noch nicht"}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
