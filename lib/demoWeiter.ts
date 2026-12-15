// Wohin der Gastzugang nach dem Start führt: /demo?weiter=/empfang öffnet die Demo-Praxis gleich am Empfang
// (Link „Den Empfang in der Demo ansehen“ auf der Startseite). Nur feste Pfade aus dieser Liste, nie eine fremde Adresse;
// alles andere führt wie bisher zur Übersicht.

export const DEMO_WEITER_EMPFANG = "/empfang";

const ERLAUBT: readonly string[] = [DEMO_WEITER_EMPFANG];

export const DEMO_START = "/dashboard";

/** Ziel nach dem Start aus dem Wert von ?weiter; Unbekanntes führt zur Übersicht. */
export function demoWeiter(wert: string | null | undefined): string {
  return wert && ERLAUBT.includes(wert) ? wert : DEMO_START;
}
