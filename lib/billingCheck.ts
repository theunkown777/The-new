// Abrechnungsprüfung: zeigt, was in Sorrida offen oder unvollständig erfasst ist.
// 0. Vorschläge mit Selbstzahler- oder Mehrkostenanteil, bei denen keine Vereinbarung auf Papier vermerkt ist.
// 1. Leistungen ohne Abrechnung: Termin erschienen, aber keine Dokumentation;
//    Vorschlag angenommen, aber weder Rechnung in Sorrida noch Haken „In der Praxissoftware abgerechnet“.
// 2. Fehler in der Leistungserfassung: Faktor über Schwelle ohne Begründung,
//    Ausschlüsse, Häufigkeitsgrenzen. (Abhängigkeiten zwischen Positionen
//    prüft schon die Vorlage bei der Erfassung.)
// Die Prüfung ersetzt keine Abrechnungsprüfung der Praxissoftware oder der
// KZV/KV; sie fängt typische Lücken vorher ab. Jeder Hinweis hat einen festen Schlüssel,
// damit die Praxis ihn abhaken kann (PruefungErledigt).

import { validateFaktor, findExclusionConflicts } from "@/lib/serviceRules";
import { parseDependsOn } from "@/lib/serviceDependency";
import { datumDE } from "@/lib/datum";
import { vereinbarungNoetig } from "@/lib/vereinbarung";

export type BefundArt = "ohne_vereinbarung" | "ohne_doku" | "ohne_rechnung" | "faktor" | "ausschluss" | "frequenz";

export const BEFUND_ARTEN: readonly BefundArt[] = ["ohne_vereinbarung", "ohne_rechnung", "ohne_doku", "faktor", "ausschluss", "frequenz"];

export interface Befund {
  art: BefundArt;
  /** Fester Schlüssel „<art>:<id>“, bleibt bei jedem Laden gleich (zum Abhaken). */
  schluessel: string;
  schwere: "hoch" | "mittel";
  text: string;
  patientId: string;
  href: string;
  /** Geschätzter Betrag in Cent, falls bekannt. */
  betragCent?: number;
}

export const ART_TITEL: Record<BefundArt, string> = {
  ohne_vereinbarung: "Vereinbarung auf Papier nicht vermerkt",
  ohne_doku: "Termin ohne Dokumentation",
  ohne_rechnung: "Angenommener Vorschlag ohne Rechnung",
  faktor: "Faktor ohne Begründung",
  ausschluss: "Positionen schließen sich aus",
  frequenz: "Häufigkeitsgrenze überschritten",
};

/** Überschrift einer Prüfart. Rechnet die Praxis über die Praxissoftware ab, zählt der Haken statt der Rechnung. */
export function artTitel(art: BefundArt, ueberPvs = false): string {
  if (art === "ohne_rechnung" && ueberPvs) return "Angenommen, noch nicht als abgerechnet vermerkt";
  return ART_TITEL[art];
}

/** Kurze Hinweise unter der Überschrift: was die Praxis tun kann. */
export const ART_HINWEIS = {
  ohne_vereinbarung:
    "Bei Selbstzahler- und Mehrkostenleistungen ist meist vor der Leistung eine schriftliche Vereinbarung nötig. Liegt das unterschriebene Blatt vor, vermerken Sie es. Ist keine nötig, haken Sie den Hinweis ab.",
  ohne_rechnung_pvs: "Setzen Sie den Haken, sobald der Eigenanteil in Ihrer Praxissoftware abgerechnet ist.",
  ohne_rechnung: "Erstellen Sie die Rechnung unter Zahlungen. Rechnen Sie in der Praxissoftware ab, setzen Sie stattdessen den Haken.",
} as const;

export function artHinweis(art: BefundArt, ueberPvs = false): string | null {
  if (art === "ohne_vereinbarung") return ART_HINWEIS.ohne_vereinbarung;
  if (art === "ohne_rechnung") return ueberPvs ? ART_HINWEIS.ohne_rechnung_pvs : ART_HINWEIS.ohne_rechnung;
  return null;
}

/** Art aus einem Schlüssel „<art>:…“ lesen; null, wenn unbekannt oder ohne Kennung. */
export function artAusSchluessel(schluessel: string): { art: BefundArt; teile: string[] } | null {
  const teile = schluessel.split(":");
  const art = teile[0] as BefundArt;
  if (!BEFUND_ARTEN.includes(art)) return null;
  const rest = teile.slice(1);
  const anzahl = art === "ohne_doku" || art === "ohne_rechnung" || art === "ohne_vereinbarung" ? 1 : art === "ausschluss" ? 3 : 2;
  if (rest.length !== anzahl || rest.some((t) => !t)) return null;
  return { art, teile: rest };
}

export interface Erledigt {
  am: Date;
  von: string;
}

/** Teilt Hinweise in offene und abgehakte. Abgehakte tragen Zeit und Name. */
export function erledigtTrennen(befunde: Befund[], erledigt: Map<string, Erledigt>): { offen: Befund[]; erledigt: (Befund & { erledigt: Erledigt })[] } {
  const offen: Befund[] = [];
  const zu: (Befund & { erledigt: Erledigt })[] = [];
  for (const b of befunde) {
    const e = erledigt.get(b.schluessel);
    if (e) zu.push({ ...b, erledigt: e });
    else offen.push(b);
  }
  return { offen, erledigt: zu };
}

export interface CatalogItem {
  id: string;
  code: string;
  title: string;
  faktorMin: number | null;
  faktorMax: number | null;
  regelhoechstfaktor: number | null;
  begruendungspflichtAbFaktor: number | null;
  ausschlussMit: string | null;
  frequenzlimitAnzahl: number | null;
  frequenzlimitZeitraumTage: number | null;
}

export interface CheckInput {
  now: Date;
  appointments: { id: string; patientId: string; start: Date; status: string; reason: string }[];
  reports: {
    id: string;
    patientId: string;
    createdAt: Date;
    treatmentDate: Date | null;
    entries: { catalogItemId: string; performed: boolean; faktor: number | null; begruendung: string | null; quantity: number }[];
  }[];
  proposals: {
    id: string;
    patientId: string;
    status: string;
    eigenanteilCent: number;
    updatedAt: Date;
    /** Rechnung in Sorrida oder Haken „In der Praxissoftware abgerechnet“. */
    invoiced: boolean;
    agreedAt?: Date | null;
    baseTotalCent?: number;
    planTotalCent?: number;
    /** Vereinbarung auf Papier vermerkt. Fehlt der Wert, prüft Sorrida die Vereinbarung nicht. */
    vereinbarungVermerkt?: boolean;
  }[];
  catalog: Map<string, CatalogItem>;
  patientName: Map<string, string>;
  /** Praxis rechnet über die Praxissoftware ab (Practice.abrechnungUeberPvs). */
  ueberPvs?: boolean;
}

const DAY = 864e5;
const fmt = (d: Date) => datumDE(d, { day: "2-digit", month: "2-digit" });

export function billingCheck(i: CheckInput): Befund[] {
  const vorn: Befund[] = [];
  const out: Befund[] = [];
  const name = (id: string) => i.patientName.get(id) ?? "Patient";
  const datum = (r: CheckInput["reports"][number]) => r.treatmentDate ?? r.createdAt;

  // 1a. Erschienen, aber am selben Tag (±1 Tag) keine Dokumentation.
  for (const a of i.appointments) {
    if (a.status !== "ERSCHIENEN" || i.now.getTime() - a.start.getTime() < DAY / 2) continue;
    const doku = i.reports.some((r) => r.patientId === a.patientId && Math.abs(datum(r).getTime() - a.start.getTime()) <= 1.5 * DAY);
    if (!doku) {
      out.push({
        art: "ohne_doku",
        schwere: "hoch",
        schluessel: `ohne_doku:${a.id}`,
        text: `${name(a.patientId)} war am ${fmt(a.start)} da (${a.reason}), es gibt aber keinen Bericht mit erfassten Leistungen.`,
        patientId: a.patientId,
        href: `/abschluss/new?patientId=${a.patientId}`,
      });
    }
  }

  // 0. Selbstzahler- oder Mehrkostenanteil gewählt (angenommen oder digital bestätigt), aber keine Vereinbarung
  //    auf Papier vermerkt. Ohne Eurobetrag: Es geht um die Vereinbarung, nicht um Geld.
  for (const p of i.proposals) {
    if (p.vereinbarungVermerkt !== false || p.baseTotalCent === undefined || p.planTotalCent === undefined) continue;
    if (!vereinbarungNoetig({ status: p.status, baseTotalCent: p.baseTotalCent, planTotalCent: p.planTotalCent })) continue;
    const angenommen = p.status === "ANGENOMMEN";
    if (!angenommen && !p.agreedAt) continue;
    vorn.push({
      art: "ohne_vereinbarung",
      schluessel: `ohne_vereinbarung:${p.id}`,
      schwere: "hoch",
      text: angenommen
        ? `${name(p.patientId)}: Vorschlag seit ${fmt(p.updatedAt)} angenommen. Eine Vereinbarung auf Papier ist nicht vermerkt.`
        : `${name(p.patientId)}: Kosteninformation am ${fmt(p.agreedAt!)} digital bestätigt. Eine Vereinbarung auf Papier ist nicht vermerkt.`,
      patientId: p.patientId,
      href: `/proposals/${p.id}#vereinbarung`,
    });
  }

  // 1b. Angenommen, Eigenanteil > 0, weder Rechnung in Sorrida noch Haken „In der Praxissoftware abgerechnet“.
  for (const p of i.proposals) {
    if (p.status !== "ANGENOMMEN" || p.eigenanteilCent <= 0 || p.invoiced) continue;
    out.push({
      art: "ohne_rechnung",
      schluessel: `ohne_rechnung:${p.id}`,
      schwere: "hoch",
      text: i.ueberPvs
        ? `${name(p.patientId)}: Vorschlag seit ${fmt(p.updatedAt)} angenommen, in der Praxissoftware noch nicht als abgerechnet vermerkt.`
        : `${name(p.patientId)}: Vorschlag seit ${fmt(p.updatedAt)} angenommen, Eigenanteil noch nicht in Rechnung gestellt.`,
      patientId: p.patientId,
      // Direkt zur Karte „Abrechnung“ mit dem Haken (app/(app)/proposals/[id]/page.tsx, id="abgerechnet").
      href: `/proposals/${p.id}#abgerechnet`,
      betragCent: p.eigenanteilCent,
    });
  }

  // 2. Leistungserfassung je Bericht.
  for (const r of i.reports) {
    const performed = r.entries.filter((e) => e.performed);
    const ids = performed.map((e) => e.catalogItemId);
    for (const e of performed) {
      const c = i.catalog.get(e.catalogItemId);
      if (!c) continue;
      const fehler = validateFaktor(e.faktor, e.begruendung, c, `${c.code} ${c.title}`);
      if (fehler) out.push({ art: "faktor", schluessel: `faktor:${r.id}:${c.id}`, schwere: "mittel", text: `${name(r.patientId)}, ${fmt(datum(r))}: ${fehler}`, patientId: r.patientId, href: `/reports/${r.id}` });
    }
    const byId = new Map([...i.catalog.values()].map((c) => [c.id, { id: c.id, title: `${c.code} ${c.title}`, ausschlussMit: parseDependsOn(c.ausschlussMit) }]));
    for (const { a, b } of findExclusionConflicts(ids, byId)) {
      out.push({ art: "ausschluss", schluessel: `ausschluss:${r.id}:${[a.id, b.id].sort().join(":")}`, schwere: "mittel", text: `${name(r.patientId)}, ${fmt(datum(r))}: „${a.title}“ und „${b.title}“ sind nicht nebeneinander abrechenbar.`, patientId: r.patientId, href: `/reports/${r.id}` });
    }
  }

  // Häufigkeit je Patient und Position über alle Berichte im Zeitraum.
  // Fest sortiert (Behandlungsdatum, dann ID): Der Schlüssel hängt am frühesten Bericht, mit dem die Grenze überschritten ist,
  // und bleibt so bei jedem Laden gleich, egal in welcher Reihenfolge die Berichte ankommen.
  const gemeldet = new Set<string>();
  const nachDatum = [...i.reports].sort((a, b) => datum(a).getTime() - datum(b).getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const r of nachDatum) {
    for (const e of r.entries.filter((x) => x.performed)) {
      const c = i.catalog.get(e.catalogItemId);
      if (!c?.frequenzlimitAnzahl || !c.frequenzlimitZeitraumTage) continue;
      const key = `${r.patientId}|${c.id}`;
      if (gemeldet.has(key)) continue;
      const seit = datum(r).getTime() - c.frequenzlimitZeitraumTage * DAY;
      const anzahl = i.reports
        .filter((x) => x.patientId === r.patientId && datum(x).getTime() > seit && datum(x).getTime() <= datum(r).getTime())
        .reduce((a, x) => a + x.entries.filter((y) => y.performed && y.catalogItemId === c.id).reduce((s, y) => s + y.quantity, 0), 0);
      if (anzahl > c.frequenzlimitAnzahl) {
        gemeldet.add(key);
        out.push({
          art: "frequenz",
          schluessel: `frequenz:${r.id}:${c.id}`,
          schwere: "mittel",
          text: `${name(r.patientId)}: „${c.code} ${c.title}“ ${anzahl}× in ${c.frequenzlimitZeitraumTage} Tagen, erlaubt sind ${c.frequenzlimitAnzahl}×.`,
          patientId: r.patientId,
          href: `/reports/${r.id}`,
        });
      }
    }
  }

  // Die Vereinbarung steht immer zuerst, danach wie bisher erst „hoch“, dann „mittel“.
  return [...vorn, ...out.sort((a, b) => (a.schwere === b.schwere ? 0 : a.schwere === "hoch" ? -1 : 1))];
}
