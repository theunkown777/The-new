// Nach dem Speichern und im Gespräch: Ziel nach dem ersten Speichern, Stand des Vorschlags, Wahl des Patienten,
// Rückfrage vor einem endgültigen Status und die Wörter der Gesprächsansicht. Rein, ohne Datenbank.

import { ABGEWAEHLT, chosenOption, istBasis, type Aufpreis, type ProposalItem, type ProposalOption } from "@/lib/proposals";

/** Anker des Link-Kastens (components/PatientLinkPanel.tsx). */
export const LINK_ANKER = "#patient-link";

/**
 * Ziel nach dem ersten Speichern: Detailseite, beim Schnellvorschlag mit QR-Code (?qr=1), mit `gespeichert=1` für den
 * Erfolg-Kasten oben, und, wo es ihn gibt, gleich beim Link-Kasten. Der Hash steht hinter der Abfrage, sonst käme sie nie beim Server an.
 */
export function gespeichertZiel({ prefix, id, schnell = false, mitLink = false, gespeichert = false }: { prefix: string; id: string; schnell?: boolean; mitLink?: boolean; gespeichert?: boolean }): string {
  const abfrage = [schnell ? "qr=1" : "", gespeichert && mitLink ? "gespeichert=1" : ""].filter(Boolean).join("&");
  return `${prefix}${id}${abfrage ? `?${abfrage}` : ""}${mitLink ? LINK_ANKER : ""}`;
}

/** Hat die Zielseite den Link-Kasten? /proposals/ und /embed/proposal/ ja, Berichte nein. */
export const zielHatLinkKasten = (prefix: string): boolean => prefix === "/proposals/" || prefix === "/embed/proposal/";

export type StandSchrittId = "gespeichert" | "link" | "geoeffnet" | "rueckmeldung" | "bestaetigt";
export interface StandSchritt {
  id: StandSchrittId;
  titel: string;
  erledigt: boolean;
  /** Nicht mehr gültig (Link gesperrt oder abgelaufen): eigenes Zeichen statt „noch nicht“. */
  aus?: boolean;
}
export interface VorschlagStandEingabe {
  shareCreatedAt?: Date | string | null;
  shareTokenHash?: string | null;
  patientViewedAt?: Date | string | null;
  patientResponse?: string | null;
  agreedAt?: Date | string | null;
}

/**
 * Stand in fünf Schritten: Gespeichert · Link erzeugt · Geöffnet · Rückmeldung · Bestätigt. Nur Felder, die es schon gibt.
 * „Link erzeugt“ (nicht „gegeben“): Sorrida weiß nur, dass der Link erzeugt wurde, nicht, ob ihn der Patient bekommen hat.
 */
export function vorschlagStand(p: VorschlagStandEingabe): StandSchritt[] {
  const bestaetigt = !!p.agreedAt;
  const rueckmeldung = !!p.patientResponse || bestaetigt;
  const geoeffnet = !!p.patientViewedAt || !!p.patientResponse;
  const link = !!p.shareCreatedAt || !!p.shareTokenHash || geoeffnet;
  return [
    { id: "gespeichert", titel: "Gespeichert", erledigt: true },
    { id: "link", titel: "Link erzeugt", erledigt: link },
    { id: "geoeffnet", titel: "Geöffnet", erledigt: geoeffnet },
    { id: "rueckmeldung", titel: "Rückmeldung", erledigt: rueckmeldung },
    { id: "bestaetigt", titel: "Bestätigt", erledigt: bestaetigt },
  ];
}

/** Überschrift des Erfolg-Kastens nach dem Speichern. Ohne Akte gibt es keinen Namen: dann den QR-Code zeigen. */
export const gespeichertTitel = (name: string | null): string =>
  name ? `Gespeichert. Jetzt den Link an ${name} geben.` : "Gespeichert. Jetzt den QR-Code zeigen.";

/** Satz darunter. Mit Namen „ihre“/„seine“ nach dem Geschlecht aus der Akte, sonst „die“. Ohne Namen das Personenwort des Fachs. */
export function gespeichertSatz(a: { name: string | null; geschlecht?: string | null; derPerson: string }): string {
  const wer = a.name ?? a.derPerson;
  const g = (a.geschlecht ?? "").toUpperCase();
  const ihre = !a.name ? "die" : g === "W" ? "ihre" : g === "M" ? "seine" : "die";
  return `Zeigen Sie den QR-Code am Empfang oder schicken Sie den Link. ${wer} sieht ${ihre} Möglichkeiten mit Eigenanteil auf dem Handy und meldet sich mit einem Tipp zurück.`;
}

/** Kopf der Gesprächsansicht: Vor- und Nachname, keine Anrede. Ohne Akte nur „Ihr Vorschlag“. */
export const gespraechTitel = (name: string | null): string => (name ? `Ihr Vorschlag, ${name}` : "Ihr Vorschlag");

/**
 * Gilt die Möglichkeit als Kassen- bzw. Basisleistung des Punkts (Wort „Kassenleistung“, Salbei-Punkt)?
 * Ja für die Basis des Punkts (options[0] nach kasseZuerst, dort liefert aufpreisGegenBasis null) und für eine weitere
 * Kassenleistung ohne Aufpreis (z. B. Darmspiegelung und Stuhltest). Nein für eine weitere Regel-Option, die mehr
 * kostet (z. B. Goldkrone neben der Regelversorgung): Sorrida hebt keine Leistung hervor, für die der Patient mehr zahlt.
 */
export function istKasseImPunkt(item: Pick<ProposalItem, "options">, o: Pick<ProposalOption, "id" | "type">, aufpreis: Aufpreis | null): boolean {
  if (!istBasis(o)) return false;
  if (item.options.find(istBasis)?.id === o.id) return true;
  // Eine weitere Kassenleistung bleibt Kassenleistung; eine weitere Regel-Variante nur, wenn sie nichts mehr kostet.
  if (o.type === "kasse") return aufpreis?.art !== "mehr";
  return aufpreis == null;
}

const ZAHLWORT = ["", "Eine", "Zwei", "Drei", "Vier", "Fünf"];

/**
 * Privat versichert, mehrere Basisleistungen in einem Punkt (z. B. Krankengymnastik und Manuelle Therapie, beide auf
 * Verordnung): Beide Karten heißen „Basisleistung“. Ein Satz über den Karten sagt, warum: Es sind gleichrangige
 * Möglichkeiten, keine ist eine Wahlleistung zur anderen. `kasse` je Möglichkeit aus istKasseImPunkt(). Gesetzlich
 * versichert (dort heißt jede „Kassenleistung“, ein Wort ohne Rang) und mit nur einer Basisleistung: null.
 */
export function basisHinweis(item: Pick<ProposalItem, "options" | "zusatz">, privat: boolean, kasse: (o: ProposalOption) => boolean): string | null {
  if (!privat || item.zusatz) return null;
  const n = item.options.filter(kasse).length;
  if (n < 2) return null;
  return `${ZAHLWORT[n] ?? n} Basisleistungen zur Wahl. Keine davon ist eine Wahlleistung.`;
}

/** Art einer Möglichkeit in Patientensprache (Gesprächsansicht). `kasse`: istKasseImPunkt(). */
export function artImGespraech(o: Pick<ProposalOption, "type">, privat: boolean, kasse: boolean = istBasis(o)): string {
  if (privat) return kasse ? "Basisleistung" : "Wahlleistung";
  if (kasse) return "Kassenleistung";
  if (o.type === "privat" || o.type === "igel") return "Selbst zahlen";
  return "Mit Aufpreis";
}

/**
 * Wahl des Patienten, wie sie vorliegt: digital bestätigt vor nur gewählt. Nur Einträge, die es im Vorschlag noch gibt.
 * null, wenn er nichts gewählt hat.
 */
export function patientWahlGueltig(
  items: ProposalItem[],
  bestaetigt: Record<string, string> | null | undefined,
  gewaehlt: Record<string, string> | null | undefined,
): Record<string, string> | null {
  const w = bestaetigt ?? gewaehlt;
  if (!w) return null;
  const gueltig = Object.fromEntries(
    Object.entries(w).filter(([k, v]) => items.some((it) => it.key === k && (v === ABGEWAEHLT || it.options.some((o) => o.id === v)))),
  );
  return Object.keys(gueltig).length ? gueltig : null;
}

/** Weicht die Planung der Praxis von der Wahl des Patienten ab? */
export function wahlWeichtAb(items: ProposalItem[], choices: Record<string, string>, patientWahl: Record<string, string> | null): boolean {
  return !!patientWahl && Object.entries(patientWahl).some(([k, v]) => {
    const it = items.find((x) => x.key === k);
    return ((it ? chosenOption(it, choices)?.id : undefined) ?? ABGEWAEHLT) !== v;
  });
}

/** „Angenommen“ und „Abgelehnt“ halten den Vorschlag fest (Aufklärungsnachweis): Befund und Wahl bleiben dann, wie sie sind. */
export const istEndgueltig = (status: string): boolean => status === "ANGENOMMEN" || status === "ABGELEHNT";

/** Satz der Rückfrage vor einem endgültigen Status. */
export const ENDGUELTIG_HINWEIS = "Danach lassen sich Befund und Wahl nicht mehr ändern. Der Vorschlag dient dann als Aufklärungsnachweis.";

/** Frage der Rückfrage: „Vorschlag als angenommen abschließen?“ bzw. „… als abgelehnt abschließen?“ */
export const abschlussFrage = (status: "ANGENOMMEN" | "ABGELEHNT"): string =>
  `Vorschlag als ${status === "ANGENOMMEN" ? "angenommen" : "abgelehnt"} abschließen?`;
