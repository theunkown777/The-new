"use client";

import { useState } from "react";
import { WOCHEN_JE_MONAT, ZEIT_FELDER as FELDER, zeitRechnen, zeitStart, zeitWert as wert, type ZeitFeld as Feld } from "@/lib/zeitRechner";

const EINE_STELLE = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const GANZ = new Intl.NumberFormat("de-DE");
// Zeitrechner für Praxen (/rechner#zeit): rechnet nur mit den Annahmen der Praxis, gemessen ist nichts. Felder,
// Grenzen und Formel in lib/zeitRechner.ts: Gespräche × 4,3 Wochen × (Anteil mit Rückfrage × Minuten je Rückfrage + Minuten fürs
// Schreiben). Der Rechenweg steht ausgeschrieben da, darunter das Ergebnis. Nichts schwebt, nichts läuft.
export function ZeitRechner() {
  const [eingabe, setEingabe] = useState<Record<Feld, string>>(zeitStart);
  const { werte: z, minutenProMonat, stunden, tage, leereFelder } = zeitRechnen(eingabe);

  return (
    <div id="zeitrechner" className="d-text scroll-mt-6" data-testid="zeitrechner">
      <p className="d-g">Tragen Sie Ihre eigenen Zahlen ein. Der Rechner zeigt, wie viel Zeit Ihr Team heute für Rückfragen zu Kosten und fürs Schreiben von Hand braucht.</p>
      <p className="d-f mt-4">Die Felder zeigen Beispielwerte. Ersetzen Sie sie durch Ihre eigenen.</p>
      <div className="mt-4 border-t border-tinte">
        {FELDER.map((f) => (
          <label key={f.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-2 border-b border-linie py-4">
            <span className="d-k">
              {f.label}
              <span className="d-f block">
                {GANZ.format(f.min)} bis {GANZ.format(f.max)}
                {f.einheit ? ` ${f.einheit}` : ""}
              </span>
            </span>
            <span className="flex items-baseline gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={f.min}
                max={f.max}
                step={f.step}
                value={eingabe[f.id]}
                onChange={(e) => setEingabe((alt) => ({ ...alt, [f.id]: e.target.value }))}
                onBlur={() => setEingabe((alt) => ({ ...alt, [f.id]: String(wert(alt[f.id], f.min, f.max)) }))}
                className="input w-24 text-right tabular-nums"
                data-testid={`zeitrechner-${f.id}`}
              />
              <span className="d-k w-16 text-tinte-2" aria-hidden="true">
                {f.einheit}
              </span>
            </span>
          </label>
        ))}
      </div>

      <p className="d-k mt-6 text-tinte-2">
        Rechenweg: {GANZ.format(z.gespraeche)} Gespräche je Woche × {EINE_STELLE.format(WOCHEN_JE_MONAT)} Wochen × ({GANZ.format(z.rueckfragen)} % mit Rückfrage ×{" "}
        {GANZ.format(z.minuten)} Minuten + {GANZ.format(z.schreiben)} Minuten fürs Schreiben) = {GANZ.format(minutenProMonat)} Minuten im Monat.
      </p>
      <p className="d-t2 mt-4" data-testid="zeitrechner-stunden" aria-live="polite">
        {EINE_STELLE.format(stunden)} Stunden im Monat
      </p>
      {tage !== null && (
        <p className="d-k mt-2">
          Das sind etwa {tage} {tage === 1 ? "Arbeitstag" : "Arbeitstage"} zu acht Stunden.
        </p>
      )}
      {leereFelder > 0 && (
        <p className="d-f mt-2" data-testid="zeitrechner-leer">
          {leereFelder === 1
            ? "Ein Feld ist leer. Gerechnet wird dort mit dem kleinsten Wert."
            : "Mehrere Felder sind leer. Gerechnet wird dort jeweils mit dem kleinsten Wert."}
        </p>
      )}
      <p className="d-f mt-4">
        Gerechnet wird nur mit Ihren Annahmen. Gemessen ist dabei nichts. Das ist die Zeit, die Ihr Team heute dafür braucht. Wie viel davon
        wegfällt, zeigt erst der Alltag in Ihrer Praxis.
      </p>
    </div>
  );
}
