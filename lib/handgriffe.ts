// Was das Praxisteam mit Sorrida abgibt, Schritt für Schritt: „Mit Sorrida“ und „Ohne Sorrida“ nebeneinander.
// Steht auf der Startseite im Teil „So läuft es, und was Ihr Team abgibt“ (components/website/Handgriffe.tsx).
// Regeln: keine Zahlen zur Zeitersparnis, keine Automatik, keine absoluten Wörter ohne Beleg.
// „Mit Sorrida“ höchstens zwei kurze Sätze, „Ohne Sorrida“ höchstens zehn Wörter.
//
// Belege im Code, je Schritt:
// - Gespräch: Anlass und Leistungen aus lib/specialties.ts, Preise der Praxis über resolvePrices (lib/proposals.ts)
//   bzw. resolveMed (lib/practiceMed.ts).
// - Kosteninformation: Kassenleistung zuerst (kasseZuerst in lib/proposals.ts), Hinweis „wann die Kasse zahlt“ aus
//   dem Feld kasseWenn, das nur ein Teil der Optionen hat (darum „wo bekannt“), Link mit QR-Code in
//   components/PatientLinkPanel.tsx.
// - Antwort: Bestätigung mit Namen (components/SignAgreement.tsx), Eingang mit VORSCHLAG_INTERESSE und
//   VORSCHLAG_RUECKRUF (lib/eingang.ts).
// - Vereinbarung: Druck über app/api/proposals/[id]/einverstaendnis, Vermerk über app/api/proposals/[id]/vermerk.
// - Vor der Abrechnung: lib/billingCheck.ts (ohne_vereinbarung, ohne_rechnung).

export type HandgriffGruppe = "zahn" | "arzt" | "therapie" | "andere";

export interface Handgriff {
  schritt: string;
  mit: string;
  ohne: string;
}

/** Schrittnamen, auch für die Vorschau (Paket 3). */
export const HANDGRIFF_SCHRITTE = ["Gespräch", "Kosteninformation", "Antwort", "Vereinbarung", "Vor der Abrechnung"] as const;

/** Fassung der Startseite, für alle Fächer. */
const STARTSEITE: Handgriff[] = [
  {
    schritt: "Gespräch",
    mit: "Sie wählen im Gespräch den Anlass, zum Beispiel einen Check-up. Sorrida setzt die Leistungen mit Ihren Preisen ein.",
    ohne: "Vorlage suchen, Leistungen und Preise von Hand eintragen.",
  },
  {
    schritt: "Kosteninformation",
    mit: "Ihr Team prüft die Beträge und gibt sie mit, gedruckt oder als Link mit QR-Code. Die Kassenleistung steht zuerst, wo bekannt mit dem Hinweis, wann die Kasse doch zahlt.",
    ohne: "Kasse und Selbstzahlerleistungen am Tresen und am Telefon erklären.",
  },
  {
    schritt: "Antwort",
    mit: "Der Patient wählt zu Hause und bestätigt mit seinem Namen. Antworten und Rückrufwünsche kommen gesammelt im Eingang an.",
    ohne: "Rückrufe auf Zetteln und in Listen nachhalten.",
  },
  {
    schritt: "Vereinbarung",
    mit: "Ihr Team druckt die Vereinbarung mit Leistung und Betrag. Nach der Unterschrift vermerkt es das in Sorrida.",
    ohne: "Formular ausfüllen, Leistung und Betrag abschreiben.",
  },
  {
    schritt: "Vor der Abrechnung",
    mit: "Die Prüfung zeigt, wo der Vermerk zur Unterschrift fehlt. Sie zeigt auch Angenommenes, das noch nicht als abgerechnet markiert ist.",
    ohne: "Akten einzeln durchsehen.",
  },
];

/**
 * Die fünf Schritte mit „Mit Sorrida“ und „Ohne Sorrida“. Ohne Gruppe: Fassung der Startseite für alle Fächer.
 * Paket 3 ergänzt die Fassungen je Fachgruppe; bis dahin gilt für jede Gruppe die Fassung der Startseite.
 */
export function handgriffe(gruppe?: HandgriffGruppe): Handgriff[] {
  void gruppe;
  return STARTSEITE.map((h) => ({ ...h }));
}
