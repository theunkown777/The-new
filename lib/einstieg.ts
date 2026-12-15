// Feste Texte für den Einstieg neuer Praxen auf der Website: „So beginnen Sie“ (components/website/SoBeginnenSie.tsx),
// die Pilot-Ansicht der Hilfe und die Bestätigung nach der Anfrage. Kurze Sätze, keine Prozent-Versprechen.
import { PILOT_SATZ, PLANS } from "@/lib/pricing";

/** Die vier Schritte von der Anfrage bis zum ersten Tag mit echten Patientendaten. */
export const SO_BEGINNEN_SIE = [
  "Sie fragen einen Pilotplatz an. Das dauert etwa zwei Minuten.",
  "Wir melden uns in der Regel innerhalb von zwei Werktagen, per Telefon oder E-Mail.",
  "Wir richten Sorrida mit Ihnen ein: Ihre Preise, Ihre Leistungen und die Zugänge für Ihr Team. Sie arbeiten zuerst mit erfundenen Testdaten.",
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

/** Die vier Fragen, die neben dem Pilot-Formular offen beantwortet stehen. */
export const PILOT_KERNFRAGEN: [string, string][] = [
  ["Muss ich meine Praxissoftware wechseln?", "Nein. Sorrida läuft im Browser neben Ihrer Praxissoftware."],
  ["Was kostet der Pilot?", `${PILOT_SATZ} Die Einrichtung ist für Pilotpraxen kostenlos.`],
  ["Arbeite ich sofort mit echten Daten?", "Nein. Sie beginnen mit erfundenen Testdaten. Echte Patientendaten erst ab dem Tag, den wir Ihnen schriftlich bestätigen."],
  ["Was macht mein Team im Pilot?", "Es legt erfundene Testpatienten an, erstellt Kosteninformationen und druckt Vereinbarungen. Was stört, sagen Sie uns im monatlichen Gespräch."],
];

/** Bestätigung nach der Pilot-Anfrage. */
export const PILOT_DANKE =
  "Danke, Ihre Anfrage ist angekommen. Wir melden uns in der Regel innerhalb von zwei Werktagen, wenn möglich zu Ihrer Wunschzeit. Im ersten Gespräch klären wir Fach, Leistungen und den Pilotvertrag.";

// Keine Namen einzelner Praxisprogramme, solange es je Programm kein Testprotokoll aus einer Praxis gibt (Prüfbericht A19).
// Ehrlich zum Stand: Mit einer echten Praxissoftware ist die Anbindung noch nicht getestet (docs/PVS-ANBINDUNG.md).
// Steht in den Fragen (components/PraxisFaq.tsx); Frag Sorrida sagt dasselbe kürzer (lib/hilfeWissen/website.ts, web-praxissoftware).
export const SCHNITTSTELLE_SATZ = `Ab dem Paket „${PLANS[1].name}“ können Programme mit diesen Schnittstellen Sorrida mit dem aktuellen Patienten öffnen. Mit einer echten Praxissoftware getestet ist das noch nicht. Den Test planen wir mit Pilotpraxen, auch dann nur mit Testpatienten.`;

/** Antwort auf „Wie viel Arbeit macht die Einführung?“. Ohne Zeitangabe: Wie lange es dauert, zeigt erst der Pilot. */
export const EINFUEHRUNG_SATZ =
  "Dazu gehören: Preise prüfen, eigene Leistungen ergänzen und Ihr Team kurz einweisen. Im Pilot übernehmen wir die Einrichtung mit Ihnen. Wie lange das in Ihrer Praxis dauert, sehen wir im Pilot.";
