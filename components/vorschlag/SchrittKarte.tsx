import type { ReactNode } from "react";

/**
 * Eine nummerierte Karte des Vorschlags-Editors: Kreis mit der Nummer, Titel, darunter eine Zeile, was zu tun ist.
 * Erledigte Schritte zeigen einen Haken in Salbei. Ohne Nummer (im Abschluss) steht nur der Titel.
 */
export function SchrittKarte({ id, nr, titel, unter, fertig = false, aktionen, children }: {
  id: string;
  nr?: number;
  titel: string;
  unter?: string | null;
  fertig?: boolean;
  aktionen?: ReactNode;
  children: ReactNode;
}) {
  const kopf = `${id}-titel`;
  return (
    <section id={id} aria-labelledby={kopf} className="card min-w-0 scroll-mt-4 space-y-4 p-4 sm:p-5">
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
            <h2 id={kopf} className="text-lg font-semibold leading-tight text-slate-900">
              {nr != null && <span className="sr-only">Schritt {nr}: </span>}
              {titel}
              {fertig && <span className="sr-only"> (erledigt)</span>}
            </h2>
            {unter && <p className="mt-0.5 text-[13px] text-slate-600">{unter}</p>}
          </div>
        </div>
        {aktionen && <div className="flex flex-wrap items-center gap-2">{aktionen}</div>}
      </div>
      {children}
    </section>
  );
}
