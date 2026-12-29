// Alle Abrechnungsarten, die in deutschen Praxen vorkommen, mit Fachsprache,
// Rechenweg, Fristen und den Stellen, auf die zu achten ist. Inhalt ist Fachwissen zum Nachschlagen, keine Rechtsberatung;
// verbindlich sind die jeweiligen Gebührenordnungen und Verträge.

import type { Gebuehrenwerk } from "@/lib/gebuehren";
import { RECALL_RULES } from "@/lib/recall";

export type ArtId = "apotheke" | "klinik_wahl" | "heilpraktiker" | "gkv_ebm" | "gkv_bema" | "zahnersatz" | "pkv_goae" | "pkv_goz" | "beihilfe" | "igel" | "mehrkosten_zahn" | "bg" | "heilmittel" | "hebamme" | "selbstzahler_therapie" | "pflege" | "hilfsmittel";

export interface Abrechnungsart {
  id: ArtId;
  name: string;
  werk?: Gebuehrenwerk;
  zahler: string;
  /** Wie der Betrag entsteht, in einem Satz. */
  rechenweg: string;
  /** Fristen und Formvorschriften. */
  regeln: string[];
  /** Fachbegriffe, die in diesem Bereich jeder kennen muss. */
  begriffe: [string, string][];
  /** Wo Praxen Geld verlieren und was Sorrida dagegen tut. */
  geldhebel: { problem: string; massnahme: string; inSorrida?: string }[];
}

// Zuzahlung bei Rezepten, Heilmitteln und Hilfsmitteln: welcher Tag zählt, steht mit Quellen in lib/zuzahlung.ts.
export const ARTEN: Record<ArtId, Abrechnungsart> = {
  apotheke: {
    id: "apotheke",
    name: "Apotheke: Rezepte, Dienstleistungen, Hilfsmittel",
    zahler: "Krankenkasse über das Apothekenrechenzentrum; Kunde zahlt Zuzahlung, Selbstmedikation und Freiwahl",
    rechenweg: "Rezeptarzneimittel nach Arzneimittelpreisverordnung (Festzuschlag plus prozentualer Zuschlag) abzüglich Kassenabschlag; pharmazeutische Dienstleistungen und Impfungen nach eigener Vergütungsvereinbarung über den Nacht- und Notdienstfonds bzw. die Kasse.",
    regeln: ["Rezepte (E-Rezept) monatlich über das Rechenzentrum abrechnen", "Zuzahlung 10 %, mindestens 5 €, höchstens 10 € je Packung; wird das Rezept ab 1.1.2027 eingelöst, mindestens 7,50 €, höchstens 15 € (es zählt der Tag der Einlösung); Befreiungen prüfen", "Hilfsmittel nur mit Vertrag der jeweiligen Kasse (Präqualifizierung)", "pDL nur mit dokumentierter Leistung und Unterschrift des Kunden"],
    begriffe: [["AMPreisV", "Arzneimittelpreisverordnung, regelt Preise verschreibungspflichtiger Mittel"], ["Kassenabschlag", "Rabatt der Apotheke an die Krankenkasse je Packung"], ["pDL", "pharmazeutische Dienstleistung nach § 129 Abs. 5e SGB V"], ["Retaxation", "Kasse kürzt die Vergütung wegen Formfehlern auf dem Rezept"], ["Präqualifizierung", "Nachweis, dass die Apotheke bestimmte Hilfsmittel abgeben darf"]],
    geldhebel: [
      { problem: "Anspruch auf pharmazeutische Dienstleistungen ist in der Apotheke nicht erfasst", massnahme: "Voraussetzungen in der Akte festhalten (z. B. fünf oder mehr Dauermedikamente)", inSorrida: "Sitzungstypen pDL, Termine, Akte mit Medikation" },
      { problem: "Retaxationen wegen Formfehlern", massnahme: "Rezept vor Abgabe prüfen", inSorrida: "geplant" },
      { problem: "Anspruch auf Pflegehilfsmittel zum Verbrauch (bis 42 € im Monat) ist dem Kunden nicht bekannt", massnahme: "Auf Nachfrage oder bei bekanntem Pflegegrad über den Anspruch informieren", inSorrida: "Angebot Pflegehilfsmittel" },
    ],
  },
  klinik_wahl: {
    id: "klinik_wahl",
    name: "Klinik: Wahlleistungen",
    werk: "GOAE",
    zahler: "Patient bzw. private Zusatzversicherung; allgemeine Krankenhausleistungen zahlt die Kasse über Fallpauschalen (DRG)",
    rechenweg: "Unterkunft (Ein-/Zweibettzimmer) nach Preisvereinbarung, wahlärztliche Leistungen nach GOÄ mit Minderung nach § 6a GOÄ.",
    regeln: ["Schriftliche Wahlleistungsvereinbarung vor Erbringung (§ 17 KHEntgG)", "Unterrichtung über Entgelte vor Abschluss", "Wahlarztkette beachten"],
    begriffe: [["DRG", "Fallpauschale für die allgemeine Krankenhausleistung"], ["Wahlleistung", "Zusatzleistung gegen gesondertes Entgelt"], ["§ 6a GOÄ", "Minderung der Gebühren bei stationären Leistungen"]],
    geldhebel: [{ problem: "Wahlleistungen werden nicht schriftlich vereinbart und sind dann nicht abrechenbar", massnahme: "Vereinbarung vor der Aufnahme auf Papier unterschreiben lassen", inSorrida: "Vorschlag mit digital bestätigter Kosteninformation" }],
  },
  heilpraktiker: {
    id: "heilpraktiker",
    name: "Heilpraktik (Selbstzahler)",
    zahler: "Patient; private Krankenversicherung, Beihilfe oder Zusatzversicherung erstatten je nach Tarif",
    rechenweg: "Freie Vereinbarung; das Gebührenverzeichnis für Heilpraktiker (GebüH) dient Versicherungen als Orientierung für die Erstattung.",
    regeln: ["Kosten vor der Behandlung in Textform nennen", "Hinweis, dass gesetzliche Kassen in der Regel nicht zahlen", "Keine Heilversprechen (Heilmittelwerbegesetz)"],
    begriffe: [["GebüH", "Gebührenverzeichnis für Heilpraktiker, Orientierung für Erstattungen"], ["Zusatzversicherung", "private Ergänzung für Naturheilverfahren"]],
    geldhebel: [{ problem: "Patienten zahlen spät oder streiten über Erstattung", massnahme: "Kosten und Erstattungsgrenzen vorher schriftlich, Rechnung mit GebüH-Bezug", inSorrida: "Vorschlag, Rechnung mit GiroCode" }],
  },
  gkv_ebm: {
    id: "gkv_ebm",
    name: "Gesetzlich versichert (EBM)",
    werk: "EBM",
    zahler: "Krankenkasse über die Kassenärztliche Vereinigung (KV)",
    rechenweg: "Punkte je Gebührenordnungsposition (GOP) × Orientierungswert (2026: 12,7404 Cent, 2027: 13,0207 Cent, regional abweichend möglich); Vergütung innerhalb des Regelleistungsvolumens (RLV/QZV), extrabudgetäre Leistungen voll.",
    regeln: ["Quartalsabrechnung an die KV; die Abgabefrist legt jede KV fest (z. B. bis zum 10. oder 15. Tag nach Quartalsende)", "Versichertenkarte je Quartal einlesen", "Ausschlüsse und Höchstwerte im EBM beachten"],
    begriffe: [["GOP", "Gebührenordnungsposition im EBM"], ["RLV/QZV", "Regelleistungs- und qualifikationsgebundenes Zusatzvolumen (Budget)"], ["extrabudgetär", "außerhalb des Budgets voll vergütet, z. B. Vorsorge, Impfungen"], ["Versichertenpauschale", "Grundpauschale je Patient und Quartal"], ["Chronikerpauschale", "Zuschlag für kontinuierlich behandelte chronisch Kranke"]],
    geldhebel: [
      { problem: "Fällige Vorsorge (Check-up, Hautkrebs-Screening, Impfungen) ist im Praxisalltag nicht sichtbar; sie wird extrabudgetär vergütet", massnahme: "Fälligkeit je Patient anzeigen", inSorrida: "Vorsorge fällig" },
      { problem: "Chroniker- und Zuschlagspositionen vergessen", massnahme: "Diagnosen mit ICD-10 in der Akte führen, Hinweise zur Abrechnung", inSorrida: "Befundmodell mit Abrechnungshinweisen" },
      { problem: "Terminausfälle senken die Fallzahl", massnahme: "Bestätigung und Erinnerung vor dem Termin", inSorrida: "Termine, Erinnerungen per E-Mail" },
    ],
  },
  gkv_bema: {
    id: "gkv_bema",
    name: "Gesetzlich versichert, Zahnarzt (BEMA)",
    werk: "BEMA",
    zahler: "Krankenkasse über die Kassenzahnärztliche Vereinigung (KZV)",
    rechenweg: "Bewertungszahl je BEMA-Position × Punktwert der jeweiligen KZV und Kassenart.",
    regeln: ["Konservierend-chirurgisch quartalsweise, Kieferbruch/KB/PAR/ZE nach Genehmigung bzw. Plan", "Mehrkostenvereinbarung bei Füllungen (§ 28 Abs. 2 SGB V) vor der Behandlung schriftlich"],
    begriffe: [["KCH", "konservierend-chirurgische Leistungen"], ["PAR", "Parodontitis-Behandlung nach PAR-Richtlinie"], ["HKP", "Heil- und Kostenplan für Zahnersatz"], ["Punktwert", "je KZV und Kassenart verhandelt"]],
    geldhebel: [
      { problem: "Mehrkosten-Füllungen ohne schriftliche Vereinbarung", massnahme: "Vereinbarung vor der Behandlung auf Papier unterschreiben lassen", inSorrida: "Behandlungsweg mit digital bestätigter Kosteninformation" },
      { problem: "PAR-Strecke nicht vollständig (UPT-Termine fehlen)", massnahme: "Recall für unterstützende Parodontitistherapie", inSorrida: "Vorsorge fällig" },
    ],
  },
  zahnersatz: {
    id: "zahnersatz",
    name: "Zahnersatz mit Festzuschuss",
    werk: "BEMA",
    zahler: "Kasse zahlt befundbezogenen Festzuschuss (bis 31.12.2026 bewilligt 60/70/75 % je Bonus, ab 1.1.2027 50/60/65 %, Härtefall 100 %), Rest der Patient",
    rechenweg: "Festzuschuss nach Befundklasse; Regelversorgung über BEMA, gleichartige Versorgung als Mischung BEMA/GOZ, andersartige komplett GOZ.",
    regeln: ["HKP vor Behandlung von der Kasse genehmigen lassen (Gültigkeit 6 Monate)", "Bonusheft prüfen (5/10 Jahre lückenlos)"],
    begriffe: [["Regelversorgung", "Standardlösung, die der Festzuschuss abbildet"], ["gleichartig", "Regelversorgung plus Zusatzleistungen, Mehrkosten nach GOZ"], ["andersartig", "andere Versorgungsform, z. B. Implantat statt Brücke"], ["Härtefall", "doppelter Festzuschuss bei geringem Einkommen"]],
    geldhebel: [
      { problem: "Der Eigenanteil je Option ist für Patienten nicht klar erkennbar", massnahme: "Eigenanteil je Option verständlich zeigen", inSorrida: "Behandlungsweg, Kassen-Sockel" },
      { problem: "Bonusheft nicht geprüft, Zuschuss zu niedrig angesetzt", massnahme: "Bonus abfragen und im Vorschlag berücksichtigen", inSorrida: "Vorschlag mit Bonusstufe" },
    ],
  },
  pkv_goae: {
    id: "pkv_goae",
    name: "Privat versichert (GOÄ)",
    werk: "GOAE",
    zahler: "Patient (Rechnung), Erstattung durch private Versicherung",
    rechenweg: "Punkte × 5,82873 Cent × Steigerungsfaktor; Spannen 1,0–3,5 (persönlich), 1,0–2,5 (technisch), 1,0–1,3 (Labor).",
    regeln: ["Rechnung nach § 12 GOÄ: Datum, Nummer, Bezeichnung, Betrag, Faktor, Diagnose", "Begründung über Schwellenwert patientenbezogen", "Verjährung 3 Jahre zum Jahresende (§ 195 BGB), fällig ab Rechnungsstellung"],
    begriffe: [["Schwellenwert", "2,3 / 1,8 / 1,15 – darüber Begründungspflicht"], ["Analogabrechnung", "§ 6 Abs. 2 GOÄ: nicht aufgeführte Leistung nach gleichwertiger Position"], ["Zielleistungsprinzip", "Teilschritte einer Zielleistung nicht gesondert berechnen"], ["Abdingung", "abweichende Vereinbarung nach § 2 GOÄ"]],
    geldhebel: [
      { problem: "Pauschal 2,3-fach, obwohl Fall aufwendig war", massnahme: "Faktor nach Aufwand wählen, Begründung patientenbezogen", inSorrida: "Gebührenrechner mit Begründungshilfe" },
      { problem: "Rechnungen gehen spät raus, Zahlungen dauern", massnahme: "Rechnung am Behandlungstag, Zahlung per GiroCode, Mahnstufen", inSorrida: "Rechnungen, Portal, Bankabgleich" },
    ],
  },
  pkv_goz: {
    id: "pkv_goz",
    name: "Privat versichert, Zahnarzt (GOZ)",
    werk: "GOZ",
    zahler: "Patient, Erstattung durch private Versicherung",
    rechenweg: "Punkte × 5,62421 Cent × Faktor (1,0–3,5, Schwellenwert 2,3); Material und Labor gesondert.",
    regeln: ["Rechnung nach § 10 GOZ mit Zahnangabe", "Begründung über 2,3 patientenbezogen", "Ob ein schriftlicher Kostenplan vorab nötig ist, regeln Vertrag und Kostenträger des Patienten"],
    begriffe: [["§ 6 Abs. 1 GOZ", "Analogberechnung nicht beschriebener Leistungen"], ["Laborkosten", "nach BEB oder Laborrechnung"], ["§ 2 Abs. 3 GOZ", "Verlangensleistungen auf Wunsch, schriftlich"]],
    geldhebel: [
      { problem: "Analogleistungen werden nicht berechnet", massnahme: "Eigene Leistungen im Katalog mit Analogposition hinterlegen", inSorrida: "Katalog, Vorlagen" },
      { problem: "Begründungen fehlen, Erstattung wird gekürzt, Patient zahlt verärgert nicht", massnahme: "Begründung vor dem Druck prüfen", inSorrida: "Abrechnungsprüfung: Faktor ohne Begründung" },
    ],
  },
  beihilfe: {
    id: "beihilfe",
    name: "Beihilfe (Beamte)",
    werk: "GOAE",
    zahler: "Patient; Erstattung anteilig durch Beihilfestelle und Restkostenversicherung",
    rechenweg: "Wie GOÄ; Beihilfe erstattet in der Regel bis zum Schwellenwert, darüber nur mit Begründung.",
    regeln: ["Beihilfe-Regeln des Bundes oder Landes beachten", "Analog- und Verlangensleistungen sind nicht immer beihilfefähig. Den Patienten vorher darauf hinweisen"],
    begriffe: [["Bemessungssatz", "Anteil, den die Beihilfe erstattet (z. B. 50/70 %)"], ["beihilfefähig", "von der Beihilfe anerkannt"]],
    geldhebel: [{ problem: "Patient zahlt nicht, weil die Beihilfe kürzt", massnahme: "Vorher auf nicht beihilfefähige Anteile hinweisen", inSorrida: "Vereinbarung mit Eigenanteil" }],
  },
  igel: {
    id: "igel",
    name: "Individuelle Gesundheitsleistungen (IGeL)",
    werk: "GOAE",
    zahler: "Gesetzlich Versicherte selbst",
    rechenweg: "Nach GOÄ mit Faktor; Kassenpatienten zahlen privat.",
    regeln: ["Schriftlicher Behandlungsvertrag vor der Leistung (§ 3 Abs. 1 BMV-Ä, § 630c BGB)", "Kein Drängen, Bedenkzeit; Information über voraussichtliche Kosten in Textform"],
    begriffe: [["IGeL", "Leistung, die die Kasse nicht zahlt"], ["Behandlungsvertrag", "schriftliche Vereinbarung vor IGeL"]],
    geldhebel: [
      { problem: "IGeL wird mündlich vereinbart, Rechnung wird später bestritten", massnahme: "Vereinbarung mit Kostenangabe auf Papier unterschreiben lassen", inSorrida: "Vorschlag mit digital bestätigter Kosteninformation und Blatt zum Unterschreiben" },
      { problem: "Patient kennt Kassenregel und Preis nicht", massnahme: "Preis, Hinweis zur Kasse und Bedenkzeit schriftlich", inSorrida: "Behandlungsweg mit Kassen-Sockel" },
    ],
  },
  mehrkosten_zahn: {
    id: "mehrkosten_zahn",
    name: "Mehrkosten bei Kassenpatienten (Zahn)",
    werk: "GOZ",
    zahler: "Kasse zahlt die vergleichbare BEMA-Leistung, Patient die Differenz nach GOZ",
    rechenweg: "GOZ-Betrag der gewählten Leistung minus BEMA-Betrag der Kassenleistung.",
    regeln: ["Schriftliche Mehrkostenvereinbarung vor Behandlung (§ 28 Abs. 2 SGB V)"],
    begriffe: [["Mehrkostenregelung", "Patient wählt aufwendigere Füllung, zahlt Differenz"]],
    geldhebel: [{ problem: "Differenz falsch berechnet oder nicht vereinbart", massnahme: "Differenz zeigen und die Vereinbarung auf Papier unterschreiben lassen", inSorrida: "Behandlungsweg mit digital bestätigter Kosteninformation" }],
  },
  bg: {
    id: "bg",
    name: "Arbeits- und Wegeunfall (BG, UV-GOÄ)",
    werk: "UVGOAE",
    zahler: "Berufsgenossenschaft oder Unfallkasse",
    rechenweg: "Festbeträge der UV-GOÄ je Leistung; allgemeine oder besondere Heilbehandlung mit unterschiedlichen Sätzen; Berichte werden extra vergütet.",
    regeln: ["Durchgangsarztverfahren beachten", "Unfallbericht (F1000/F1050) zeitnah", "Abrechnung direkt mit dem Unfallversicherungsträger, nicht mit der Kasse"],
    begriffe: [["D-Arzt", "Durchgangsarzt mit Zulassung der DGUV"], ["allgemeine/besondere Heilbehandlung", "zwei Vergütungsstufen der UV-GOÄ"], ["F-Formulare", "Berichtsvordrucke der DGUV"]],
    geldhebel: [{ problem: "Arbeitsunfall wird als Kassenfall abgerechnet – die BG zahlt höher", massnahme: "Bei Anamnese nach Unfall bei der Arbeit oder auf dem Weg fragen", inSorrida: "Anamnese-Frage (Vorschlag)" }],
  },
  heilmittel: {
    id: "heilmittel",
    name: "Heilmittel (Physio, Ergo, Logo, Podologie)",
    zahler: "Krankenkasse nach Vergütungsliste; Patient zahlt Zuzahlung (10 % + 10 € je Verordnung, bei erster Behandlung ab 1.1.2027: 10 % + 15 €)",
    rechenweg: "Vergütung je Position laut bundeseinheitlicher Preisliste; Zuzahlung zieht die Praxis ein.",
    regeln: ["Verordnung nach Heilmittel-Richtlinie prüfen (Diagnosegruppe, Höchstmenge, Frequenz)", "Behandlungsbeginn innerhalb von 28 Tagen", "Abrechnung über Abrechnungszentrum oder direkt nach § 302 SGB V"],
    begriffe: [["Diagnosegruppe", "z. B. WS (Wirbelsäule), EX (Extremitäten), ZN (Zentralnervensystem)"], ["orientierende Behandlungsmenge", "übliche Anzahl Einheiten je Verordnungsfall"], ["Blankoverordnung", "Therapeut bestimmt Art und Menge (z. B. Ergo, Physio Schulter)"], ["Zuzahlung", "10 % der Kosten plus fester Betrag je Verordnung: 10 € bei erster Behandlung bis 31.12.2026, 15 € bei erster Behandlung ab 1.1.2027. Das Datum der Verordnung zählt dafür nicht (§ 8 der Verträge nach § 125 Abs. 1 SGB V)"]],
    geldhebel: [
      { problem: "Formfehler auf der Verordnung führen zu Absetzungen", massnahme: "Verordnung vor Behandlungsbeginn prüfen", inSorrida: "Prüfliste (geplant)" },
      { problem: "Zuzahlung wird nicht eingezogen", massnahme: "Zuzahlung als Rechnung mit GiroCode", inSorrida: "Rechnungen, Portal" },
      { problem: "Patient kennt Preis und Kassenregel von Selbstzahlerangeboten (z. B. Präventionskurse) nicht", massnahme: "Preis und Hinweis zur Kasse schriftlich, Bedenkzeit", inSorrida: "Vorschläge Therapie" },
    ],
  },
  hebamme: {
    id: "hebamme",
    name: "Hebammenhilfe",
    zahler: "Krankenkasse nach Hebammenhilfevertrag",
    rechenweg: "Festbeträge je Leistung und Zeiteinheit laut Hebammenhilfevertrag.",
    regeln: ["Dokumentation je Besuch", "Abrechnung über Abrechnungsstelle oder direkt"],
    begriffe: [["Hebammenhilfevertrag", "Vergütungsgrundlage nach § 134a SGB V"], ["Wegegeld", "zusätzliche Vergütung für Hausbesuche"]],
    geldhebel: [{ problem: "Wegegeld und Zuschläge (Nacht, Wochenende) vergessen", massnahme: "Zeitpunkt und Ort jeder Leistung erfassen", inSorrida: "Termine mit Standort" }],
  },
  selbstzahler_therapie: {
    id: "selbstzahler_therapie",
    name: "Privat- und Selbstzahler in der Therapie",
    zahler: "Patient; Privatversicherte reichen bei der Versicherung ein",
    rechenweg: "Freie Preisvereinbarung, oft orientiert an Beihilfesätzen bzw. GebüTh.",
    regeln: ["Preis vor Behandlung in Textform", "Privatversicherte auf Erstattungsgrenzen hinweisen"],
    begriffe: [["Beihilfesätze", "Höchstbeträge, die die Beihilfe erstattet"], ["Privatrezept", "Verordnung für Privatversicherte"]],
    geldhebel: [{ problem: "Für Privatpatienten sind keine eigenen Preise hinterlegt", massnahme: "Eigene Preisliste je Leistung", inSorrida: "Eigene Leistungen und Preise" }],
  },
  pflege: {
    id: "pflege",
    name: "Pflege (SGB XI / SGB V)",
    zahler: "Pflegekasse (Sachleistung), Krankenkasse (Behandlungspflege), Pflegebedürftige (Eigenanteil)",
    rechenweg: "Leistungskomplexe oder Zeitvergütung nach Vertrag mit den Pflegekassen.",
    regeln: ["Leistungsnachweise monatlich", "Entlastungsbetrag (§ 45b SGB XI): nicht genutzte Beträge verfallen nach Ablauf der Frist"],
    begriffe: [["Leistungskomplex", "pauschal vergütete Pflegeleistung"], ["Entlastungsbetrag", "monatlicher Betrag für Unterstützung im Alltag"]],
    geldhebel: [{ problem: "Nicht genutzter Entlastungsbetrag verfällt nach Ablauf der Frist (§ 45b SGB XI)", massnahme: "Offene Beträge je Klient anzeigen", inSorrida: "geplant" }],
  },
  hilfsmittel: {
    id: "hilfsmittel",
    name: "Hilfsmittel (Hörakustik, Optik, Sanitätshaus)",
    zahler: "Kasse zahlt Festbetrag bzw. Vertragspreis, Patient Zuzahlung und Mehrkosten",
    rechenweg: "Vertragspreis/Festbetrag der Kasse; höherwertige Versorgung gegen schriftliche Mehrkostenerklärung.",
    regeln: ["Mehrkostenerklärung schriftlich vor Versorgung (§ 33 Abs. 1 SGB V)", "Aufzahlungsfreie Versorgung muss angeboten werden", "Zuzahlung 10 %, mindestens 5 €, höchstens 10 €; bei Abgabe ab 1.1.2027 mindestens 7,50 €, höchstens 15 € (es zählt der Tag der Abgabe)"],
    begriffe: [["Festbetrag", "Höchstbetrag, den die Kasse zahlt"], ["Mehrkostenerklärung", "Patient wählt bewusst höherwertig und zahlt Differenz"]],
    geldhebel: [{ problem: "Mehrkostenerklärung fehlt oder ist unklar", massnahme: "Vergleich Kassenversorgung gegen Wunschversorgung mit Unterschrift", inSorrida: "Behandlungsweg mit Kassen-Sockel" }],
  },
};

/**
 * Gebührenwerke für den Gebührenrechner unter Abrechnung: nur die, die das Fach wirklich nutzt (Zahn: BEMA/GOZ,
 * Arzt: EBM/GOÄ, ggf. UV-GOÄ). Apotheke, Pflege, Heilmittel & Co. rechnen nicht nach Gebührenordnung: leere Liste,
 * dann gibt es keinen Rechner (und Frag Sorrida erklärt ihn nicht).
 */
export function gebuehrenwerkeFuer(fach: string | null | undefined): Gebuehrenwerk[] {
  const werke = [...new Set(artenFuer(fach).map((a) => a.werk).filter((w): w is Gebuehrenwerk => !!w))];
  return werke.includes("BEMA") || werke.includes("GOZ") ? [...new Set<Gebuehrenwerk>([...werke, "GOZ", "BEMA"])] : werke;
}

/**
 * Nach welcher Gebührenordnung die Praxis Privatrechnungen schreibt, für den Begleitbrief an die Versicherung
 * (lib/erstattungsbrief.ts): Zahnmedizin GOZ, Ärzte und Klinik GOÄ. null bei Fächern ohne GOÄ und GOZ (Heilmittel,
 * Hebamme, Pflege, Apotheke, Hilfsmittel, Heilpraktik): Dort gibt es keinen Steigerungssatz zu begründen und keinen Brief.
 */
export function briefOrdnungFuer(fach: string | null | undefined): "GOZ" | "GOAE" | null {
  const werke = gebuehrenwerkeFuer(fach);
  if (werke.includes("GOZ")) return "GOZ";
  return werke.includes("GOAE") ? "GOAE" : null;
}

/** Extrabudgetäre Vorsorge, die das Fach selbst erbringt. Fächer ohne Eintrag (z. B. Radiologie, Kardiologie) sehen den Hinweis nicht. */
const EBM_VORSORGE: Record<string, string> = {
  hausarzt: "Check-up, Hautkrebs-Screening, Impfungen",
  haut: "Hautkrebs-Screening",
  gyn: "Krebsfrüherkennung",
  uro: "Krebsfrüherkennung beim Mann",
  kinder: "U-Untersuchungen, Impfungen",
  gastro: "Darmkrebs-Früherkennung",
};

/** EBM mit den Wörtern des Fachs: Versicherten- und Chronikerpauschale gibt es nur hausärztlich und in der Kinderheilkunde. */
function ebmFuer(fach: string): Abrechnungsart {
  const a = ARTEN.gkv_ebm;
  const [vorsorge, zuschlaege, ...rest] = a.geldhebel;
  const hausaerztlich = fach === "hausarzt" || fach === "kinder";
  const beispiele = EBM_VORSORGE[fach];
  const geldhebel = [
    ...(beispiele
      ? [{ ...vorsorge, problem: `Fällige Vorsorge (${beispiele}) ist im Praxisalltag nicht sichtbar; sie wird extrabudgetär vergütet`, inSorrida: RECALL_RULES[fach] ? vorsorge.inSorrida : undefined }]
      : []),
    hausaerztlich ? zuschlaege : { ...zuschlaege, problem: "Zuschlagspositionen vergessen" },
    ...rest,
  ];
  // Fachärzte: Grundpauschale statt Versicherten- und Chronikerpauschale; „extrabudgetär“ ohne hausärztliche Beispiele.
  const begriffe = hausaerztlich
    ? a.begriffe
    : [
        ...a.begriffe
          .filter(([b]) => b !== "Versichertenpauschale" && b !== "Chronikerpauschale")
          .map(([b, text]): [string, string] => (b === "extrabudgetär" ? [b, "außerhalb des Budgets voll vergütet"] : [b, text])),
        ["Grundpauschale", "Pauschale je Patient und Quartal im Kapitel des Fachs"] as [string, string],
      ];
  return { ...a, begriffe, geldhebel };
}

/** Beihilfe in der Zahnmedizin: Rechnung nach GOZ, einzelne Positionen nach GOÄ. */
const BEIHILFE_ZAHN: Abrechnungsart = {
  ...ARTEN.beihilfe,
  rechenweg: "Wie GOZ, einzelne Positionen nach GOÄ; Beihilfe erstattet in der Regel bis zum Schwellenwert, darüber nur mit Begründung.",
};

/** Welche Abrechnungsarten für ein Fach relevant sind, wichtigste zuerst. */
export function artenFuer(fach: string | null | undefined): Abrechnungsart[] {
  // Ohne Fach wie „andere“: ärztliche Grundarten ohne hausärztliche Besonderheiten, kein stiller Rückfall auf Hausarzt oder Zahn.
  const f = fach || "andere";
  const ids: ArtId[] =
    f === "zahn" ? ["gkv_bema", "zahnersatz", "mehrkosten_zahn", "pkv_goz", "beihilfe"]
    : ["physio", "ergo", "logo", "podo"].includes(f) ? ["heilmittel", "selbstzahler_therapie"]
    : f === "hebamme" ? ["hebamme", "selbstzahler_therapie"]
    : f === "pflege" ? ["pflege"]
    : ["hoerakustik", "optik", "sanitaetshaus"].includes(f) ? ["hilfsmittel"]
    : f === "heilpraktiker" ? ["heilpraktiker"]
    : f === "apotheke" ? ["apotheke", "hilfsmittel"]
    : f === "klinik" ? ["klinik_wahl"]
    : f === "aesthetik" ? ["pkv_goae", "igel"]
    : ["chirurgie", "ortho", "hausarzt", "radiologie"].includes(f) ? ["gkv_ebm", "pkv_goae", "beihilfe", "igel", "bg"]
    : ["gkv_ebm", "pkv_goae", "beihilfe", "igel"];
  return ids.map((i) => (i === "gkv_ebm" ? ebmFuer(f) : i === "beihilfe" && f === "zahn" ? BEIHILFE_ZAHN : ARTEN[i]));
}

/** Rechnet das Fach Kassenleistungen über die Kassenärztliche Vereinigung ab (EBM)? Nicht Zahnmedizin (KZV), Therapie, Pflege usw. */
export function rechnetUeberKv(fach: string | null | undefined): boolean {
  return artenFuer(fach).some((a) => a.id === "gkv_ebm");
}

/**
 * Über wen das Fach mit den Kassen abrechnet, für Sätze wie „Abgerechnet wird weiter über Ihre Praxissoftware bzw. die KZV“
 * (ueber) und „Fragen zur Abrechnung beantwortet Ihre KZV“ (wer). Zahnmedizin: KZV, Vertragsärzte: KV, Apotheke:
 * Apothekenrechenzentrum, Pflege: Pflegekasse, Heilmittel, Hebamme und Hilfsmittel: Krankenkasse oder Abrechnungszentrum.
 * null, wenn das Fach nur privat abrechnet (Heilpraktiker, Ästhetik, Wahlleistungen der Klinik) oder kein Fach gesetzt ist.
 */
export function abrechnungsStelle(fach: string | null | undefined): { ueber: string; wer: string } | null {
  if (!fach) return null;
  const ids = new Set(artenFuer(fach).map((a) => a.id));
  if (ids.has("gkv_bema")) return { ueber: "die KZV", wer: "Ihre KZV" };
  if (ids.has("gkv_ebm")) return { ueber: "die KV", wer: "Ihre KV" };
  if (ids.has("apotheke")) return { ueber: "Ihr Apothekenrechenzentrum", wer: "Ihr Apothekenrechenzentrum" };
  if (ids.has("pflege")) return { ueber: "die Pflegekasse oder Ihr Abrechnungszentrum", wer: "die Pflegekasse oder Ihr Abrechnungszentrum" };
  if (ids.has("heilmittel") || ids.has("hebamme") || ids.has("hilfsmittel")) return { ueber: "die Krankenkasse oder Ihr Abrechnungszentrum", wer: "die Krankenkasse oder Ihr Abrechnungszentrum" };
  return null;
}
