// Muster für Regeltexte mit Zahlen oder eingebetteten Texten. Die Muster
// passen auf die deutschen Texte aus lib/proposals.ts und
// lib/medicalProposals.ts; jede Sprache liefert zu jedem Muster die Übersetzung.
// Hinweise der Art „warn“ richten sich nur an die Praxis und haben kein Muster und keine Übersetzung.

export const PATTERNS = {
  /** „Zahn 36“ */
  tooth: /^Zahn (\d\d)$/,
  /** „Zähne 35, 36“ */
  teeth: /^Zähne (\d\d(?:, \d\d)*)$/,
  /** „3 Zähne fehlen“ */
  nMissing: /^(\d+) Zähne fehlen$/,
  bridgeUnitsStandard: /^Brücke \((\d+) Glieder\), Regelversorgung$/,
  bridgeUnitsCeramic: /^Vollkeramik-Brücke \((\d+) Glieder\)$/,
  bridgeUnitsMetalCeramic: /^Metallkeramik-Brücke \((\d+) Glieder, verblendet\)$/,
  bridgeUnitsMetalCeramicFull: /^Vollverblendete Metallkeramik-Brücke \((\d+) Glieder\)$/,
  bridgeUnitsPrivate: /^Brücke \((\d+) Glieder\), Standardausführung$/,
  nImplants: /^(\d+) Implantate mit Kronen$/,
  /** Eingebettet: Ort der Brücke („Zahn 36“, „Zähne 35, 36“). */
  notNeededWithBridge: /^Entfällt bei einer Brücke \((.+)\)$/,
  abutmentNote:
    /^Wird dieser Zahn Pfeiler einer Brücke \((.+)\), ist seine Krone dort enthalten\. Eine eigene Krone kommt nur dazu, wenn die Lücke anders versorgt wird\.$/,
  neighboursHealthy: /^Die Nachbarzähne (\d\d(?:, \d\d)*) und (\d\d) haben keinen Befund\. Für eine Brücke werden sie beschliffen, für ein Implantat nicht\.$/,
  /** Arztpraxen: Altersgrenze der Kassenleistung, danach ggf. der Hinweis des Angebots. */
  coveredOnlyFromAge: /^Kassenleistung erst ab (\d+) Jahren\.(?: (.+))?$/,
  coveredFromAge: /^Kassenleistung ab (\d+) Jahren\.(?: (.+))?$/,
  coveredUntilBirthday: /^Kassenleistung bis zum (\d+)\. Geburtstag\.(?: (.+))?$/,
  coveredFromToAge: /^Kassenleistung von (\d+) bis (\d+) Jahren\.(?: (.+))?$/,
} as const;

export type PatternId = keyof typeof PATTERNS;
export const PATTERN_IDS = Object.keys(PATTERNS) as PatternId[];
