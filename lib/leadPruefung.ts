// Prüfung des Pilot-Formulars im Browser, bevor die Anfrage an /api/leads geht. Dieselben Regeln und Texte wie
// leadSchema (lib/leads.ts), aber ohne zod und mit allen Fehlern auf einmal, je Feld. Der Server prüft danach noch
// einmal; lib/leadPruefung.test.ts hält beide Prüfungen gleich.

export type LeadFeld = "fach" | "practiceName" | "contactName" | "contact" | "consent";

export interface LeadFormular {
  practiceName: string;
  contactName: string;
  contact: string;
  fach?: string;
  consent?: boolean;
}

/** Höchstlänge der Textfelder, wie in leadSchema (`.max(120)`). */
export const LEAD_MAX = 120;
/** Wortlaut wie die deutsche zod-Meldung des Servers (lib/zodDeutsch.ts, too_big). */
export const LEAD_ZU_LANG = `Der Text ist zu lang. Bitte höchstens ${LEAD_MAX} Zeichen.`;

/** Wie leadSchema.contact: eine E-Mail (mit @) oder mindestens fünf Ziffern am Stück, ohne Leerzeichen, /, (, ), + und -. */
export const kontaktGueltig = (v: string) => /@/.test(v) || /\d{5,}/.test(v.replace(/[\s/()+-]/g, ""));

function text(v: string, min: number, leer: string): string | undefined {
  const t = v.trim();
  if (t.length < min) return leer;
  if (t.length > LEAD_MAX) return LEAD_ZU_LANG;
  return undefined;
}

/** Fehler je Feld, in der Reihenfolge des Formulars. Leeres Ergebnis: Die Anfrage kann gesendet werden. */
export function leadFehler(form: LeadFormular, { fachPflicht }: { fachPflicht: boolean }): Partial<Record<LeadFeld, string>> {
  const f: Partial<Record<LeadFeld, string>> = {};
  if (fachPflicht && !form.fach) f.fach = "Bitte wählen Sie Ihr Fach";
  const praxis = text(form.practiceName, 2, "Bitte den Namen der Praxis angeben");
  if (praxis) f.practiceName = praxis;
  const name = text(form.contactName, 2, "Bitte Ihren Namen angeben");
  if (name) f.contactName = name;
  const kontakt = text(form.contact, 5, "Bitte Telefonnummer oder E-Mail angeben");
  if (kontakt) f.contact = kontakt;
  else if (!kontaktGueltig(form.contact.trim())) f.contact = "Bitte eine gültige Telefonnummer oder E-Mail angeben";
  if (!form.consent) f.consent = "Bitte stimmen Sie der Speicherung Ihrer Angaben zu";
  return f;
}

/** Felder in der Reihenfolge, in der sie im Formular stehen: Der Fokus geht auf das erste mit Fehler. */
export const LEAD_FELDER: LeadFeld[] = ["fach", "practiceName", "contactName", "contact", "consent"];
