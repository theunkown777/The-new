import { z } from "zod";
import { fachText } from "@/lib/fachText";

// Digitale Bestätigung der Kosteninformation im Patientenportal und am Empfangs-Tablet. Sie ist keine
// Unterschrift und ersetzt nicht die schriftliche Vereinbarung des Fachs (Schriftform, vereinbarungFuer in
// lib/fachprofile.ts). Sie dokumentiert vorab, dass der Patient Vorschlag und Kosten gesehen und seine Wahl
// bestätigt hat.

export const MAX_SIGNATURE_BYTES = 80_000;

/**
 * Zeichenfläche (gezeichnetes Unterschriftsbild) aus, bis K1 geklärt ist: Die digitale Bestätigung ist keine
 * Unterschrift. Patienten bestätigen ihre Wahl mit Name und Haken; die schriftliche Vereinbarung unterschreiben sie
 * vor der Behandlung in der Praxis auf Papier. Der Code der Zeichenfläche bleibt, Sorrida speichert aber kein Bild.
 */
export const ZEICHENFLAECHE_AN = false;

export const agreementSchema = z.object({
  name: z.string().trim().min(3, "Bitte Ihren vollständigen Namen eingeben").max(120),
  accept: z.literal(true, { error: "Bitte bestätigen Sie die Erklärung" }),
  signature: z
    .string()
    .max(MAX_SIGNATURE_BYTES, "Die Unterschrift ist zu groß")
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "Bitte unterschreiben Sie im Feld")
    .optional(),
});

/** Letzter Satz der Bestätigung: Unterschrift erst in der Praxis. Auch auf dem Beispielblatt der Website (lib/beispielblatt.ts). */
export const UNTERSCHRIFT_VORAB = "Die schriftliche Vereinbarung unterschreibe ich vor der Behandlung in der Praxis. Ich kann meine Entscheidung bis dahin jederzeit ändern.";

/**
 * Erklärungstext, der dem Patienten gezeigt und mit gespeichert wird. Mit `fach` in den Wörtern des Fachs
 * („Beratungsvorschlag“, „vor der Beratung in der Apotheke“); der Name der Praxis bleibt, wie er ist.
 */
export function agreementText(a: {
  practiceName: string;
  date: string;
  choices: string[];
  /** Was die gesetzliche Kasse voraussichtlich übernimmt (bei PKV 0, wird dort nicht genannt) */
  kasse: number;
  /** Betrag, den die Praxis berechnet (PKV: Gesamtbetrag) */
  eigen: number;
  privat?: boolean;
  /** Eine Zusatzversicherung ist eingetragen (nur GKV) */
  zusatz?: boolean;
  fach?: string | null;
}): string {
  const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;
  const ft = (s: string) => fachText(s, a.fach);
  return [
    `${ft("Ich habe den Behandlungsvorschlag von")} ${a.practiceName} vom ${a.date} gelesen.`,
    a.choices.length ? `Ich wähle: ${a.choices.join("; ")}.` : "",
    // Zuerst der Betrag, den die Praxis berechnet. Eine Erstattung ist nicht Teil der Bestätigung (F2).
    a.privat
      ? ft(`Mir ist bekannt, dass die Praxis mir voraussichtlich ${eur(a.eigen)} berechnet. Ob und wie viel meine Versicherung erstattet, hängt von meinem Tarif ab. Das ist nicht Teil dieser Bestätigung.`)
      : ft(`Mir ist bekannt, dass meine Krankenkasse voraussichtlich ${eur(a.kasse)} übernimmt und die Praxis mir voraussichtlich ${eur(a.eigen)} berechnet.`),
    !a.privat && a.zusatz ? "Ob meine Zusatzversicherung davon etwas erstattet, kläre ich selbst mit ihr." : "",
    ft(UNTERSCHRIFT_VORAB),
  ]
    .filter(Boolean)
    .join(" ");
}
