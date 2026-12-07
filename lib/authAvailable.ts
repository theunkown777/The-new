// next-auth leitet bei fehlerhafter Server-Konfiguration (z. B. ohne
// geheimen Schlüssel) auf eine leere Fehlerseite um. Vorab prüfen, damit Login
// und Gastzugang stattdessen einen verständlichen Hinweis zeigen.
export async function authServiceAvailable(): Promise<boolean> {
  try {
    const res = await fetch("/api/auth/providers", { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

// Für Besucher ohne Technik: Die Ursache (z. B. fehlende Einstellungen des Anmeldedienstes) zeigt die Statusseite
// für den Betrieb, nicht die Anmeldeseite.
export const AUTH_UNAVAILABLE_MESSAGE =
  "Die Anmeldung ist gerade gestört. Bitte versuchen Sie es in einer Minute noch einmal oder schreiben Sie uns.";
