import { z } from "zod";
import { SPECIALTY_IDS, SPECIALTY_LABELS } from "@/lib/specialties";
import {
  kontaktGueltig,
  LEAD_BEHANDLER,
  LEAD_PVS,
  MELDUNG_KONTAKT,
  MELDUNG_KONTAKT_GUELTIG,
  MELDUNG_NAME,
  MELDUNG_PRAXIS,
  MELDUNG_ZU_LANG,
} from "@/lib/leadFelder";

// Listen, Meldungen und Regeln stehen in lib/leadFelder.ts (ohne zod, auch für den Browser). Hier bleiben sie
// unter den bisherigen Namen erreichbar.
export { LEAD_PVS, LEAD_PVS_DENTAL, LEAD_PVS_MEDICAL, LEAD_PVS_THERAPIE } from "@/lib/leadFelder";

// Anfrage aus dem Formular der öffentlichen Website. "website" ist ein
// verstecktes Feld (Honeypot): Menschen lassen es leer, einfache Bots füllen
// es aus - solche Anfragen werden still verworfen.
export const leadSchema = z.object({
  practiceName: z.string().trim().min(2, MELDUNG_PRAXIS).max(120, MELDUNG_ZU_LANG),
  contactName: z.string().trim().min(2, MELDUNG_NAME).max(120, MELDUNG_ZU_LANG),
  dentists: z.enum(LEAD_BEHANDLER),
  contact: z.string().trim().min(5, MELDUNG_KONTAKT).max(120, MELDUNG_ZU_LANG).refine(kontaktGueltig, MELDUNG_KONTAKT_GUELTIG),
  pvs: z.enum([...LEAD_PVS]).optional(),
  specialty: z.enum(SPECIALTY_IDS as unknown as [string, ...string[]]).optional(),
  callbackTime: z.enum(["vormittags", "mittags", "nachmittags", "egal"]).optional(),
  website: z.string().max(200).optional(),
});
export type LeadInput = z.infer<typeof leadSchema>;

export const isSpam = (l: LeadInput) => Boolean(l.website && l.website.trim());

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function leadEmailHtml(l: LeadInput): string {
  return `<p>Neue Anfrage über die Sorrida-Website:</p>
<ul>
<li><b>Praxis:</b> ${esc(l.practiceName)}</li>
<li><b>Ansprechpartner:</b> ${esc(l.contactName)}</li>
<li><b>Behandler:</b> ${esc(l.dentists)}</li>
<li><b>Erreichbar unter:</b> ${esc(l.contact)}</li>
${l.specialty ? `<li><b>Fachgebiet:</b> ${esc(SPECIALTY_LABELS[l.specialty] ?? l.specialty)}</li>\n` : ""}${l.pvs ? `<li><b>Praxissoftware:</b> ${esc(l.pvs)}</li>\n` : ""}${l.callbackTime ? `<li><b>Rückruf am besten:</b> ${esc(l.callbackTime)}</li>\n` : ""}</ul>`;
}

/** Hilfe-Anfrage: Fachrichtung nicht gefunden oder Frage an den Support. */
export const supportSchema = z.object({
  contactName: z.string().trim().min(2, MELDUNG_NAME).max(120),
  practiceName: z.string().trim().max(120).optional(),
  fach: z.string().trim().min(2, "Bitte Ihre Fachrichtung angeben").max(120),
  contact: leadSchema.shape.contact,
  message: z.string().trim().max(2000).optional(),
  website: z.string().max(200).optional(),
});
export type SupportInput = z.infer<typeof supportSchema>;

export function supportEmailHtml(l: SupportInput): string {
  return `<p>Neue Hilfe-Anfrage über die Sorrida-Website (Fachrichtung nicht gefunden):</p>
<ul>
<li><b>Name:</b> ${esc(l.contactName)}</li>
${l.practiceName ? `<li><b>Praxis:</b> ${esc(l.practiceName)}</li>\n` : ""}<li><b>Fachrichtung:</b> ${esc(l.fach)}</li>
<li><b>Erreichbar unter:</b> ${esc(l.contact)}</li>
</ul>${l.message ? `<p>${esc(l.message).replace(/\n/g, "<br>")}</p>` : ""}`;
}
