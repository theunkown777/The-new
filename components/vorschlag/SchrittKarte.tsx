import type { ReactNode } from "react";

/**
 * Eine nummerierte Karte des Vorschlags-Editors: Kreis mit der Nummer, Titel, darunter eine Zeile, was zu tun ist.
 * Erledigte Schritte zeigen einen Haken in Salbei. Ohne Nummer (im Abschluss) steht nur der Titel.
 */
export function SchrittKarte({ id, nr, titel, unter, fertig = false, aktionen, dicht = false, children }: {
  id: string;
  nr?: number;
  titel: string;
  /** Zeile unter dem Titel; in Schritt 1 nach der Wahl die Zeile mit dem Patienten. */
  unter?: ReactNode;
  fertig?: boolean;
  aktionen?: ReactNode;
  /** Engerer Abstand zwischen Kopf und Inhalt (Schritt 1 nach der Wahl: so wenig Höhe wie möglich). */
  dicht?: boolean;
  children: ReactNode;
}) {
  const kopf = `${id}-titel`;
  return (
    <section id={id} aria-labelledby={kopf} className={`card min-w-0 scroll-mt-4 ${dicht ? "space-y-2 px-4 py-3 sm:px-5" : "space-y-4 p-4 sm:p-5"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-[12rem] flex-1 items-center gap-3">
          {nr != null && (
            <span
              aria-hidden="true"
              className={`inline-grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-semibold ${fertig ? "bg-salbei-600 text-white" : "bg-slate-100 text-slate-700"}`}
            >
              {fertig ? "✓" : nr}
            </span>
          )}
          <div className="min-w-0">
            {/* tabIndex -1: Der Editor setzt den Fokus auf den Titel eines Schritts (z. B. Schritt 2 nach ?patientId=). */}
            <h2 id={kopf} tabIndex={-1} className="text-lg font-semibold leading-tight text-slate-900 focus:outline-none">
              {nr != null && <span className="sr-only">Schritt {nr}: </span>}
              {titel}
              {fertig && <span className="sr-only"> (erledigt)</span>}
            </h2>
            {unter != null && unter !== "" && <p className={`${dicht ? "" : "mt-0.5 "}text-[13px] text-slate-600`}>{unter}</p>}
          </div>
        </div>
        {aktionen && <div className="flex flex-wrap items-center gap-2">{aktionen}</div>}
      </div>
      {children}
    </section>
  );
}
