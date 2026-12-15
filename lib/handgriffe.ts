// Was das Praxisteam mit Sorrida abgibt, Schritt für Schritt: „Mit Sorrida“ und „Ohne Sorrida“ nebeneinander.
// Steht auf der Startseite im Teil „So läuft es, und was Ihr Team abgibt“ und auf jeder Fachseite im Teil
// „Was Ihr Team abgibt“ (components/website/Handgriffe.tsx, components/Entlastung.tsx).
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

/** Schrittnamen, auch für die Vorschau (components/VorschauDemo.tsx). */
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

/** Auf den Fachseiten: der Anlass ohne Beispiel, das nur auf der Startseite passt. */
const GESPRAECH: Handgriff = { ...STARTSEITE[0], mit: "Sie wählen im Gespräch den Anlass. Sorrida setzt die Leistungen mit Ihren Preisen ein." };

/**
 * Was je Fachgruppe anders ist als auf der Startseite. Belege:
 * - zahn: Befund je Zahn am Zahnschema (Fachseite, ProposalEditor). Kassenleistung (Regelversorgung) zuerst, die
 *   Alternativen mit Eigenanteil (kasseZuerst, money in lib/proposals.ts). Heil- und Kostenplan und
 *   Mehrkostenvereinbarung erstellt die Praxis in ihrer Praxissoftware (Hinweis im ProposalEditor, Schritt „hkp“ in
 *   lib/nextSteps.ts); in Sorrida vermerkt das Team die Unterschrift (app/api/proposals/[id]/vermerk).
 * - therapie: Leistung auf Rezept zuerst mit der gesetzlichen Zuzahlung (heilmittelPauschale, § 32 und § 61 SGB V).
 *   Das Dokument heißt Privatvereinbarung (vereinbarungFuer in lib/fachprofile.ts, Schritt „igel“ in lib/nextSteps.ts).
 * - arzt: Das Dokument heißt IGeL-Vereinbarung (vereinbarungFuer in lib/fachprofile.ts).
 */
const JE_GRUPPE: Record<HandgriffGruppe, Partial<Record<(typeof HANDGRIFF_SCHRITTE)[number], Partial<Handgriff>>>> = {
  zahn: {
    Gespräch: { mit: "Sie wählen im Gespräch den Befund am Zahnschema. Sorrida setzt die Leistungen mit Ihren Preisen ein." },
    Kosteninformation: {
      mit: "Ihr Team prüft die Beträge und gibt sie mit, gedruckt oder als Link mit QR-Code. Die Kassenleistung (Regelversorgung) steht zuerst, die Alternativen mit Eigenanteil daneben.",
      ohne: "Festzuschuss, Eigenanteil und Mehrkosten am Tresen erklären.",
    },
    Vereinbarung: {
      mit: "Heil- und Kostenplan und Mehrkostenvereinbarung kommen aus Ihrer Praxissoftware. In Sorrida vermerkt Ihr Team die Unterschrift.",
      ohne: "Unterschriften auf Papier einzeln nachhalten.",
    },
  },
  therapie: {
    Kosteninformation: {
      mit: "Ihr Team prüft die Beträge und gibt sie mit, gedruckt oder als Link mit QR-Code. Die Leistung auf Rezept steht zuerst, mit der gesetzlichen Zuzahlung.",
      ohne: "Zuzahlung und Selbstzahler-Einheiten am Tresen erklären.",
    },
    Vereinbarung: { mit: "Ihr Team druckt die Privatvereinbarung mit Leistung und Betrag. Nach der Unterschrift vermerkt es das in Sorrida." },
  },
  arzt: {
    Kosteninformation: { ohne: "Kassenleistung und IGeL am Tresen und am Telefon erklären." },
    Vereinbarung: { mit: "Ihr Team druckt die IGeL-Vereinbarung mit Leistung und Betrag. Nach der Unterschrift vermerkt es das in Sorrida." },
  },
  andere: {},
};

/**
 * Die fünf Schritte mit „Mit Sorrida“ und „Ohne Sorrida“. Ohne Gruppe: Fassung der Startseite für alle Fächer.
 * Mit Gruppe: Fassung der Fachseite (Teil „Was Ihr Team abgibt“), in den Wörtern der Fachgruppe.
 */
export function handgriffe(gruppe?: HandgriffGruppe): Handgriff[] {
  if (!gruppe) return STARTSEITE.map((h) => ({ ...h }));
  return [GESPRAECH, ...STARTSEITE.slice(1)].map((h) => ({ ...h, ...JE_GRUPPE[gruppe][h.schritt as (typeof HANDGRIFF_SCHRITTE)[number]] }));
}
