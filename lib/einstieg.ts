// Feste Texte für den Einstieg neuer Praxen auf der Website: „So beginnen Sie“ (components/website/SoBeginnenSie.tsx),
// die Pilot-Ansicht der Hilfe und die Bestätigung nach der Anfrage. Kurze Sätze, keine Prozent-Versprechen.
import { PILOT_SATZ } from "@/lib/pricing";

/** Die vier Schritte von der Anfrage bis zum ersten Tag mit echten Patientendaten. */
export const SO_BEGINNEN_SIE = [
  "Sie fragen einen Pilotplatz an. Das dauert etwa zwei Minuten.",
  "Wir melden uns in der Regel innerhalb von zwei Werktagen, per Telefon oder E-Mail.",
  "Wir richten Sorrida mit Ihnen ein. Sie arbeiten zuerst mit erfundenen Testdaten.",
  "Echte Patientendaten erst ab dem Tag, den wir Ihnen schriftlich bestätigen.",
];

/** Hinweis zur Anmeldung mit Code vom Handy (statt „2FA“). */
export const ZWEI_FAKTOR_SATZ = "Die Praxisleitung meldet sich mit Passwort und einem Code aus einer App auf dem Handy an.";

/** Bedingungen des Pilots, als nüchterne Liste ohne Fettdruck. */
export const PILOT_BEDINGUNGEN = [
  PILOT_SATZ,
  "Die Einrichtung ist für Pilotpraxen kostenlos.",
  "Sie arbeiten mit erfundenen Testdaten, bis wir echte Daten schriftlich freigeben.",
  "Termine und Rechnungen sind im Pilot aus.",
  "Ihr Teil: ein Gespräch von 30 Minuten im Monat, in dem Sie sagen, was stört.",
  "Was nach den drei Monaten gilt, regelt der Pilotvertrag. Wir besprechen es mit Ihnen vor dem Start.",
];

/** Die drei Fragen, die neben dem Pilot-Formular offen beantwortet stehen. */
export const PILOT_KERNFRAGEN: [string, string][] = [
  ["Muss ich meine Praxissoftware wechseln?", "Nein. Sorrida läuft im Browser neben Ihrer Praxissoftware."],
  ["Was kostet der Pilot?", `${PILOT_SATZ} Die Einrichtung ist für Pilotpraxen kostenlos.`],
  ["Arbeite ich sofort mit echten Daten?", "Nein. Sie beginnen mit erfundenen Testdaten. Echte Patientendaten erst ab dem Tag, den wir Ihnen schriftlich bestätigen."],
];

/** Bestätigung nach der Pilot-Anfrage. */
export const PILOT_DANKE =
  "Danke, Ihre Anfrage ist angekommen. Wir melden uns in der Regel innerhalb von zwei Werktagen, wenn möglich zu Ihrer Wunschzeit. Im ersten Gespräch klären wir Fach, Leistungen und den Pilotvertrag.";
