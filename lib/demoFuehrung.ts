// Führung im Gastzugang: vier Schritte zum Kern (Vorschlag, Patientenansicht, Vereinbarung, Prüfung).
// Der Ablauf folgt dem Gespräch mit Praxen: erst die Kosteninformation, dann die Vereinbarung auf Papier, dann die
// Prüfung. Der Stand gilt nur für diesen Tab (sessionStorage), es wird nichts an den Server geschickt. Reine Logik, damit sie prüfbar bleibt (lib/demoFuehrung.test.ts).

export const FUEHRUNG_SCHLUESSEL = "sorrida-demo-fuehrung";

export type FuehrungSchritt = 1 | 2 | 3 | 4;

const ALLE: FuehrungSchritt[] = [1, 2, 3, 4];

export interface FuehrungZustand {
  /** Abgeschlossene Schritte. */
  erledigt: FuehrungSchritt[];
  /** Die Seite „Vorschlag anlegen“ war in diesem Tab offen. */
  warNeu: boolean;
  /** Die Leiste wurde weggeklickt. */
  zu: boolean;
}

export const FUEHRUNG_SCHRITTE: { nr: FuehrungSchritt; text: string; href: string | null }[] = [
  { nr: 1, text: "Vorschlag anlegen", href: "/proposals/new" },
  // Schritt 2 öffnet die Patientenansicht eines Beispielpatienten in einem neuen Tab (Knopf, kein fester Link).
  { nr: 2, text: "Patientenansicht öffnen", href: null },
  // Schritt 3 druckt die Vereinbarung auf der Seite eines Vorschlags (Karte „Kosteninformation und Vereinbarung“).
  // Abgehakt wird er beim Klick auf den Druckknopf (components/VereinbarungDruckenLink.tsx).
  { nr: 3, text: "Vereinbarung drucken", href: "/proposals" },
  // Schritt 4 zeigt die Prüfart „Vereinbarung auf Papier nicht vermerkt“ in der Abrechnungsprüfung.
  { nr: 4, text: "Leistung ohne Vereinbarung prüfen", href: "/abrechnungspruefung#ohne_vereinbarung" },
];

export const FUEHRUNG_LEER: FuehrungZustand = { erledigt: [], warNeu: false, zu: false };

/** Gespeicherten Stand lesen; Unlesbares zählt als Neuanfang. */
export function fuehrungLesen(roh: string | null | undefined): FuehrungZustand {
  if (!roh) return FUEHRUNG_LEER;
  try {
    const d = JSON.parse(roh) as Partial<FuehrungZustand> | null;
    if (!d || typeof d !== "object") return FUEHRUNG_LEER;
    const erledigt = Array.isArray(d.erledigt) ? ALLE.filter((n) => (d.erledigt as unknown[]).includes(n)) : [];
    return { erledigt, warNeu: d.warNeu === true, zu: d.zu === true };
  } catch {
    return FUEHRUNG_LEER;
  }
}

const mit = (z: FuehrungZustand, nr: FuehrungSchritt): FuehrungZustand =>
  z.erledigt.includes(nr) ? z : { ...z, erledigt: [...z.erledigt, nr].sort((a, b) => a - b) as FuehrungSchritt[] };

/** Seite eines einzelnen Vorschlags (nicht „neu“, nicht die Listen). */
const istVorschlag = (pfad: string) => /^\/proposals\/(?!new$|schnell$|nachfassen$)[^/]+$/.test(pfad);
/** Die Abrechnungsprüfung (auch Unterseiten). */
const istPruefung = (pfad: string) => pfad === "/abrechnungspruefung" || pfad.startsWith("/abrechnungspruefung/");

/** Schritt als erledigt vermerken (z. B. nach dem Klick auf „Patientenansicht öffnen“). */
export const fuehrungErledigt = (z: FuehrungZustand, nr: FuehrungSchritt): FuehrungZustand => mit(z, nr);

/** Was sich aus der gerade offenen Seite ergibt. */
export function fuehrungNachSeite(z: FuehrungZustand, pfad: string): FuehrungZustand {
  if (pfad === "/proposals/new") return z.warNeu ? z : { ...z, warNeu: true };
  // Nach dem Speichern landet man auf der Seite des neuen Vorschlags: Schritt 1 ist geschafft.
  if (istVorschlag(pfad) && z.warNeu) return mit(z, 1);
  // Die Abrechnungsprüfung zeigt die Prüfart „Leistung ohne Vereinbarung“: Schritt 4 ist geschafft.
  // Der Eingang hakt nichts mehr ab.
  if (istPruefung(pfad)) return mit(z, 4);
  return z;
}

const ersterOffener = (z: FuehrungZustand, aus: FuehrungSchritt[]) => aus.find((n) => !z.erledigt.includes(n)) ?? null;

/** Der aktuelle Schritt: zuerst nach der Seite, sonst der erste offene. Null, wenn alles erledigt ist. */
export function fuehrungAktuell(z: FuehrungZustand, pfad: string): FuehrungSchritt | null {
  if (fuehrungFertig(z)) return null;
  if (pfad === "/proposals/new") return 1;
  // Auf der Seite eines Vorschlags: erst die Patientenansicht, dann die Vereinbarung drucken.
  if (istVorschlag(pfad)) {
    if (!z.erledigt.includes(2)) return 2;
    if (!z.erledigt.includes(3)) return 3;
  }
  // In der Abrechnungsprüfung ist Schritt 4 schon erledigt: gezeigt wird, was davor noch offen ist.
  if (istPruefung(pfad)) return ersterOffener(z, [1, 2, 3]);
  return ersterOffener(z, ALLE);
}

/**
 * Wohin der Link eines Schritts führt. Auf der Seite eines Vorschlags springt Schritt 3 zur Karte
 * „Kosteninformation und Vereinbarung“ dieses Vorschlags (Anker #vereinbarung), sonst gilt der feste Link.
 */
export function fuehrungZiel(s: { nr: FuehrungSchritt; href: string | null }, pfad: string): string | null {
  if (s.nr === 3 && istVorschlag(pfad)) return `${pfad}#vereinbarung`;
  return s.href;
}

export const fuehrungFertig = (z: FuehrungZustand) => ALLE.every((n) => z.erledigt.includes(n));
