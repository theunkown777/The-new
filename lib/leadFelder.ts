/**
 * Felder und Prüfregeln der Pilot-Anfrage, ohne zod und ohne die Fächerliste. So bleibt das Formular im Browser klein
 * (components/PilotProgram.tsx). Der Server prüft weiter mit leadSchema (lib/leads.ts), das dieselben Listen,
 * Meldungen und Regeln von hier nimmt. lib/leadFelder.test.ts vergleicht beide Prüfungen.
 */

/**
 * Auswahl „Welche Praxissoftware nutzen Sie?“ im Anfrageformular. Nur eine Frage an die Praxis, keine Aussage,
 * dass Sorrida mit diesen Programmen getestet ist: Solche Aussagen erst mit Testprotokoll je Programm (Prüfbericht A19).
 */
export const LEAD_PVS_DENTAL = ["DS-Win", "CGM Z1", "charly", "EVIDENT"] as const;
export const LEAD_PVS_MEDICAL = ["Medistar", "TURBOMED", "CGM M1 PRO", "x.isynet", "ALBIS", "T2med"] as const;
export const LEAD_PVS_THERAPIE = ["THEORG"] as const;
export const LEAD_PVS = [...LEAD_PVS_DENTAL, ...LEAD_PVS_MEDICAL, ...LEAD_PVS_THERAPIE, "andere", "weiß nicht"] as const;

/** Fachwahl der Pilot-Anfrage, auf dem Server gebaut (pilotFaecher in lib/fachRegister.ts). `art` schaltet Beschriftung und Liste der Praxissoftware. */
export type PilotFachArt = "arzt" | "zahn" | "therapie" | "psych" | "andere";
export type PilotFachGruppe = { gruppe: string; eintraege: { id: string; name: string; art: PilotFachArt }[] };

/** Beschriftung des Felds „Wie viele behandeln?“ je Art des Fachs. */
export function behandlerWort(art: PilotFachArt): string {
  return art === "zahn"
    ? "Behandler"
    : art === "therapie"
      ? "Therapeutinnen und Therapeuten"
      : art === "psych"
        ? "Psychotherapeutinnen und Psychotherapeuten"
        : art === "arzt"
          ? "Ärztinnen und Ärzte"
          : "Behandelnde Personen";
}

/** Liste der Praxissoftware je Art des Fachs; ohne Fach alle Programme. Psychotherapie: die ärztlichen Programme
 * (Praxen von Psychiaterinnen und Psychiatern); die meisten Psychotherapie-Praxen nutzen andere, darum steht dort
 * „andere“ in der Auswahl vorn (pvsAuswahl). */
export function pvsFuer(art: PilotFachArt): readonly string[] {
  return art === "zahn"
    ? LEAD_PVS_DENTAL
    : art === "therapie"
      ? LEAD_PVS_THERAPIE
      : art === "arzt" || art === "psych"
        ? LEAD_PVS_MEDICAL
        : [...LEAD_PVS_DENTAL, ...LEAD_PVS_MEDICAL, ...LEAD_PVS_THERAPIE];
}

/** Einträge der Auswahl „Praxissoftware“ in ihrer Reihenfolge, mit „andere“ und „weiß nicht“. */
export function pvsAuswahl(art: PilotFachArt): string[] {
  return art === "psych" ? ["andere", ...pvsFuer(art), "weiß nicht"] : [...pvsFuer(art), "andere", "weiß nicht"];
}

/** Wie viele Personen in der Praxis behandeln. */
export const LEAD_BEHANDLER = ["1", "2–3", "4–5", "mehr als 5"] as const;

export const MELDUNG_PRAXIS = "Bitte den Namen der Praxis angeben";
export const MELDUNG_NAME = "Bitte Ihren Namen angeben";
export const MELDUNG_KONTAKT = "Bitte Telefonnummer oder E-Mail angeben";
export const MELDUNG_KONTAKT_GUELTIG = "Bitte eine gültige Telefonnummer oder E-Mail angeben";
export const MELDUNG_ZU_LANG = "Bitte höchstens 120 Zeichen angeben";

/** Kontakt: eine E-Mail (mit „@“) oder eine Telefonnummer mit mindestens 5 Ziffern (Leerzeichen, /, (, ), +, - zählen nicht). */
export function kontaktGueltig(v: string): boolean {
  return /@/.test(v) || /\d{5,}/.test(v.replace(/[\s/()+-]/g, ""));
}

export type PilotPflichtFeld = "practiceName" | "contactName" | "contact";

/** Pflichtfelder der Pilot-Anfrage im Browser: je Feld die erste Meldung, wie leadSchema sie gibt. Leer, wenn alles passt. */
export function pilotPflichtPruefen(form: Record<PilotPflichtFeld, string>): Partial<Record<PilotPflichtFeld, string>> {
  const fehler: Partial<Record<PilotPflichtFeld, string>> = {};
  const text = (feld: PilotPflichtFeld, min: number, meldung: string) => {
    const v = (form[feld] ?? "").trim();
    if (v.length < min) fehler[feld] = meldung;
    else if (v.length > 120) fehler[feld] = MELDUNG_ZU_LANG;
    return v;
  };
  text("practiceName", 2, MELDUNG_PRAXIS);
  text("contactName", 2, MELDUNG_NAME);
  const kontakt = text("contact", 5, MELDUNG_KONTAKT);
  if (!fehler.contact && !kontaktGueltig(kontakt)) fehler.contact = MELDUNG_KONTAKT_GUELTIG;
  return fehler;
}

export const MELDUNG_NACHRICHT_LANG = "Bitte höchstens 2000 Zeichen angeben";

export type SupportFeld = "contactName" | "practiceName" | "fach" | "contact" | "message";

/**
 * Felder der Hilfe-Anfrage (components/SupportForm.tsx) im Browser: dieselben Regeln und ersten Meldungen wie supportSchema
 * in lib/leads.ts. Pflicht sind Name und Kontakt; Praxis, Fachrichtung und Nachricht sind freiwillig, aber begrenzt.
 */
export function supportPflichtPruefen(form: Record<SupportFeld, string>): Partial<Record<SupportFeld, string>> {
  const fehler: Partial<Record<SupportFeld, string>> = {};
  const text = (feld: SupportFeld, min: number, meldung: string, max = 120, zuLang = MELDUNG_ZU_LANG) => {
    const v = (form[feld] ?? "").trim();
    if (v.length < min) fehler[feld] = meldung;
    else if (v.length > max) fehler[feld] = zuLang;
    return v;
  };
  text("contactName", 2, MELDUNG_NAME);
  text("practiceName", 0, "");
  text("fach", 0, "");
  const kontakt = text("contact", 5, MELDUNG_KONTAKT);
  if (!fehler.contact && !kontaktGueltig(kontakt)) fehler.contact = MELDUNG_KONTAKT_GUELTIG;
  text("message", 0, "", 2000, MELDUNG_NACHRICHT_LANG);
  return fehler;
}
