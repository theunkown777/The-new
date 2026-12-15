// Interaktive Vorschau ohne Anmeldung (app/vorschau, components/VorschauDemo.tsx): Fächer, Eingaben und die zwei
// Muster-Blätter am Ende (Kosteninformation und Vereinbarung zum Unterschreiben). Rein, ohne Datenbank und ohne
// lib/pdf.ts, damit es im Browser läuft und prüfbar bleibt (lib/vorschauDemo.test.ts). Alle Namen und Daten sind erfunden.

import { DEFAULT_PRICES, buildProposal, chosenOption, formatEuro, money, summarize, typeLabelOf, type PatientFactors, type ProposalInput, type ProposalItem } from "@/lib/proposals";
import { DENTAL_ID, istSichtbar, specialty } from "@/lib/specialties";
import { passtZuPerson, vereinbarungFuer } from "@/lib/fachprofile";

/** Erfundene Patientin der Vorschau: Martina Weber, 46, gesetzlich versichert. */
export const VORSCHAU_PATIENT: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };
export const VORSCHAU_PATIENTIN = "Martina Weber";
/** Fester Tag der Vorschau (Stand der Blätter, Vermerk, nächste Schritte). */
export const VORSCHAU_STAND = "02.11.2026";
export const VORSCHAU_HEUTE = new Date("2026-11-02");

/** Reiter der Vorschau ohne Fach in der Adresse. */
export const VORSCHAU_AUSWAHL = ["hausarzt", "haut", "ortho", "zahn", "psych", "physio", "radiologie"];

/** Startfach nach Tor 2: steht dann als erster Reiter. Bis dahin null. */
export const STARTFACH: string | null = null;

/** Fach aus „?fach=“: „zahn“ oder ein sichtbares Fach. Alles andere (unbekannt, ausgeblendet, mehrfach) ist null. */
export function vorschauFach(roh: unknown): string | null {
  if (typeof roh !== "string") return null;
  if (roh === DENTAL_ID) return DENTAL_ID;
  const s = specialty(roh);
  return s && istSichtbar(s) ? s.id : null;
}

/** Reiter: das Fach aus der Adresse zuerst, dann das Startfach, dann die feste Auswahl. Ohne Dopplung. */
export function vorschauAuswahl(start: string | null): string[] {
  return [...new Set([start, STARTFACH, ...VORSCHAU_AUSWAHL].filter((f): f is string => !!f && vorschauFach(f) === f))];
}

/** Name der Beispielpraxis, z. B. „Zahnarztpraxis“ oder das Kurzwort des Fachs. */
export const vorschauPraxis = (fach: string): string => (fach === DENTAL_ID ? "Zahnarztpraxis" : specialty(fach)?.kurz ?? "Praxis");

/**
 * Eingabe der Beispielpraxis. Die Praxis wählt zwei Anlässe, die zur Patientin passen. Mit „Patient fragt danach“
 * steht zuerst der Anlass, den es nur auf Wunsch gibt (z. B. Ästhetik), danach ein Anlass der Praxis.
 */
export function vorschauInput(fach: string, patientFragt = false): ProposalInput {
  if (fach === DENTAL_ID) return { teeth: { "36": "fehlt", "25": "karies_klein" }, globals: {}, patient: VORSCHAU_PATIENT };
  const s = specialty(fach);
  const anlaesse = s?.anlaesse ?? [];
  const normal = anlaesse.filter((a) => !a.nurAufWunsch);
  const passend = normal.filter((a) => passtZuPerson(a, { geschlecht: "W", alter: VORSCHAU_PATIENT.age }));
  const basis = (passend.length ? passend : normal).slice(0, 2);
  const wunsch = patientFragt ? anlaesse.find((a) => a.nurAufWunsch) : undefined;
  const gewaehlt = wunsch ? [wunsch, ...basis].slice(0, 2) : basis;
  return { teeth: {}, globals: {}, patient: VORSCHAU_PATIENT, fach, anlaesse: gewaehlt.map((a) => a.id) };
}

/**
 * Positionen der Vorschau (nur mit Möglichkeiten), in der Reihenfolge der gewählten Anlässe. So steht mit
 * „Patient fragt danach“ die gefragte Leistung oben. Zusatzleistungen bleiben bei ihrem Anlass.
 */
export function vorschauItems(input: ProposalInput): ProposalItem[] {
  const items = buildProposal(input, DEFAULT_PRICES).filter((i) => i.options.length);
  const reihe = input.anlaesse ?? [];
  const rang = (it: ProposalItem) => {
    const n = reihe.indexOf(/^a_(.+?)(?:__|$)/.exec(it.hauptKey ?? it.key)?.[1] ?? "");
    return n < 0 ? reihe.length : n;
  };
  return items.map((it, n) => ({ it, n })).sort((a, b) => rang(a.it) - rang(b.it) || a.n - b.n).map((x) => x.it);
}

/** Selbstzahler- oder Mehrkostenleistung: weder Kassenleistung noch Regelversorgung. */
const nichtKasse = (type: string) => type !== "kasse" && type !== "regel";
/** Betrag mit geschütztem Leerzeichen vor „€“: Zahl und Zeichen brechen auf dem Muster-Blatt nicht auseinander. */
const eurNb = (euro: number) => formatEuro(euro).replace(/ €$/, "\u00a0€");
const ca = (euro: number) => `ca. ${eurNb(euro)}`;

/**
 * Art einer Option für Sätze, in denen sie schon in Klammern steht: „Selbstzahlerleistung, IGeL“ statt
 * „Selbstzahlerleistung (IGeL)“, damit keine doppelte Klammer entsteht. Der Schlüssel in lib/proposals.ts bleibt.
 */
export function artKurz(o: ProposalItem["options"][number], insurance: PatientFactors["insurance"]): string {
  return typeLabelOf(o, insurance).replace(/ \(([^()]+)\)$/, ", $1");
}

/** Eine Möglichkeit im Muster-Blatt: Kassenleistung ohne Eigenanteil als „Kassenleistung, 0 €“, sonst mit Eigenanteil. */
function moeglichkeitText(o: ProposalItem["options"][number], p: PatientFactors): string {
  const eigen = money(o, p).eigen;
  if (o.type === "kasse" && Math.round(eigen) === 0) return `${o.name}: Kassenleistung, ${eurNb(0)}`;
  return `${o.name} (${artKurz(o, p.insurance)}): Eigenanteil ${ca(eigen)}`;
}

export interface VorschauBlaetter {
  kosteninfo: {
    titel: string;
    praxis: string;
    kopf: string;
    befunde: { titel: string; wo: string; moeglichkeiten: { text: string; gewaehlt: boolean }[] }[];
    summe: string;
    fuss: string;
  };
  vereinbarung: {
    titel: string;
    praxis: string;
    kopf: string;
    leistungen: string[];
    ohneAuswahl: string | null;
    saetze: string[];
    vermerk: string | null;
    /** Linien zum Unterschreiben, je Zeile die Beschriftungen nebeneinander. */
    linien: string[][];
    fuss: string;
  };
}

/**
 * Die zwei Muster-Blätter am Ende der Vorschau, so wie die Praxis sie druckt. Nur erfundene Daten.
 * Kosteninformation: je Position die Möglichkeiten mit Betrag; „von der Patientin gewählt“ erst nach dem Senden.
 * Vereinbarung: die gewählten Leistungen, die nicht die Kassenleistung sind, mit den festen Sätzen und Linien.
 */
export function vorschauBlaetter(a: { fach: string; items: ProposalItem[]; choices: Record<string, string>; gesendet: boolean; patientFragt: boolean }): VorschauBlaetter {
  const p = VORSCHAU_PATIENT;
  const praxis = `${vorschauPraxis(a.fach)} am Markt`;
  const befunde = a.items.map((it) => {
    const wahl = chosenOption(it, a.choices);
    return {
      titel: it.title,
      wo: it.where,
      moeglichkeiten: it.options.map((o) => ({
        text: moeglichkeitText(o, p),
        gewaehlt: a.gesendet && wahl?.id === o.id,
      })),
    };
  });
  const leistungen = a.items.flatMap((it) => {
    const o = chosenOption(it, a.choices);
    return o && nichtKasse(o.type) ? [`${o.name} · ${ca(money(o, p).eigen)}`] : [];
  });
  return {
    kosteninfo: {
      titel: "Kosteninformation",
      praxis,
      kopf: `Patientin: ${VORSCHAU_PATIENTIN} · Stand: ${VORSCHAU_STAND}`,
      befunde,
      // Ohne Eigenanteil kein „ca. 0 €“: null ist keine Schätzung.
      summe: `Ihr Eigenanteil nach Ihrer Auswahl: ${Math.round(summarize(a.items, a.choices, p).eigen) === 0 ? eurNb(0) : ca(summarize(a.items, a.choices, p).eigen)}`,
      fuss: "Alle Beträge sind Schätzungen. Das Blatt dokumentiert die Kosteninformation in Textform. Es ersetzt nicht das Gespräch in der Praxis.",
    },
    vereinbarung: {
      titel: `${vereinbarungFuer(a.fach)} (Muster)`,
      praxis,
      kopf: `Patientin: ${VORSCHAU_PATIENTIN}`,
      leistungen,
      ohneAuswahl: leistungen.length ? null : "Noch keine Selbstzahlerleistung gewählt. Tippen Sie in der Ansicht des Patienten eine Option an, die nicht die Kassenleistung ist.",
      saetze: [
        "Diese Leistung zahlt die Krankenkasse nicht oder nur zum Teil. Den genannten Betrag zahle ich selbst.",
        "Die Kassenleistung bekomme ich auch ohne diese Vereinbarung.",
        "Ich wünsche diese Leistung ausdrücklich.",
      ],
      vermerk: a.patientFragt ? `Vermerk der Praxis: Die Patientin hat selbst danach gefragt (${VORSCHAU_STAND}).` : null,
      linien: [["Ort, Datum", "Unterschrift Patientin"], ["Unterschrift der Praxis"]],
      fuss: "Muster mit erfundenen Daten. Den genauen Wortlaut legt Ihre Praxis fest.",
    },
  };
}

