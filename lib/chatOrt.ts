// Wo „Frag Sorrida“ erscheinen darf. Eigene kleine Datei ohne Importe: Die Website prüft das beim Laden
// (components/WebsiteHilfe.tsx) und lädt den eigentlichen Chat erst beim ersten Klick. lib/hilfeZeiger.ts gibt alles weiter.

/** Ordner unter app/(app): Seiten der angemeldeten App (lib/hilfeZeiger.test.ts prüft die Liste). */
export const APP_BEREICHE = [
  "abrechnung", "abrechnungspruefung", "abschluss", "analyse", "anfragen", "betrieb", "dashboard", "eingang", "empfang", "hilfe-praxis",
  "leistungsverzeichnis", "mein-bereich", "modelle", "patients", "praxismanager", "proposals", "reports", "settings", "termine", "vorsorge", "zahlungen",
] as const;

/** Seiten ohne Frag Sorrida auf der Website: Patientenseiten, Links mit Token, Demnächst-Seite, eingebettete Fenster. */
const OHNE_WEBSITE_HILFE = ["p", "portal", "a", "t", "demnaechst", "embed", "uebergabe", "api", "website"];

/** Erste Pfadstufe ohne Abfrage und Sprungmarke. */
export const ersteStufe = (pfad: string) => (pfad.split(/[?#]/)[0].split("/").filter(Boolean)[0] ?? "");

/** Frag Sorrida im Modus „website“: öffentliche Seiten, nicht die App und nicht die Seiten für Patienten. */
export function websiteChatErlaubt(pfad: string): boolean {
  const s = ersteStufe(pfad);
  return !OHNE_WEBSITE_HILFE.includes(s) && !(APP_BEREICHE as readonly string[]).includes(s);
}

