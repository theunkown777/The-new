// Fachwörter der Website, kurz erklärt. Ausgabe als Randnotiz (components/website/Randnotiz.tsx, Begriffnotiz) und
// gesammelt auf /hilfe#begriffe. Kein Tooltip, kein Aufklappen. Jeder Satz sagt nur, was die Website an anderer Stelle
// schon sagt (Anbindung: lib/rundgang.ts und Einstellungen, AVV: app/avv, Zwei-Faktor: lib/hilfeWissen, GiroCode:
// Patientenportal, § 630c: Ratgeber, § 393: lib/vertrauen.ts „Kein Zertifikat“, Eingang: lib/eingang.ts). Prüfung: lib/begriffe.test.ts.

export interface Begriff {
  wort: string;
  erklaerung: string;
}

export const BEGRIFFE = {
  gdt: { wort: "GDT", erklaerung: "Die Standardschnittstelle der Arztsoftware. Über sie öffnet Ihre Praxissoftware Sorrida mit dem aktuellen Patienten." },
  vdds: { wort: "VDDS-media", erklaerung: "Die Standardschnittstelle der Zahnarzt-Software. Über sie öffnet Ihre Praxissoftware Sorrida mit der aktuellen Akte." },
  avv: { wort: "AVV", erklaerung: "Vertrag zur Auftragsverarbeitung. Er regelt, wie Sorrida Daten im Auftrag Ihrer Praxis verarbeitet." },
  "zwei-faktor": { wort: "Zwei-Faktor-Anmeldung", erklaerung: "Anmeldung mit Passwort und einem Code aus einer App auf Ihrem Handy." },
  "igel-monitor": { wort: "IGeL-Monitor", erklaerung: "Bewertungen von Selbstzahlerleistungen durch den Medizinischen Dienst." },
  girocode: { wort: "GiroCode", erklaerung: "Ein QR-Code zur Rechnung. Die Banking-App übernimmt Empfänger und Betrag." },
  selbstzahler: { wort: "Selbstzahlerleistung", erklaerung: "Eine Leistung, die die Kasse nicht zahlt. Der Patient zahlt sie selbst." },
  "patienten-link": { wort: "Patienten-Link", erklaerung: "Ein persönlicher Link zur Kosteninformation. Der Patient braucht kein Konto." },
  testdaten: { wort: "Testdaten", erklaerung: "Erfundene Patienten und Werte. Im Pilot arbeiten Sie zuerst nur damit." },
  "393-sgb-v": { wort: "§\u00a0393 SGB\u00a0V", erklaerung: "Regel für Cloud-Dienste mit Gesundheitsdaten. Sie verlangt einen Sicherheitsnachweis (C5-Testat); den hat Sorrida noch nicht." },
  "630c": { wort: "§ 630c BGB", erklaerung: "Die Pflicht, Patienten vor der Behandlung in Textform über voraussichtliche Kosten zu informieren, wenn die Kasse sie nicht sicher übernimmt." },
  eingang: { wort: "Eingang", erklaerung: "Die Liste in Sorrida, in der Antworten und Rückrufwünsche Ihrer Patienten ankommen." },
} as const satisfies Record<string, Begriff>;

export type BegriffSchluessel = keyof typeof BEGRIFFE;

/** Alle Begriffe in der Reihenfolge oben (für /hilfe#begriffe). */
export const BEGRIFF_LISTE: (Begriff & { schluessel: BegriffSchluessel })[] = (Object.keys(BEGRIFFE) as BegriffSchluessel[]).map((schluessel) => ({
  schluessel,
  ...BEGRIFFE[schluessel],
}));
