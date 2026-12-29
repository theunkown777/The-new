import {
  ABGEWAEHLT,
  PLUS_ZUZAHLUNG,
  aufpreisGegenBasis,
  aufpreisText,
  eigenSpaeter,
  formatEuro,
  istFreiwillig,
  mitZuzahlungJahr,
  money,
  nurZuzahlung,
  typeLabelOf,
  zuzahlungHinweisText,
  zuzahlungLage,
  zuzahlungSummeText,
  type PatientFactors,
  type ProposalItem,
  type ProposalOption,
} from "@/lib/proposals";
import { ZUZAHLUNG_TITEL } from "@/lib/zuzahlung";
import { empfehlungJe, kostenHinweis, uiFuer } from "@/lib/patientI18n";
import { fachText } from "@/lib/fachText";
import type { Stammdaten } from "@/lib/praxisStammdaten";

// Kostenübersicht als PDF für die Patientin oder den Patienten (Knopf „Als PDF speichern“ in der Patientenansicht).
// Der Inhalt entspricht dem, was die Ansicht zeigt: alle Möglichkeiten je Position mit Art, Kassenanteil und dem Betrag,
// den die Praxis berechnet (PKV: Gesamtbetrag). Eine Erstattung von Tarif oder Zusatzversicherung steht nur als „falls“ dabei.
// Bewusst NICHT enthalten: Geburtsdatum, Versichertennummer, Nachname, Nachricht des Patienten, Zahlen der Praxis
// (Selbstzahleranteil, Volumen) und Raten. Die Software hebt nichts hervor: markiert ist nur, was der Patient gesendet
// oder die Praxis ausdrücklich vorgemerkt hat; ohne beides rechnet die Summe mit der Kassen- bzw. Regelleistung.

export const KOSTEN_EINREICHEN = "Zum Einreichen bei Zusatzversicherung oder Beihilfe geeignet; maßgeblich sind Heil- und Kostenplan bzw. Rechnung.";
/** Dieselbe Zeile für alle anderen Fachrichtungen: Den Heil- und Kostenplan gibt es nur in der Zahnarztpraxis. */
export const KOSTEN_EINREICHEN_ALLGEMEIN = "Zum Einreichen bei Zusatzversicherung oder Beihilfe geeignet; maßgeblich ist die Rechnung Ihrer Praxis.";
export const einreichenText = (dental: boolean) => (dental ? KOSTEN_EINREICHEN : KOSTEN_EINREICHEN_ALLGEMEIN);
/** Letzte Zeile des Blatts. Den Heil- und Kostenplan nennt sie nur in der Zahnarztpraxis. */
export const fussText = (dental: boolean) =>
  `Erstellt mit Sorrida aus dem Behandlungsvorschlag Ihrer Praxis. Dieses Blatt ist keine Rechnung${dental ? " und kein Heil- und Kostenplan" : ""}.`;

export interface KostenOption {
  name: string;
  art: string;
  /** Gesamtbetrag der Leistung; leer, wenn kein Preis hinterlegt ist (Kassenleistung auf Verordnung). */
  gesamt: string;
  /** „Kasse ca. 120 €“; leer, wenn die Kasse nichts übernimmt (PKV immer leer). */
  kasse: string;
  /** „Falls Ihre Zusatzversicherung zahlt, zurück ca. …“ bzw. „Falls Ihr Tarif zahlt, …“; leer ohne eingetragenen Satz. */
  zusatz: string;
  /** Betrag, den die Praxis berechnet (PKV: Gesamtbetrag) */
  eigen: string;
  /** Gesetzliche Zuzahlung, für 2026 gerechnet: der höhere Betrag („bei erster Behandlung ab 1.1.2027 …“); sonst leer. */
  eigenSpaeter: string;
  /** „Ihre Wahl“, „von Ihrer Praxis vorgemerkt“ oder leer. */
  markierung: string;
  /** Was die Möglichkeit gegenüber der Kassen- bzw. Basisleistung kostet („Aufpreis: ca. 155 € mehr als die Kassenfüllung.“); leer bei der Basis. */
  aufpreis: string;
  /** Neutraler Satz zur Einordnung („Bei kleinem Defekt eher unüblich. …“); leer ohne. */
  einordnung: string;
}
export interface KostenPosition {
  wo: string;
  titel: string;
  optionen: KostenOption[];
  /** Freiwillige Leistung, die der Patient ausdrücklich nicht möchte. */
  abgewaehlt: boolean;
}
export interface Kostenuebersicht {
  /** „Kostenübersicht zum Behandlungsvorschlag“, in den Wörtern des Fachs („… zum Beratungsvorschlag“). */
  titel: string;
  praxis: string;
  /** Anschrift und Telefon der Praxis, soweit hinterlegt. */
  praxisZeilen: string[];
  datum: string;
  /** Woher die Markierungen und die Summe stammen. */
  grundlage: "patient" | "praxis" | "kasse";
  positionen: KostenPosition[];
  summeText: string;
  summe: string;
  /** Dieselbe Summe bei erster Behandlung ab 1.1.2027, solange für 2026 gerechnet ist; sonst leer (zuzahlungSummeText). */
  summeSpaeter: string;
  /** Wort für den Betrag je Möglichkeit: „Eigenanteil“ bzw. bei PKV „Gesamtbetrag“ */
  eigenWort: string;
  /** Nur GKV; bei PKV leer (dann keine Zeile) */
  kasseText: string;
  kasseSumme: string;
  /** „Falls Ihre Zusatzversicherung zahlt, zurück ca.“ bzw. „Falls Ihr Tarif zahlt, zurück ca.“ */
  zusatzText: string;
  /** Geschätzte Erstattung für dieselbe Auswahl; leer ohne eingetragenen Satz. */
  zusatzSumme: string;
  /** Gesetzliche Zuzahlung am Jahreswechsel: welcher Tag zählt und wofür die Beträge gelten; leer, wenn es nichts zu sagen gibt. */
  zuzahlung: string;
  hinweis: string;
  einreichen: string;
  /** Letzte Zeile des Blatts (fussText). */
  fuss: string;
}

const TZ = "Europe/Berlin";

/** Der Hinweistext der Ansicht ohne den Satz zur Laufzeit des Links (im gespeicherten PDF ohne Bedeutung). */
export function hinweisText(o: { gkv: boolean; dental: boolean; therapie: boolean; fach?: string | null }): string {
  const roh = kostenHinweis(uiFuer("de", false, o.fach), { ...o, until: "x" });
  return roh.replace(/\s*Dieser Link ist gültig bis x\./, "").trim();
}

export function kostenuebersicht(a: {
  praxis: string;
  stammdaten?: Stammdaten | null;
  items: ProposalItem[];
  patient: PatientFactors;
  /** Was die Praxis im Editor gespeichert hat (TreatmentProposal.choices). */
  praxisWahl: Record<string, string>;
  /** Gesendete Auswahl des Patienten; null, solange nichts gesendet wurde. */
  patientWahl: Record<string, string> | null;
  dental: boolean;
  therapie: boolean;
  /** Fach des Vorschlags: Wörter des Fachs („Ihre Apotheke“, „Beratungsvorschlag“), lib/fachText.ts. */
  fach?: string | null;
  now?: Date;
}): Kostenuebersicht {
  const ft = (s: string) => fachText(s, a.fach);
  const items = a.items.filter((i) => i.options.length > 0);
  const now = a.now ?? new Date();
  const patient = mitZuzahlungJahr(a.patient, now);
  const gkv = patient.insurance === "GKV";
  const falls = gkv ? "Falls Ihre Zusatzversicherung zahlt, zurück ca." : "Falls Ihr Tarif zahlt, zurück ca.";
  const vorgemerkt = empfehlungJe(items, a.praxisWahl);
  const gesendet = a.patientWahl && Object.keys(a.patientWahl).length > 0 ? a.patientWahl : null;
  const grundlage: Kostenuebersicht["grundlage"] = gesendet ? "patient" : Object.keys(vorgemerkt).length ? "praxis" : "kasse";

  // Womit die Summe rechnet: Wahl des Patienten; sonst Vormerkung der Praxis; sonst die erste Option (Kassen- bzw. Regelleistung).
  // Freiwillige Selbstzahlerleistungen zählen nur, wenn sie ausdrücklich gewählt oder vorgemerkt sind.
  const gerechnet = (i: ProposalItem): ProposalOption | null => {
    if (gesendet) return i.options.find((o) => o.id === gesendet[i.key]) ?? null;
    const v = i.options.find((o) => o.id === vorgemerkt[i.key]);
    if (v) return v;
    return istFreiwillig(i) ? null : i.options[0];
  };

  const ctx = { zahn: a.dental, alle: items };
  let summe = 0, kasseSumme = 0, zusatzSumme = 0, summe2027 = 0, plus = "";
  const aufpreisZeile = (i: ProposalItem, o: ProposalOption) => {
    const x = aufpreisGegenBasis(i, o, patient, ctx);
    return x ? ft(aufpreisText(x)) : "";
  };
  const positionen = items.map((i) => {
    const g = gerechnet(i);
    if (g) {
      const m = money(g, patient);
      summe += m.eigen;
      summe2027 += money(g, { ...patient, zuzahlungJahr: 2027 }).eigen;
      if (nurZuzahlung(g, patient)) plus = PLUS_ZUZAHLUNG;
      kasseSumme += m.kasse;
      zusatzSumme += m.erstattet;
    }
    return {
      wo: i.where,
      titel: i.title,
      abgewaehlt: gesendet?.[i.key] === ABGEWAEHLT,
      optionen: i.options.map((o) => {
        const m = money(o, patient);
        const ohnePreis = nurZuzahlung(o, patient);
        const spaeter = eigenSpaeter(o, patient);
        return {
          name: o.name,
          art: typeLabelOf(o, patient.insurance),
          gesamt: ohnePreis ? "" : formatEuro(m.total),
          kasse: gkv && !ohnePreis && m.kasse > 0 ? `Kasse ca. ${formatEuro(m.kasse)}` : "",
          zusatz: !ohnePreis && m.erstattet > 0 ? `${falls} ${formatEuro(m.erstattet)}` : "",
          eigen: ohnePreis ? "gesetzliche Zuzahlung" : `ca. ${formatEuro(m.eigen)}`,
          eigenSpaeter: spaeter ? `${spaeter.bei} ca. ${formatEuro(spaeter.eigen)}` : "",
          markierung: gesendet ? (gesendet[i.key] === o.id ? "Ihre Wahl" : "") : vorgemerkt[i.key] === o.id ? ft("von Ihrer Praxis vorgemerkt") : "",
          aufpreis: aufpreisZeile(i, o),
          einordnung: o.einordnung ? ft(o.einordnung) : "",
        };
      }),
    };
  });

  // Gesetzliche Zuzahlung am Jahreswechsel, wie in Ansicht und Schreiben; die Summen zu genau der Auswahl von oben
  const lage = zuzahlungLage(items, {}, patient, now);
  const zz = lage && { ...lage, summe: { 2026: summe, 2027: summe2027 } };

  return {
    praxis: a.praxis,
    praxisZeilen: a.stammdaten ? [a.stammdaten.strasse, a.stammdaten.plzOrt, a.stammdaten.telefon ? `Telefon ${a.stammdaten.telefon}` : ""].map((x) => x.trim()).filter(Boolean) : [],
    datum: now.toLocaleDateString("de-DE", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }),
    grundlage,
    positionen,
    summeText:
      grundlage === "patient"
        ? `${gkv ? "Ihr Eigenanteil" : "Gesamtbetrag"} für Ihre gesendete Wahl`
        : grundlage === "praxis"
          ? ft(`${gkv ? "Ihr Eigenanteil" : "Gesamtbetrag"} nach Vormerkung Ihrer Praxis; wo nichts vorgemerkt ist, mit der Kassen- bzw. Regelleistung gerechnet`)
          : `${gkv ? "Ihr Eigenanteil" : "Gesamtbetrag"} mit der ${gkv ? "Kassen- bzw. Regelleistung" : "jeweils ersten Möglichkeit"} gerechnet (noch keine Wahl gesendet)`,
    titel: ft("Kostenübersicht zum Behandlungsvorschlag"),
    summe: `ca. ${formatEuro(summe)}${plus}`,
    summeSpaeter: zuzahlungSummeText(zz, plus),
    eigenWort: gkv ? "Eigenanteil" : "Gesamtbetrag",
    kasseText: gkv ? "Das übernimmt Ihre Kasse voraussichtlich" : "",
    kasseSumme: gkv ? `ca. ${formatEuro(kasseSumme)}` : "",
    zusatzText: falls,
    zusatzSumme: zusatzSumme > 0 ? formatEuro(zusatzSumme) : "",
    zuzahlung: zz ? `${ZUZAHLUNG_TITEL}: ${zuzahlungHinweisText(zz)}` : "",
    hinweis: hinweisText({ gkv, dental: a.dental, therapie: a.therapie, fach: a.fach }),
    einreichen: ft(einreichenText(a.dental)),
    fuss: ft(fussText(a.dental)),
  };
}
