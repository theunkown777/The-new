// Preise, die sich zum 1.1.2027 ändern: die Vertragspreise der Physiotherapie. Voreingestellt stehen sie bei den Leistungen
// (lib/specialties.ts, lib/fachangebote.ts: `price` bis 31.12.2026, `preis2027` ab 1.1.2027) und bei der Krankengymnastik auf
// zahnärztliche Verordnung (KG_CMD_PREIS in lib/proposals.ts). Alle Einzelpreise: data/amtlich/heilmittel.json.
//
// Quelle (nachgelesen am 30.12.2026, Adresse: ZUZAHLUNG_QUELLEN.physio2027): Anlage 2 zum Vertrag nach § 125 Abs. 1 SGB V für
// Physiotherapie, gültig ab 1.1.2027, Teil B Abs. 6: „Die Vergütungssätze ab dem 01.01.2027 gelten für Behandlungen, die ab dem
// 01.01.2027 durchgeführt werden.“ Die AOK veröffentlicht dieselbe Liste.
//
// Im Vertrag zählt also der Tag jeder einzelnen Behandlung. Diese Tage kennt Sorrida nicht, nur den Fall des Vorschlags: erste
// Behandlung bis 31.12.2026 oder ab 1.1.2027 (PatientFactors.zuzahlungJahr). Der Preis folgt diesem Fall. So passen Preis und
// Zuzahlung zusammen, und ein Vorschlag aus dem Dezember zeigt im Januar dieselben Beträge. Beginnt eine Behandlung im Dezember
// und geht im Januar weiter, liegt der Eigenanteil etwas über dem gezeigten: um 10 % des Preisunterschieds, bei der Manuellen
// Therapie bis zu 2 €, sonst weniger als 1 €.
//
// Die anderen Therapie-Fächer haben zum 1.1.2027 keine neuen Preise (Anlage 2 der Verträge, nachgelesen am 30.12.2026): letzte
// Preisstufe ab 1.7.2026, kündbar frühestens zum 31.3.2027 (Ergotherapie, Logopädie) und zum 30.6.2027 (Podologie). In der
// Ernährungstherapie gilt die letzte Stufe für Verordnungen ab 1.6.2026, kündbar frühestens zum 31.5.2027. Quellen dieser beiden
// Listen: lib/amtlich/heilmittel.test.ts.
import { andererFall, zuzahlungBei, zuzahlungBeideFaelle, zuzahlungJahrAm, type ZuzahlungJahr } from "@/lib/zuzahlung";

/** Ein Betrag je Fall: erste Behandlung bis 31.12.2026 und ab 1.1.2027. */
export type PreisJe = Record<ZuzahlungJahr, number>;

/** Leistung mit voreingestelltem Preis in Euro. Ohne `preis2027` ändert sich der Preis zum 1.1.2027 nicht. */
export type Voreingestellt = { price: number; preis2027?: number };

/** Der voreingestellte Preis in beiden Fällen; null, wenn er sich zum 1.1.2027 nicht ändert. */
export const preisJe = (o: Voreingestellt): PreisJe | null => (o.preis2027 == null ? null : { 2026: o.price, 2027: o.preis2027 });

/** Der voreingestellte Preis, wie er an einem Tag gilt (Einstellungen, Preisliste). */
export const preisAm = (o: Voreingestellt, tag: Date = new Date()): number => preisJe(o)?.[zuzahlungJahrAm(tag)] ?? o.price;

/**
 * Preis einer Möglichkeit im Vorschlag: Ein eigener Preis der Praxis gilt in beiden Fällen, sonst der voreingestellte des Falls.
 * `totalJe` ist nur gesetzt, wenn beide Fälle verschieden sind. Daraus rechnet money (lib/proposals.ts) auch den anderen Fall.
 */
export function preisImVorschlag(o: Voreingestellt, eigener: number | undefined, jahr: ZuzahlungJahr): { total: number; totalJe?: PreisJe } {
  if (eigener != null) return { total: eigener };
  const je = preisJe(o);
  return je ? { total: je[jahr], totalJe: je } : { total: o.price };
}

/**
 * Zeile in den Einstellungen unter einem Preis, der sich zum 1.1.2027 ändert, z. B. „Voreingestellt: 180 €, bei erster Behandlung
 * ab 1.1.2027: 183 €“. null, wenn es nur einen Preis gibt oder keine Verordnung mit erster Behandlung 2026 mehr läuft.
 */
export function preisHinweis(o: Voreingestellt, heute: Date = new Date()): string | null {
  const je = preisJe(o);
  const jahr = zuzahlungJahrAm(heute);
  if (!je || !zuzahlungBeideFaelle("heilmittel", jahr, heute)) return null;
  const anders = andererFall(jahr);
  return `Voreingestellt: ${je[jahr]} €, ${zuzahlungBei("heilmittel", anders)}: ${je[anders]} €`;
}

/**
 * Für die Praxis (Einstellungen und Vorschlag): warum sich die beiden Fälle um mehr als die 5 € der Zuzahlung unterscheiden.
 * Dass ein eigener Preis in beiden Fällen gilt, sagt jede Stelle in ihren Worten dazu.
 */
export const NEUE_PREISE_SATZ =
  "In der Physiotherapie gelten für Behandlungen ab 1.1.2027 neue Vertragspreise. Sorrida rechnet damit, wenn die erste Behandlung ab 1.1.2027 ist.";
