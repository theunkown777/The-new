// Fehlertexte des Gastzugangs (/demo und /api/demo). Besucher sehen nur einfache Sätze ohne Technik.
// Was genau schiefging, steht im Fehlerprotokoll (/betrieb): auf dem Server über fehlerSchreiben (lib/fehlerSpeicher.ts),
// im Browser über fehlerMelden (components/fehlerMelden.ts). Rein, damit Seite, Route und Test dieselben Texte nutzen.

/** Für jeden Fehler, den der Besucher nicht selbst beheben kann. „schreiben Sie uns“ verlinkt die Seite per E-Mail. */
export const DEMO_FEHLER = "Das hat gerade nicht geklappt. Bitte versuchen Sie es in einer Minute noch einmal oder schreiben Sie uns.";

/** Grenze je Internetanschluss erreicht (app/api/demo/route.ts, 429). */
export const DEMO_ZU_VIELE = "Von diesem Internetanschluss wurden gerade viele Demo-Praxen angelegt. Bitte versuchen Sie es in einer Stunde noch einmal.";

/**
 * Meldungen für das Fehlerprotokoll aus dem Browser. Meldungen aus dem Browser behalten nur Wörter einer festen
 * Liste (BROWSER_WOERTER in lib/fehlerlog.ts). Darum stehen hier nur Wörter von dieser Liste; der Test
 * lib/demoFehler.test.ts prüft, dass jede Meldung die Bereinigung unverändert übersteht.
 */
export const DEMO_PROTOKOLL = {
  /** Der Anmeldedienst antwortet vor dem Anlegen nicht. */
  anmeldedienst: "server unavailable before request",
  /** Keine Verbindung zu /api/demo. */
  verbindung: "network request failed",
  /** /api/demo antwortet mit einem Fehler (außer 400 und 429). */
  antwort: (status: number) => `request failed status ${status}`,
  /** Die Anmeldung mit den Wegwerf-Zugangsdaten schlägt fehl. */
  anmeldung: "user request denied",
  /** Angemeldet, aber die Sitzung fehlt danach. */
  sitzung: "user state missing after request",
} as const;
