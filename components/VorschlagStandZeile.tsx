import Link from "next/link";
import { Haken } from "@/components/Haken";
import type { VorschlagStand } from "@/lib/vorschlagStand";

/**
 * Stand eines Vorschlags in einer schmalen Zeile (lib/vorschlagStand.ts): erledigte Schritte mit Haken in Salbei,
 * offene als Textlink zum passenden Bereich. Nicht nötige Schritte stehen blass mit „nicht nötig“.
 * `basis`: leer auf der Detailseite selbst, sonst die Adresse des Vorschlags (z. B. in der Akte).
 */
export function VorschlagStandZeile({ stand, basis = "", titel = "Stand", testid = "vorschlag-stand" }: { stand: VorschlagStand; basis?: string; titel?: string; testid?: string }) {
  return (
    <nav aria-label={titel} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm" data-testid={testid}>
      <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titel}</span>
      <ol className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {stand.schritte.map((s) => (
          <li key={s.id} className="flex items-center gap-1.5" data-schritt={s.id} data-erledigt={s.erledigt ? "ja" : "nein"}>
            {s.erledigt ? (
              <>
                <Haken className="h-4 w-4 shrink-0 text-salbei-700" />
                <span className="text-slate-800">{s.titel}<span className="sr-only">: erledigt</span></span>
              </>
            ) : s.entfaellt ? (
              <span className="text-slate-500">{s.titel}: nicht nötig</span>
            ) : s.ziel ? (
              <Link href={`${basis}${s.ziel}`} className={`underline underline-offset-2 hover:text-brand-800 ${stand.naechster?.id === s.id ? "font-medium text-brand-700" : "text-slate-600"}`}>
                {s.titel}<span className="sr-only">: offen</span>
              </Link>
            ) : (
              <span className="text-slate-500">{s.titel}<span className="sr-only">: noch nicht</span></span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
