import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatientProposalView } from "@/components/PatientProposalView";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";
import { kostenuebersicht } from "@/lib/kostenuebersicht";
import {
  aufpreisGegenBasis,
  buildLetter,
  buildProposal,
  chosenOption,
  DEFAULT_PRICES,
  money,
  summarize,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
} from "@/lib/proposals";
import { specialty } from "@/lib/specialties";
import { basisHinweis, istKasseImPunkt, patientWahlGueltig } from "@/lib/vorschlagStand";

// Ergotherapie und Logopädie auf Verordnung: die Behandlungen einzeln, jeweils mit Vertragspreis (bis 30.12.2026 je eine Leistung mit
// Beispielwert, 450 € und 500 €). Quellen stehen an den Optionen in lib/specialties.ts, der Rechenweg in lib/amtlich/heilmittel.test.ts.

const SILVESTER = new Date("2026-12-31T10:00:00Z");
const patient = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 41, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuzahlungJahr: 2026, ...x });

interface Fach {
  fach: "ergo" | "logo";
  anlass: string;
  /** [Option, Name, Preis, Zeit je Einheit (Logopädie: steht im Namen), Eigenanteil bei erster Behandlung bis 31.12.2026, ab 1.1.2027] */
  einzeln: [id: string, name: string, preis: number, zeit: string | undefined, eigen2026: number, eigen2027: number][];
  /** Behandlung in der Gruppe: [Option, Preis, Eigenanteil 2026, 2027] */
  gruppe: [id: string, preis: number, eigen2026: number, eigen2027: number];
  /** Hinweise am Punkt; mit „Kasse“ nur für gesetzlich Versicherte */
  hinweise: { fuerAlle: string; kasse: string[] };
  basisZeile: string;
}

const FAECHER: Fach[] = [
  {
    fach: "ergo",
    anlass: "ergo_behandlung",
    einzeln: [
      ["ergo_rezept", "Motorisch-funktionelle Behandlung auf Verordnung (10 Einheiten)", 593, "30 Minuten Therapiezeit je Einheit.", 69, 74],
      ["ergo_sensomotorisch", "Sensomotorisch-perzeptive Behandlung auf Verordnung (10 Einheiten)", 790, "45 Minuten Therapiezeit je Einheit.", 89, 94],
      ["ergo_hirnleistung", "Hirnleistungstraining auf Verordnung (10 Einheiten)", 593, "Mindestens 30 Minuten Therapiezeit je Einheit.", 69, 74],
      ["ergo_psychisch", "Psychisch-funktionelle Behandlung auf Verordnung (10 Einheiten)", 988, "60 Minuten Therapiezeit je Einheit.", 109, 114],
    ],
    gruppe: ["ergo_gruppe", 208, 31, 36],
    hinweise: {
      fuerAlle: "Welche Behandlung es ist und ob sie allein oder in der Gruppe stattfindet, steht auf der Verordnung.",
      kasse: [
        "Bei einer Blankoverordnung wählt Ihre Praxis die Behandlung aus. Auch dann zahlt die Kasse.",
        "Bei der ersten Verordnung kann einmal die Analyse des Bedarfs dazukommen (Gespräch über Ziele und Therapieplan). Sie ist in den Beträgen nicht enthalten. Die Kasse zahlt sie, Ihre gesetzliche Zuzahlung dafür: ca. 4 bis 5 €, für Kinder nichts.",
      ],
    },
    basisZeile: "Fünf Basisleistungen zur Wahl. Keine davon ist eine Wahlleistung.",
  },
  {
    fach: "logo",
    anlass: "sprache",
    einzeln: [
      ["logo_rezept", "Logopädie auf Verordnung (10 Einheiten à 30 Minuten)", 571, undefined, 67, 72],
      ["logo_45", "Logopädie auf Verordnung (10 Einheiten à 45 Minuten)", 761, undefined, 86, 91],
      ["logo_60", "Logopädie auf Verordnung (10 Einheiten à 60 Minuten)", 951, undefined, 105, 110],
    ],
    gruppe: ["logo_gruppe", 342, 44, 49],
    hinweise: {
      fuerAlle: "Wie lange eine Einheit dauert und ob sie allein oder in der Gruppe stattfindet, steht auf der Verordnung.",
      kasse: [
        "Bei der ersten Verordnung kommt vor der ersten Einheit einmal die Erstdiagnostik dazu (Untersuchung, 60 Minuten, an einem eigenen Tag). Sie ist in den Beträgen nicht enthalten. Die Kasse zahlt sie, Ihre gesetzliche Zuzahlung dafür: ca. 12 €, für Kinder nichts.",
      ],
    },
    basisZeile: "Vier Basisleistungen zur Wahl. Keine davon ist eine Wahlleistung.",
  },
];

const vorschlag = (f: Fach, p: PatientFactors = patient(), prices?: Record<string, number>): ProposalItem[] =>
  buildProposal({ teeth: {}, globals: {}, patient: p, fach: f.fach, anlaesse: [f.anlass], ...(prices ? { med: { prices, custom: [] } } : {}) } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
const haupt = (f: Fach, items: ProposalItem[]) => items.find((i) => i.key === `a_${f.anlass}`)!;
const kasse = (f: Fach) => [...f.einzeln.map((z) => z[0]), f.gruppe[0]];

const ansicht = (f: Fach, p: PatientFactors, choices: Record<string, string> = {}) =>
  renderToStaticMarkup(
    createElement(PatientProposalView, {
      token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items: vorschlag(f, p), patient: p, initialChoices: choices, empfehlung: {}, alreadyResponded: null,
      showJahresvergleich: false, tageBisStichtag: 1, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: "de", dental: false, fach: f.fach,
    }),
  ).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(SILVESTER);
});
afterEach(() => {
  vi.useRealTimers();
});

describe.each(FAECHER)("$fach: Behandlungen auf Verordnung mit Vertragspreis", (f) => {
  it("alle Behandlungen sind Kassenleistung ohne Aufpreis, die erste ist vorausgewählt, die Gruppe steht dahinter", () => {
    const p = patient();
    const items = vorschlag(f, p);
    const punkt = haupt(f, items);
    expect(punkt.options.map((o) => o.id)).toEqual(kasse(f));
    expect(punkt.options.slice(0, f.einzeln.length).map((o) => [o.name, o.total, o.einordnung])).toEqual(f.einzeln.map((z) => [z[1], z[2], z[3]]));
    expect(punkt.recommended).toBe(f.einzeln[0][0]);
    expect(chosenOption(punkt, {})?.id).toBe(f.einzeln[0][0]);
    for (const o of punkt.options) {
      const aufpreis = aufpreisGegenBasis(punkt, o, p, { zahn: false, alle: items });
      expect(aufpreis, o.id).toBeNull();
      expect(istKasseImPunkt(punkt, o, aufpreis), o.id).toBe(true);
    }
  });

  it("Eigenanteil: 10 % und einmal 10 €, bei erster Behandlung ab 1.1.2027 15 €, für Kinder nichts", () => {
    const eigen = (p: PatientFactors) => haupt(f, vorschlag(f, p)).options.map((o) => Math.round(money(o, p).eigen));
    expect(eigen(patient())).toEqual([...f.einzeln.map((z) => z[4]), f.gruppe[2]]);
    expect(eigen(patient({ zuzahlungJahr: 2027 }))).toEqual([...f.einzeln.map((z) => z[5]), f.gruppe[3]]);
    expect(eigen(patient({ age: 7 }))).toEqual(kasse(f).map(() => 0));
  });

  it("gespeicherte Vorschläge: die Wahl bleibt gültig und ein eigener Preis gilt für die erste Behandlung", () => {
    const [id, , , , eigen2026] = f.einzeln[0];
    const wahl = { [`a_${f.anlass}`]: id };
    const items = vorschlag(f);
    expect(chosenOption(haupt(f, items), wahl)?.id).toBe(id);
    expect(patientWahlGueltig(items, null, wahl)).toEqual(wahl);
    expect(Math.round(summarize(items, wahl, patient()).eigen)).toBe(eigen2026);
    const eigenerPreis = haupt(f, vorschlag(f, patient(), { [id]: 480 })).options;
    expect(eigenerPreis.map((o) => o.total)).toEqual([480, ...f.einzeln.slice(1).map((z) => z[2]), f.gruppe[1]]);
  });

  it("Patientenansicht, Schreiben und Kostenübersicht nennen Behandlung, Zeit, Betrag und Hinweise", () => {
    const p = patient();
    const items = vorschlag(f, p);
    const [id, name, , zeit, e26, e27] = f.einzeln[1];
    const zeiten = f.einzeln.map((z) => z[3]).filter((t) => t !== undefined);
    const choices = { [`a_${f.anlass}`]: id };
    const hinweise = [f.hinweise.fuerAlle, ...f.hinweise.kasse];
    const seite = ansicht(f, p, choices);
    for (const z of f.einzeln) for (const t of [z[1], `${z[4]} €`, `${z[5]} €`]) expect(seite, t).toContain(t);
    for (const t of [...zeiten, ...hinweise]) expect(seite, t).toContain(t);
    const brief = buildLetter({ items, choices, patient: p, patientName: "Frau Test", practiceName: "Praxis Test", date: SILVESTER, fach: f.fach });
    for (const t of [...zeiten, ...hinweise, `Besprochene Wahl: ${name}`, `Summe Ihres Eigenanteils bei der besprochenen Wahl: ca. ${e26} €`, `Erste Behandlung ab 1.1.2027: ca. ${e27} €`]) expect(brief, t).toContain(t);
    const blatt = kostenuebersicht({ praxis: "Praxis Test", items, patient: p, praxisWahl: choices, patientWahl: null, dental: false, therapie: true, fach: f.fach, now: SILVESTER });
    const optionen = blatt.positionen[0].optionen;
    expect(optionen.slice(0, f.einzeln.length).map((o) => [o.name, o.einordnung, o.eigen])).toEqual(f.einzeln.map((z) => [z[1], z[3] ?? "", `ca. ${z[4]} €`]));
    expect(optionen.find((o) => o.name === name)).toMatchObject({ einordnung: zeit ?? "", markierung: "von Ihrer Praxis vorgemerkt" });
  });

  it("Privatversicherte: Basisleistungen zum vollen Betrag, ohne Kassenwort und ohne Zuzahlung, die Hinweise für Kassenpatienten fallen weg", () => {
    const p = patient({ insurance: "PKV" });
    const punkt = haupt(f, vorschlag(f, p));
    expect(punkt.options.map((o) => money(o, p).eigen)).toEqual([...f.einzeln.map((z) => z[2]), f.gruppe[1]]);
    expect(basisHinweis(punkt, true, (o) => o.type === "kasse")).toBe(f.basisZeile);
    for (const o of punkt.options) expect([o.name, ...o.benefits, o.hinweis, o.einordnung].join(" "), o.id).not.toMatch(/Kass|Zuzahlung/);
    const seite = ansicht(f, p);
    expect(seite).toContain(f.hinweise.fuerAlle);
    for (const t of f.hinweise.kasse) expect(seite, t).not.toContain(t);
    expect(seite).not.toMatch(/Zuzahlung|Blankoverordnung/);
    expect(seite.split("Ob Ihre Versicherung zahlt, hängt von Ihrem Tarif ab. Bitte vorher fragen.").length - 1).toBeGreaterThan(0);
  });

  it("die Texte werten nicht", () => {
    const anlass = specialty(f.fach)!.anlaesse.find((a) => a.id === f.anlass)!;
    const texte = [...(anlass.notes ?? []), ...anlass.options.flatMap((o) => [o.name, ...o.benefits, o.kasseWenn ?? "", o.einordnung ?? ""])];
    for (const t of texte) expect(t).not.toMatch(/besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i);
  });
});

describe("Ergotherapie: Kasse und Selbstzahler beim Hirnleistungstraining", () => {
  const ergo = FAECHER[0];

  it("mit Verordnung Kassenleistung im Punkt, ohne Verordnung eigener Zusatz auf Wunsch", () => {
    const items = vorschlag(ergo);
    const zusatz = items.find((i) => i.options.some((o) => o.id === "hirnleistung"))!;
    expect(zusatz.key).not.toBe(haupt(ergo, items).key);
    const o = zusatz.options.find((x) => x.id === "hirnleistung")!;
    expect(o).toMatchObject({ name: "Hirnleistungstraining ohne Verordnung (10 Einheiten)", type: "igel", total: 450, hinweis: "Mit Verordnung Kassenleistung." });
    expect(chosenOption(zusatz, {})?.id).not.toBe("hirnleistung"); // nicht vorausgewählt
    expect(money(o, patient()).eigen).toBe(450);
  });

  it("der Betrag für die Gruppe sagt, für welche Behandlung er gilt", () => {
    const gruppe = haupt(ergo, vorschlag(ergo)).options.find((o) => o.id === "ergo_gruppe")!;
    expect(gruppe.einordnung).toBe("Betrag für die motorisch-funktionelle Behandlung in der Gruppe. Für andere Behandlungen in der Gruppe gilt ein anderer Betrag.");
  });
});
