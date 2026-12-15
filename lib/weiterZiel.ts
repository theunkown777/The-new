// Rückweg nach „Neu anlegen“ (app/(app)/patients/new, components/PatientNeuForm.tsx).
// Wer aus dem Vorschlag, dem Abschluss oder dem Empfang kommt, landet nach dem Anlegen wieder dort,
// mit dem neuen Patienten schon gewählt. Erlaubt sind nur die festen Ziele unten. Ein Ziel aus der Adresse
// (z. B. „//fremde-seite.de“) wird nie übernommen; dann geht es wie bisher in die Akte.

export const WEITER_ZIELE = {
  vorschlag: "/proposals/new?patientId=",
  abschluss: "/abschluss/new?patientId=",
  empfang: "/empfang?patientId=",
} as const;

export type Weiter = keyof typeof WEITER_ZIELE;

export const istWeiter = (w: unknown): w is Weiter => typeof w === "string" && Object.prototype.hasOwnProperty.call(WEITER_ZIELE, w);

// Ids aus der Datenbank (cuid) bestehen nur aus Buchstaben und Ziffern; Bindestrich und Unterstrich zur Sicherheit erlaubt.
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** Ziel nach dem Anlegen: festes Ziel mit der neuen Id, sonst die Akte. Ohne gültige Id: die Liste. */
export function weiterZiel(weiter: unknown, id: unknown): string {
  if (typeof id !== "string" || !ID.test(id)) return "/patients";
  return istWeiter(weiter) ? `${WEITER_ZIELE[weiter]}${id}` : `/patients/${id}`;
}
