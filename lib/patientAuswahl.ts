// Auswahl eines Patienten in langen Listen (neuer Vorschlag, neuer Bericht).
// Eine Praxis hat schnell einige tausend Patienten; eine Auswahlliste mit allen ist dann nicht mehr bedienbar.
// Ab AUSWAHL_GRENZE Einträgen erscheint ein Suchfeld, und die Liste zeigt höchstens AUSWAHL_MAX Treffer.
// Die Suche im Vorschlag (components/PatientSuche.tsx) findet auch nach dem Geburtsdatum.
import type { PatientFactors } from "@/lib/proposals";

export const AUSWAHL_GRENZE = 25;
export const AUSWAHL_MAX = 50;

type Person = { id: string; firstName: string; lastName: string; birthDate?: string | Date | null };

/** Klein, ohne Akzente und Umlautpunkte, ß als ss: „Müller“ findet man auch mit „muller“. */
export const suchform = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss");

/** Jahr, Monat und Tag eines Geburtsdatums (ISO-Text oder Date), ohne Verschiebung durch die Zeitzone. */
export function datumTeile(b: string | Date | null | undefined): { j: number; m: number; t: number } | null {
  if (!b) return null;
  const iso = typeof b === "string" ? b : Number.isNaN(b.getTime()) ? "" : b.toISOString();
  const r = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return r ? { j: Number(r[1]), m: Number(r[2]), t: Number(r[3]) } : null;
}

const zwei = (n: number) => String(n).padStart(2, "0");

/** „12.03.1968“; ohne Datum null. */
export function geburtsdatumText(b: string | Date | null | undefined): string | null {
  const d = datumTeile(b);
  return d ? `${zwei(d.t)}.${zwei(d.m)}.${d.j}` : null;
}

/** Zweistelliges Jahr: bis zum laufenden Jahr (z. B. „26“) ist 20xx gemeint, sonst 19xx. */
export function jahrAusZwei(yy: number, heute = new Date()): number {
  return yy <= heute.getFullYear() - 2000 ? 2000 + yy : 1900 + yy;
}

/**
 * Passt ein Suchwort zum Geburtsdatum? Erkannt werden „12.03.1968“, „12.3.68“, „120368“, „12031968“, „1968“ und
 * „12.3.“ (Tag und Monat). Angefangene Eingaben wie „12.03.19“ treffen zusätzlich den Anfang des Datums.
 */
export function datumPasst(wort: string, b: string | Date | null | undefined, heute = new Date()): boolean {
  const d = datumTeile(b);
  if (!d || !/^[\d.]+$/.test(wort)) return false;
  const gleich = (t: number, m: number, j: number) => d.t === t && d.m === m && d.j === j;
  let r: RegExpExecArray | null;
  // Angefangene Eingabe: Anfang von „12.03.1968“ (auch „12.03.19“ auf dem Weg dorthin). Zweistellige Jahre nur als ganzes Datum.
  const lang = [`${zwei(d.t)}.${zwei(d.m)}.${d.j}`, `${d.t}.${d.m}.${d.j}`, `${zwei(d.t)}${zwei(d.m)}${d.j}`];
  const anfang = () => lang.some((f) => f.startsWith(wort));
  if ((r = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(wort))) return gleich(+r[1], +r[2], +r[3]);
  if ((r = /^(\d{1,2})\.(\d{1,2})\.(\d{2})$/.exec(wort))) return gleich(+r[1], +r[2], jahrAusZwei(+r[3], heute)) || anfang();
  if ((r = /^(\d{2})(\d{2})(\d{2})$/.exec(wort))) return gleich(+r[1], +r[2], jahrAusZwei(+r[3], heute)) || anfang();
  if ((r = /^(\d{2})(\d{2})(\d{4})$/.exec(wort))) return gleich(+r[1], +r[2], +r[3]);
  if (/^(19|20)\d{2}$/.test(wort)) return d.j === Number(wort);
  if ((r = /^(\d{1,2})\.(\d{1,2})\.?$/.exec(wort))) return d.t === +r[1] && d.m === +r[2];
  const yy = zwei(d.j % 100);
  return anfang() || [`${d.t}.${d.m}.${yy}`, `${zwei(d.t)}.${zwei(d.m)}.${yy}`].some((f) => f.startsWith(wort));
}

/**
 * Kürzt die Liste auf die Treffer der Suche: Jedes Wort muss in Vor- oder Nachname vorkommen oder zum Geburtsdatum passen.
 * Der gerade gewählte Patient bleibt immer in der Liste, sonst würde die Auswahl beim Tippen springen.
 */
export function patientenFiltern<T extends Person>(alle: readonly T[], suche: string, gewaehlt: string, max = AUSWAHL_MAX, heute = new Date()): { liste: T[]; weitere: number } {
  const teile = suchform(suche).split(/[\s,;]+/).filter(Boolean);
  const gefiltert = teile.length
    ? alle.filter((p) => {
        const name = suchform(`${p.lastName} ${p.firstName}`);
        return teile.every((t) => name.includes(t) || datumPasst(t, p.birthDate, heute));
      })
    : alle;
  // Treffer am Wortanfang von Vor- oder Nachname zuerst („Anna“: Anna Müller vor Johanna Frank), sonst bleibt die Reihenfolge.
  const amAnfang = (p: T) => {
    const woerter = suchform(`${p.lastName} ${p.firstName}`).split(/[\s-]+/);
    return teile.every((t) => woerter.some((w) => w.startsWith(t)) || datumPasst(t, p.birthDate, heute));
  };
  const treffer = teile.length ? [...gefiltert.filter(amAnfang), ...gefiltert.filter((p) => !amAnfang(p))] : gefiltert;
  const liste = treffer.slice(0, max);
  const fest = gewaehlt && !liste.some((p) => p.id === gewaehlt) ? alle.find((p) => p.id === gewaehlt) : undefined;
  return { liste: fest ? [fest, ...liste] : liste, weitere: Math.max(0, treffer.length - max) };
}

/**
 * Patientenwechsel im Vorschlag: Alter und Versicherung kommen neu aus der Akte. Bonusheft, Härtefall, Erstattung
 * und Bewilligungsjahr bleiben, solange die Versicherung gleich bleibt. Ändert sie sich, gelten sie nicht mehr.
 */
export function faktorenNachWechsel(alt: PatientFactors, akte: { age: number | null; insurance: "GKV" | "PKV" }): { factors: PatientFactors; zurueckgesetzt: boolean } {
  if (alt.insurance === akte.insurance) return { factors: { ...alt, age: akte.age }, zurueckgesetzt: false };
  return { factors: { ...alt, age: akte.age, insurance: akte.insurance, bonusYears: 0, haertefall: false, erstattungProzent: 0 }, zurueckgesetzt: true };
}

/** So viele Einträge zeigt die Liste, wenn das Suchfeld noch leer ist und die Akte lang ist. */
export const LEER_VORSCHAU = 8;

/**
 * Liste unter dem noch leeren Suchfeld (components/PatientSuche.tsx). Bis AUSWAHL_GRENZE Einträge stehen alle da.
 * Bei einer längeren Akte stehen die ersten LEER_VORSCHAU in der Reihenfolge der Seite (nach Nachnamen), dazu die Zahl
 * der übrigen. So sieht man beim ersten Klick ins Feld, wie die Liste aussieht, statt einer leeren Fläche. Das hilft
 * auch im Gastzugang, wo niemand die erfundenen Namen kennt.
 */
export function leereAuswahl<T>(patients: readonly T[]): { liste: T[]; weitere: number } {
  if (patients.length <= AUSWAHL_GRENZE) return { liste: patients.slice(), weitere: 0 };
  return { liste: patients.slice(0, LEER_VORSCHAU), weitere: patients.length - LEER_VORSCHAU };
}
