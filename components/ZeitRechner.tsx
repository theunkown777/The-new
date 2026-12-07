"use client";

import { useState } from "react";

const EINE_STELLE = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const GANZ = new Intl.NumberFormat("de-DE");
/** Wochen je Monat, wie bisher gerechnet (52 Wochen / 12 Monate, gerundet). */
const WOCHEN_JE_MONAT = 4.3;

type Feld = "gespraeche" | "rueckfragen" | "minuten" | "schreiben";

const FELDER: { id: Feld; label: string; min: number; max: number; step: number; start: number; einheit: string }[] = [
  { id: "gespraeche", label: "Gespräche pro Woche mit Kosten- oder Selbstzahlerfragen", min: 5, max: 150, step: 5, start: 25, einheit: "" },
  { id: "rueckfragen", label: "davon mit Rückfrage am Tresen oder Telefon", min: 0, max: 100, step: 10, start: 50, einheit: "%" },
  { id: "minuten", label: "Minuten je Rückfrage", min: 2, max: 20, step: 1, start: 6, einheit: "Minuten" },
  { id: "schreiben", label: "Minuten für Kostenschätzung und Schreiben von Hand", min: 0, max: 20, step: 1, start: 8, einheit: "Minuten" },
];

/** Eingabe als Zahl innerhalb der Grenzen; leer oder ungültig zählt der kleinste Wert. */
function wert(text: string, min: number, max: number): number {
  const n = Number(text.replace(",", "."));
  if (!Number.isFinite(n) || text.trim() === "") return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

// Zeitrechner für Praxen (/rechner#zeit): rechnet nur mit den Annahmen der Praxis, gemessen ist nichts. Gleiche Felder,
// Grenzen und Formel wie bisher: Gespräche × 4,3 Wochen × (Anteil mit Rückfrage × Minuten je Rückfrage + Minuten fürs
// Schreiben). Der Rechenweg steht ausgeschrieben da, darunter das Ergebnis. Nichts schwebt, nichts läuft.
export function ZeitRechner() {
  const [eingabe, setEingabe] = useState<Record<Feld, string>>(
    () => Object.fromEntries(FELDER.map((f) => [f.id, String(f.start)])) as Record<Feld, string>,
  );
  const z = Object.fromEntries(FELDER.map((f) => [f.id, wert(eingabe[f.id], f.min, f.max)])) as Record<Feld, number>;
  const minutenProMonat = Math.round(z.gespraeche * WOCHEN_JE_MONAT * ((z.rueckfragen / 100) * z.minuten + z.schreiben));
  const stunden = Math.round((minutenProMonat / 60) * 10) / 10;
  const tage = Math.max(1, Math.round(stunden / 8));

  return (
    <div id="zeitrechner" className="d-text scroll-mt-6" data-testid="zeitrechner">
      <p className="d-g">Tragen Sie Ihre eigenen Zahlen ein. Der Rechner zeigt, wie viel Zeit Ihr Team heute für Rückfragen zu Kosten und fürs Schreiben von Hand braucht.</p>
      <div className="mt-6 border-t border-tinte">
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
      <p className="d-k mt-2">
        Das sind etwa {tage} {tage === 1 ? "Arbeitstag" : "Arbeitstage"} zu acht Stunden.
      </p>
      <p className="d-f mt-4">Gerechnet wird nur mit Ihren Annahmen. Gemessen ist dabei nichts.</p>
    </div>
  );
}
