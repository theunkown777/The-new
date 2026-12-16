// Aufpreis einer Option gegenüber der Kassen- bzw. Basisleistung: neutrale Preisangabe (§ 630c Abs. 3 BGB),
// kein Werbewort. Eine Stelle für den deutschen Wortlaut, für Zahn, Medizin und Therapie (lib/proposals.ts
// aufpreisGegenBasis rechnet den Fall aus). Ohne Abhängigkeiten, damit auch lib/i18n diese Datei nutzen kann.

/** Womit verglichen wird: GKV Kassenfüllung, Kassenleistung, Regelversorgung; PKV Basisleistung, Basisversorgung. */
export type AufpreisBezug = "kassenfuellung" | "kassenleistung" | "regelversorgung" | "basisleistung" | "basisversorgung";

export type Aufpreis =
  /** Kasse bzw. Basis trägt einen Anteil, die Option kostet so viel mehr. */
  | { art: "mehr"; betrag: number; bezug: AufpreisBezug }
  /** GKV, eigene Zusatz-Position; `mitKasse`: die Hauptposition hat eine Kassenleistung. */
  | { art: "zusaetzlich"; betrag: number; mitKasse: boolean }
  /** GKV, IGeL oder Privatleistung: ganz selbst gezahlt; `zuzahlungHinweis`: mit Verordnung nur die gesetzliche Zuzahlung. */
  | { art: "ohneKasse"; betrag: number; zuzahlungHinweis: boolean }
  /** PKV ohne Vergleich: Betrag und Hinweis auf den Tarif. */
  | { art: "tarif"; betrag: number; zusatz: boolean; ohneErstattung: boolean }
  /** Fester Satz ohne Betrag (kein belegbarer Betrag). */
  | { art: "fest"; text: string };

/** Aufpreis mit Betrag (alles außer dem festen Satz); die Übersetzungen der Patientenansicht bauen daraus ihren Satz. */
export type AufpreisMitBetrag = Exclude<Aufpreis, { art: "fest" }>;

/** Womit verglichen wird, auf Deutsch (auch für die Einfache Sprache, lib/i18n/de-einfach.ts). */
export const AUFPREIS_BEZUG: Record<AufpreisBezug, string> = {
  kassenfuellung: "die Kassenfüllung",
  kassenleistung: "die Kassenleistung",
  regelversorgung: "die Regelversorgung",
  basisleistung: "die Basisleistung",
  basisversorgung: "die Basisversorgung",
};

/**
 * Hinweis bei Privatversicherten, wo der Kassentext nicht passt (lib/medicalProposals.ts). Er steht nicht noch einmal unter
 * einer Aufpreis-Zeile, die den Tarif schon nennt („Ob Ihre Versicherung etwas erstattet, hängt von Ihrem Tarif ab.“).
 */
export const TARIF_HINWEIS = "Ob Ihre Versicherung zahlt, hängt von Ihrem Tarif ab. Bitte vorher fragen.";

/** Steht der Hinweis „Kasse: …“ bzw. der Tarif-Hinweis neben dieser Aufpreis-Zeile? Nein, wenn er nur wiederholt, was sie sagt. */
export function hinweisNebenAufpreis(hinweis: string | undefined, a: Aufpreis | null | undefined): string | undefined {
  if (!hinweis) return undefined;
  if (hinweis === TARIF_HINWEIS && a?.art === "tarif" && !a.ohneErstattung) return undefined;
  return hinweis;
}

/** Zuzahlungs-Satz neben einer Leistung ohne Kassenanteil, wenn es dieselbe Leistung auf Verordnung gibt. */
export const ZUZAHLUNG_HINWEIS = "Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind.";

/** Deutscher Satz zum Aufpreis; `betragText` formatiert den Betrag (z. B. „ca. 155 €“). */
export function aufpreisSatz(a: Aufpreis, betragText: (n: number) => string): string {
  switch (a.art) {
    case "mehr":
      return `Aufpreis: ${betragText(a.betrag)} mehr als ${AUFPREIS_BEZUG[a.bezug]}.`;
    case "zusaetzlich":
      return `${a.mitKasse ? "Zusätzlich zur Kassenleistung" : "Zusätzlich"}: Sie zahlen ${betragText(a.betrag)} selbst.`;
    case "ohneKasse":
      return `Ohne Kassenanteil: Sie zahlen ${betragText(a.betrag)} ganz selbst.${a.zuzahlungHinweis ? ` ${ZUZAHLUNG_HINWEIS}` : ""}`;
    case "tarif": {
      const satz = a.ohneErstattung
        ? `Sie zahlen ${betragText(a.betrag)} selbst. Versicherungen erstatten das nicht.`
        : `Sie zahlen ${betragText(a.betrag)}. Ob Ihre Versicherung etwas erstattet, hängt von Ihrem Tarif ab.`;
      return a.zusatz ? `Zusätzlich: ${satz}` : satz;
    }
    case "fest":
      return a.text;
  }
}
