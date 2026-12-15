// Rechnung des Zeit-Rechners (/rechner#zeit, components/ZeitRechner.tsx). Rein, ohne React, damit sie prüfbar ist
// (lib/zeitRechner.test.ts). Gerechnet wird nur mit den Annahmen der Praxis, gemessen ist nichts.
// Formel: Gespräche × 4,3 Wochen × (Anteil mit Rückfrage × Minuten je Rückfrage + Minuten fürs Schreiben).

/** Wochen je Monat (52 Wochen / 12 Monate, gerundet). */
export const WOCHEN_JE_MONAT = 4.3;

export type ZeitFeld = "gespraeche" | "rueckfragen" | "minuten" | "schreiben";

export const ZEIT_FELDER: { id: ZeitFeld; label: string; min: number; max: number; step: number; start: number; einheit: string }[] = [
  { id: "gespraeche", label: "Gespräche pro Woche mit Kosten- oder Selbstzahlerfragen", min: 5, max: 150, step: 5, start: 25, einheit: "" },
  { id: "rueckfragen", label: "davon mit Rückfrage am Tresen oder Telefon", min: 0, max: 100, step: 10, start: 50, einheit: "%" },
  { id: "minuten", label: "Minuten je Rückfrage", min: 2, max: 20, step: 1, start: 6, einheit: "Minuten" },
  { id: "schreiben", label: "Minuten für Kostenschätzung und Schreiben von Hand", min: 0, max: 20, step: 1, start: 8, einheit: "Minuten" },
];

/** Eingabe als Zahl innerhalb der Grenzen; leer oder ungültig zählt der kleinste Wert. */
export function zeitWert(text: string, min: number, max: number): number {
  const n = Number(text.replace(",", "."));
  if (!Number.isFinite(n) || text.trim() === "") return min;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Die Startwerte der Felder, als Text wie im Formular. */
export const zeitStart = (): Record<ZeitFeld, string> => Object.fromEntries(ZEIT_FELDER.map((f) => [f.id, String(f.start)])) as Record<ZeitFeld, string>;

export interface ZeitErgebnis {
  /** die Werte, mit denen gerechnet wurde (leere Felder mit dem kleinsten Wert) */
  werte: Record<ZeitFeld, number>;
  minutenProMonat: number;
  /** Stunden im Monat, auf eine Stelle gerundet */
  stunden: number;
  /** Arbeitstage zu acht Stunden; null unter acht Stunden (dann kein Satz zu Arbeitstagen) */
  tage: number | null;
  /** mindestens ein Feld ist leer */
  leer: boolean;
  /** wie viele Felder leer sind */
  leereFelder: number;
}

export function zeitRechnen(eingabe: Record<ZeitFeld, string>): ZeitErgebnis {
  const werte = Object.fromEntries(ZEIT_FELDER.map((f) => [f.id, zeitWert(eingabe[f.id] ?? "", f.min, f.max)])) as Record<ZeitFeld, number>;
  const minutenProMonat = Math.round(werte.gespraeche * WOCHEN_JE_MONAT * ((werte.rueckfragen / 100) * werte.minuten + werte.schreiben));
  const stunden = Math.round((minutenProMonat / 60) * 10) / 10;
  const tage = stunden < 8 ? null : Math.round(stunden / 8);
  const leereFelder = ZEIT_FELDER.filter((f) => (eingabe[f.id] ?? "").trim() === "").length;
  return { werte, minutenProMonat, stunden, tage, leer: leereFelder > 0, leereFelder };
}
