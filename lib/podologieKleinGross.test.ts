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

// Podologische Behandlung klein und groß: zwei Kassenleistungen mit Vertragspreis (bis 30.12.2026 eine Leistung mit dem
// Beispielwert 240 €). Quellen stehen an den Optionen in lib/specialties.ts, der Rechenweg in lib/amtlich/heilmittel.test.ts.

const DEZEMBER = new Date("2026-12-30T10:00:00Z");
const patient = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 62, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuzahlungJahr: 2026, ...x });
const vorschlag = (p: PatientFactors = patient(), prices?: Record<string, number>): ProposalItem[] =>
  buildProposal({ teeth: {}, globals: {}, patient: p, fach: "podo", anlaesse: ["fuss"], ...(prices ? { med: { prices, custom: [] } } : {}) } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
const haupt = (items: ProposalItem[]) => items.find((i) => i.key === "a_fuss")!;
const KLEIN = "Kleine podologische Behandlung auf Verordnung (6 Behandlungen)";
const GROSS = "Große podologische Behandlung auf Verordnung (6 Behandlungen)";
const WER_ENTSCHEIDET = "Ob klein oder groß, richtet sich nach der Verordnung und der Therapiezeit (ohne Vor- und Nachbereitung). Die Therapiezeit ermittelt Ihre Praxis.";

const ansicht = (p: PatientFactors, choices: Record<string, string> = {}) =>
  renderToStaticMarkup(
    createElement(PatientProposalView, {
      token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items: vorschlag(p), patient: p, initialChoices: choices, empfehlung: {}, alreadyResponded: null,
      showJahresvergleich: false, tageBisStichtag: 2, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: "de", dental: false, fach: "podo",
    }),
  ).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(DEZEMBER);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("Podologische Behandlung klein und groß", () => {
  it("klein steht zuerst und ist vorausgewählt, groß gleich dahinter, beide sind Kassenleistung ohne Aufpreis", () => {
    const p = patient();
    const items = vorschlag(p);
    const punkt = haupt(items);
    expect(punkt.options.map((o) => o.id)).toEqual(["podo_rezept", "podo_gross", "fusspflege"]);
    expect(punkt.options.slice(0, 2).map((o) => o.name)).toEqual([KLEIN, GROSS]);
    expect(punkt.recommended).toBe("podo_rezept");
    expect(chosenOption(punkt, {})?.id).toBe("podo_rezept");
    for (const o of punkt.options.slice(0, 2)) {
      const aufpreis = aufpreisGegenBasis(punkt, o, p, { zahn: false, alle: items });
      expect(aufpreis, o.id).toBeNull();
      expect(istKasseImPunkt(punkt, o, aufpreis), o.id).toBe(true);
    }
  });

  it("Eigenanteil: 34 und 43 €, bei erster Behandlung ab 1.1.2027 39 und 48 €, für Kinder nichts", () => {
    const eigen = (p: PatientFactors) => haupt(vorschlag(p)).options.slice(0, 2).map((o) => Math.round(money(o, p).eigen));
    expect(eigen(patient())).toEqual([34, 43]);
    expect(eigen(patient({ zuzahlungJahr: 2027 }))).toEqual([39, 48]);
    expect(eigen(patient({ age: 12 }))).toEqual([0, 0]);
  });

  it("gespeicherte Vorschläge: die Wahl bleibt gültig und ein eigener Preis gilt für die kleine Behandlung", () => {
    const wahl = { a_fuss: "podo_rezept" };
    const items = vorschlag();
    expect(chosenOption(haupt(items), wahl)?.id).toBe("podo_rezept");
    expect(patientWahlGueltig(items, null, wahl)).toEqual(wahl);
    expect(Math.round(summarize(items, wahl, patient()).eigen)).toBe(34); // wie mit dem früheren Beispielwert 240 €
    const eigenerPreis = haupt(vorschlag(patient(), { podo_rezept: 250 })).options;
    expect(eigenerPreis.slice(0, 2).map((o) => o.total)).toEqual([250, 333]);
  });

  it("sagt an jeder Stelle, was klein und groß heißt und wer die Therapiezeit ermittelt", () => {
    const p = patient();
    const items = vorschlag(p);
    const zeiten = ["Bis 20 Minuten Therapiezeit je Behandlung.", "Mehr als 20 Minuten Therapiezeit je Behandlung."];
    const nurMit = "Nur wenn die Komplexbehandlung (Hornhaut und Nägel) auf der Verordnung steht.";
    const seite = ansicht(p, { a_fuss: "podo_gross" });
    for (const t of [KLEIN, GROSS, "34 €", "43 €", "39 €", "48 €", ...zeiten, nurMit, WER_ENTSCHEIDET]) expect(seite, t).toContain(t);
    const brief = buildLetter({ items, choices: { a_fuss: "podo_gross" }, patient: p, patientName: "Frau Test", practiceName: "Praxis Test", date: DEZEMBER, fach: "podo" });
    for (const t of [...zeiten, nurMit, WER_ENTSCHEIDET, `Besprochene Wahl: ${GROSS}`, "Summe Ihres Eigenanteils bei der besprochenen Wahl: ca. 43 €", "Erste Behandlung ab 1.1.2027: ca. 48 €"]) expect(brief, t).toContain(t);
    const blatt = kostenuebersicht({ praxis: "Praxis Test", items, patient: p, praxisWahl: { a_fuss: "podo_gross" }, patientWahl: null, dental: false, therapie: true, fach: "podo", now: DEZEMBER });
    expect(blatt.positionen[0].optionen.slice(0, 2).map((o) => [o.name, o.einordnung, o.eigen, o.markierung])).toEqual([
      [KLEIN, zeiten[0], "ca. 34 €", ""],
      [GROSS, zeiten[1], "ca. 43 €", "von Ihrer Praxis vorgemerkt"],
    ]);
  });

  it("Privatversicherte: zwei Basisleistungen, ohne Kassenwort und ohne Zuzahlung", () => {
    const p = patient({ insurance: "PKV" });
    const punkt = haupt(vorschlag(p));
    const zwei = punkt.options.slice(0, 2);
    expect(zwei.map((o) => money(o, p).eigen)).toEqual([238, 333]);
    expect(basisHinweis(punkt, true, (o) => o.type === "kasse")).toBe("Zwei Basisleistungen zur Wahl. Keine davon ist eine Wahlleistung.");
    for (const o of zwei) expect([o.name, ...o.benefits, o.hinweis, o.einordnung].join(" "), o.id).not.toMatch(/Kass|Zuzahlung/);
    expect(ansicht(p)).not.toMatch(/Zuzahlung/);
  });

  it("die Texte werten nicht", () => {
    const fuss = specialty("podo")!.anlaesse.find((a) => a.id === "fuss")!;
    const texte = [...(fuss.notes ?? []), ...fuss.options.flatMap((o) => [o.name, ...o.benefits, o.kasseWenn ?? "", o.einordnung ?? ""])];
    for (const t of texte) expect(t).not.toMatch(/besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i);
  });
});
