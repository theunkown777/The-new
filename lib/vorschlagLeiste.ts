// Reine Regeln für die Schritte und die Leiste unten im Vorschlags-Editor (components/ProposalEditor.tsx):
// wann ein Schritt fertig ist, was die Leiste als Stand zeigt und was beim Speichern noch fehlt.
import { ABGEWAEHLT, chosenOption, istFreiwillig, type ProposalItem } from "@/lib/proposals";

/** Mindestlänge des Kürzels im Schnellvorschlag (wie die Prüfung des Servers). */
export const KUERZEL_MIN = 2;

export type SchrittFertig = { 1: boolean; 2: boolean };

/** Fertig heißt: 1 = Patient oder Kürzel da; 2 = mindestens ein Befund oder Anlass. Schritt 3 ist nie „fertig“. */
export function schritteFertig(a: { schnell: boolean; kuerzel: string; patientId: string; eintraege: number }): SchrittFertig {
  return {
    1: a.schnell ? a.kuerzel.trim().length >= KUERZEL_MIN : !!a.patientId,
    2: a.eintraege > 0,
  };
}

/** Hauptpunkte (ohne Zusatzleistungen), die noch nicht entschieden sind: freiwillig, ohne Wahl und nicht abgewählt. */
export function nochNichtEntschieden(items: ProposalItem[], choices: Record<string, string>): number {
  return items.filter((it) => !it.zusatz && istFreiwillig(it) && choices[it.key] !== ABGEWAEHLT && !chosenOption(it, choices)).length;
}

const zahlWort = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

/** Stand in der Leiste: „4 Behandlungen · 1 noch nicht entschieden“, „2 Anlässe“ oder „Noch nichts eingetragen“. */
export function leisteStand(items: ProposalItem[], choices: Record<string, string>, dental: boolean): string {
  const haupt = items.filter((it) => !it.zusatz).length;
  if (haupt === 0) return "Noch nichts eingetragen";
  const offen = nochNichtEntschieden(items, choices);
  const teile = [dental ? zahlWort(haupt, "Behandlung", "Behandlungen") : zahlWort(haupt, "Anlass", "Anlässe")];
  if (offen > 0) teile.push(`${offen} noch nicht entschieden`);
  return teile.join(" · ");
}

/** Die Zeile unter dem Titel eines Schritts. Ohne Zeile: null. */
export function schrittUnter(
  nr: 1 | 2 | 3,
  a: { dental: boolean; schnell: boolean; gewaehlt: boolean; privat: boolean; kasse: boolean; mitPerson: string; person: string },
): string | null {
  if (nr === 1) {
    if (a.gewaehlt) return null;
    return a.schnell ? "Ohne Akte: nur ein Kürzel" : "Name oder Geburtsdatum eingeben";
  }
  if (nr === 2) return a.dental ? "Zahn antippen, dann darunter den Befund wählen" : "Ankreuzen, worum es im Gespräch geht. Mehrere sind möglich.";
  const mit = `${a.mitPerson.charAt(0).toUpperCase()}${a.mitPerson.slice(1)} wählen.`;
  if (!a.kasse) return mit;
  return `${mit} Die ${a.privat ? "Basisleistung" : "Kassenleistung"} ist vorgewählt.`;
}

/** Leerer Schritt 3: wo die Möglichkeiten erscheinen. */
export function leerMoeglichkeiten(a: { privat: boolean; kasse: boolean }): string {
  const satz = "Hier stehen dann alle Möglichkeiten mit Preis.";
  return a.kasse ? `${satz} Die ${a.privat ? "Basisleistung" : "Kassenleistung"} steht zuerst und ist vorgewählt.` : satz;
}

export type SpeicherFehler = {
  /** Fett am Anfang, z. B. „Noch nicht gespeichert.“ */
  fett: string;
  text: string;
  /** Wohin der Fokus geht: Schritt 1 (Patient bzw. Kürzel) oder Schritt 2 (erster Zahn bzw. erste Kachel). */
  ziel?: "schritt-1" | "schritt-2";
  /** Netzfehler: Knopf „Nochmal versuchen“ anbieten. */
  nochmal?: boolean;
};

const NOCH_NICHT = "Noch nicht gespeichert.";

/** Was vor dem Speichern noch fehlt. Ohne Hindernis: null. */
export function speicherHindernis(a: {
  schnell: boolean;
  kuerzel: string;
  patientId: string;
  /** Angenommen oder abgelehnt: Es ändert sich nur der Status. */
  locked: boolean;
  eintraege: number;
  leerText: string;
}): SpeicherFehler | null {
  if (a.locked) return null;
  if (a.schnell) {
    if (a.kuerzel.trim().length < KUERZEL_MIN) return { fett: NOCH_NICHT, text: `Bitte ein Kürzel mit mindestens ${KUERZEL_MIN} Zeichen eingeben. Das Feld ist ausgewählt.`, ziel: "schritt-1" };
  } else if (!a.patientId) {
    return { fett: NOCH_NICHT, text: "Bitte zuerst wählen, für wen der Vorschlag ist. Das Suchfeld ist ausgewählt.", ziel: "schritt-1" };
  }
  if (a.eintraege === 0) return { fett: NOCH_NICHT, text: a.leerText, ziel: "schritt-2" };
  return null;
}

/** Keine Verbindung zum Server. Den Satz zum Entwurf gibt es nur, wenn er wirklich im Browser gesichert ist. */
export function netzFehler(entwurfGesichert: boolean): SpeicherFehler {
  return { fett: "Noch nicht gespeichert:", text: `keine Verbindung.${entwurfGesichert ? " Ihr Entwurf ist in diesem Browser gesichert." : ""}`, nochmal: true };
}

/** Der Server hat abgelehnt; seine Meldung steht dahinter. */
export function serverFehler(meldung: string | null | undefined): SpeicherFehler {
  return { fett: "Noch nicht gespeichert:", text: meldung?.trim() || "Bitte noch einmal versuchen." };
}

/**
 * Wie weit die Seite scrollen muss, damit ein fokussiertes Element nicht unter der Leiste liegt (16 px Luft).
 * 0 heißt: nichts tun.
 */
export function fokusVersatz(elementUnten: number, leisteOben: number, luft = 16): number {
  return elementUnten > leisteOben ? Math.ceil(elementUnten - leisteOben + luft) : 0;
}

/** Hinweis auf einen angefangenen Vorschlag: „(2 Zähne, noch ohne Patient)“ bzw. „(3 Anlässe, für Peter Schmidt)“. */
export function entwurfInhalt(a: { dental: boolean; zaehne: number; anlaesse: number; name: string | null; kuerzel: string | null; person: string }): string {
  const was = a.dental ? zahlWort(a.zaehne, "Zahn", "Zähne") : zahlWort(a.anlaesse, "Anlass", "Anlässe");
  const fuer = a.name ? `für ${a.name}` : a.kuerzel ? `Kürzel ${a.kuerzel}` : `noch ohne ${a.person}`;
  return `(${was}, ${fuer})`;
}

/**
 * Satz im Schreiben (lib/proposals.ts buildLetter), wenn beim Speichern ein freiwilliger Punkt noch nicht entschieden war.
 * Steht er im gespeicherten Schreiben, galt schon die Regel „ohne Kassenleistung nichts still gewählt“.
 */
export const SATZ_NOCH_NICHT_GEWAEHLT = "Freiwillige Leistungen, die noch nicht gewählt sind, zählen in dieser Summe nicht mit.";

/** Das gespeicherte Schreiben nennt Punkte, die beim Speichern noch nicht entschieden waren. */
export const schreibenMitOffenenPunkten = (schreiben: string | null | undefined): boolean => !!schreiben?.includes(SATZ_NOCH_NICHT_GEWAEHLT);

/**
 * Alte, gespeicherte Vorschläge: Früher zählte bei einem Punkt ohne Kassen- bzw. Basisleistung und ohne gespeicherte Wahl
 * still die erste Möglichkeit. Diese Wahl wird beim Öffnen ausdrücklich eingetragen, damit die Summe bleibt, die der Patient
 * gesehen hat. Nur für gespeicherte Vorschläge, nie für neue. Zusatzleistungen zählten nie von selbst.
 */
export function alteWahlBehalten(items: ProposalItem[], choices: Record<string, string>): Record<string, string> {
  let neu = choices;
  for (const it of items) {
    if (it.zusatz || !it.options.length || it.key in choices || chosenOption(it, choices)) continue;
    neu = { ...neu, [it.key]: it.options[0].id };
  }
  return neu;
}
