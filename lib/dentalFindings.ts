// Zahnbefunde und FDI-Zahnschema. Eigenes Modul ohne weitere Abhängigkeiten,
// damit das Befund-Diktat klein bleibt.

export const FINDINGS = {
  karies_klein: "Karies, 1–2 Flächen",
  karies_gross: "Karies, ab 3 Flächen",
  fuellung_defekt: "Alte Füllung defekt",
  wurzel: "Entzündeter Nerv",
  zerstoert: "Stark zerstört (Krone)",
  stift: "Wurzelbehandelt (Krone mit Stiftaufbau)",
  teilkrone: "Großer Defekt, Zahnwand erhalten (Teilkrone)",
  fehlt: "Zahn fehlt",
  fissur: "Tiefe Fissuren, kariesfrei",
} as const;
export type FindingCode = keyof typeof FINDINGS;

export const GLOBAL_FINDINGS = {
  zahnstein: "Zahnstein und Beläge",
  psi: "Parodontitis (PSI-Code 3 oder 4)",
  bruxismus: "Knirschen oder Pressen",
  raucher: "Raucher",
  bleaching: "Patient wünscht hellere Zähne",
} as const;
export type GlobalCode = keyof typeof GLOBAL_FINDINGS;

export const UPPER_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const ALL_TEETH = [...UPPER_TEETH, ...LOWER_TEETH];

export function isValidTooth(n: number): boolean {
  return ALL_TEETH.includes(n);
}

// Anzeige im Vorschlags-Editor (components/vorschlag/). FINDINGS und GLOBAL_FINDINGS bleiben für Brief, Diktat und Tests.

/**
 * Kürzel im Zahn des Zahnschemas: nur übliche Kürzel (c wie im Befundschema; f, ww, pw wie im Heil- und Kostenplan).
 * Wo es keins gibt, steht ein Punkt. Zahnärztlich und von einer ZFA gegenlesen lassen.
 */
export const BEFUND_KUERZEL: Record<FindingCode, string> = {
  karies_klein: "c", karies_gross: "c", fuellung_defekt: "•", wurzel: "•",
  zerstoert: "ww", stift: "•", teilkrone: "pw", fehlt: "f", fissur: "•",
};

/**
 * Befund-Knöpfe unter dem Zahnschema, in dieser Reihenfolge. „knopf“ bei jeder Breite (mit „klein“ als zweiter Zeile),
 * derselbe Wortlaut wie in der Zeile „Eingetragen“. Der zugängliche Name ist immer „knopf“ und „klein“.
 */
export const BEFUND_KNOPF: readonly { code: FindingCode | ""; knopf: string; klein?: string }[] = [
  { code: "", knopf: "Kein Befund" },
  { code: "karies_klein", knopf: "Karies, 1–2 Flächen" },
  { code: "karies_gross", knopf: "Karies, ab 3 Flächen" },
  { code: "fuellung_defekt", knopf: "Alte Füllung defekt" },
  { code: "wurzel", knopf: "Entzündeter Nerv" },
  { code: "zerstoert", knopf: "Stark zerstört", klein: "Krone" },
  { code: "stift", knopf: "Wurzelbehandelt", klein: "Krone mit Stiftaufbau" },
  { code: "teilkrone", knopf: "Großer Defekt, Zahnwand erhalten", klein: "Teilkrone" },
  { code: "fehlt", knopf: "Zahn fehlt" },
  { code: "fissur", knopf: "Tiefe Fissuren, kariesfrei" },
];

/**
 * Weiche Trennstellen (U+00AD) an der Wortfuge für lange Wörter auf den Befund-Knöpfen. Am schmalen Handy (360 px) passt
 * „Wurzelbehandelt“ nicht in die halbe Breite; ohne Trennstelle trennt der Browser „Wurzelbehan-delt“, mit ihr
 * „Wurzel-behandelt“. Nur für die Anzeige: Der zugängliche Name bleibt „knopf“ ohne Trennzeichen.
 */
const TRENNSTELLEN: Record<string, string> = { Wurzelbehandelt: "Wurzel\u00ADbehandelt" };
export const mitTrennstellen = (text: string): string => text.replace(/[A-Za-zÄÖÜäöüß]+/g, (w) => TRENNSTELLEN[w] ?? w);

/** Kurzer Name eines Befunds für Knöpfe und die Zeile „Eingetragen“, z. B. „Stark zerstört“. */
export function befundKurzname(code: FindingCode): string {
  return BEFUND_KNOPF.find((b) => b.code === code)?.knopf ?? FINDINGS[code];
}

/** Knöpfe „Für den ganzen Mund“ und „Wunsch des Patienten“ (bleaching). */
export const GLOBAL_KNOPF: Record<GlobalCode, string> = {
  zahnstein: "Zahnstein und Beläge",
  psi: "Parodontitis (PSI 3 oder 4)",
  bruxismus: "Knirschen oder Pressen",
  raucher: "Raucher",
  bleaching: "Hellere Zähne (Bleaching)",
};
/** Befunde für den ganzen Mund; „bleaching“ ist ein Wunsch, kein Befund, und steht getrennt. */
export const GLOBAL_BEFUNDE: readonly GlobalCode[] = ["zahnstein", "psi", "bruxismus", "raucher"];

/** Zahn davor bzw. danach in der Reihenfolge des Schemas (18 … 28, dann 48 … 38); am Anfang bzw. Ende null. */
export function nachbarZahn(n: number, richtung: -1 | 1): number | null {
  const i = ALL_TEETH.indexOf(n);
  if (i < 0) return null;
  return ALL_TEETH[i + richtung] ?? null;
}

/** Zähne in der Reihenfolge des Schemas, z. B. für die Zeile „Eingetragen“. */
export function zahnReihenfolge(zaehne: string[]): number[] {
  return ALL_TEETH.filter((n) => zaehne.includes(String(n)));
}
