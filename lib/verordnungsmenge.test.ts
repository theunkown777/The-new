import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatientProposalView } from "@/components/PatientProposalView";
import { SpecialtySettings } from "@/components/SpecialtySettings";
import { Punkt } from "@/components/vorschlag/Punkt";
import { rowsOf } from "@/lib/analytics";
import { favoritSchema, favoritenLesen } from "@/lib/favoriten";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";
import { KLARE_NAMEN, klarerName } from "@/lib/klareNamen";
import { kostenuebersicht } from "@/lib/kostenuebersicht";
import { buildLetter, buildProposal, DEFAULT_PRICES, money, summarize, type PatientFactors, type ProposalInput, type ProposalItem } from "@/lib/proposals";
import { computeProposal, proposalInputSchema, vorschlagLesen } from "@/lib/proposalSchema";
import { ALLE_SPECIALTIES, specialty, type MedOption } from "@/lib/specialties";
import { gueltigeAnzahl, hoechstmengeText, mengeVon, mitAnzahl, nameMitAnzahl, nameOhneAnzahl } from "@/lib/verordnungsmenge";

// Zahl der Behandlungen auf der Verordnung, im Vorschlag wählbar (lib/verordnungsmenge.ts). Quellen der Preise stehen an den
// Leistungen in lib/specialties.ts und lib/fachangebote.ts, die der Höchstmengen in lib/verordnungsmenge.ts.

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh() {} }) }));

const SILVESTER = new Date("2026-12-31T10:00:00Z");
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(SILVESTER);
});
afterEach(() => {
  vi.useRealTimers();
});

const FAECHER = ["physio", "ergo", "logo", "podo"] as const;
type Fach = (typeof FAECHER)[number];

const patient = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 41, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuzahlungJahr: 2026, ...x });
const eingabe = (fach: string, anlass: string, anzahl?: unknown, x: { p?: PatientFactors; prices?: Record<string, number> } = {}): ProposalInput =>
  ({ teeth: {}, globals: {}, patient: x.p ?? patient(), fach, anlaesse: [anlass], ...(anzahl === undefined ? {} : { anzahl: { [anlass]: anzahl } }), med: { prices: x.prices ?? {}, custom: [] } }) as ProposalInput;
const vorschlag = (...a: Parameters<typeof eingabe>): ProposalItem[] => buildProposal(eingabe(...a), DEFAULT_PRICES);
const option = (items: ProposalItem[], id: string) => items.flatMap((i) => i.options).find((o) => o.id === id)!;
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

/** Alle Leistungen der Fächer mit ihrem Anlass. */
const leistungen = (faecher: readonly string[]) =>
  faecher.flatMap((fach) => specialty(fach)!.anlaesse.flatMap((a) => a.options.map((o) => ({ fach, anlass: a.id, o }))));

/** Leistung → Positionen des Vertrags, aus denen sich der Preis einer Behandlung zusammensetzt. */
const POSITIONEN: Record<string, string[]> = {
  kg_rezept: ["X0501"], mt_rezept: ["X1201"], kgg_rezept: ["X0507"], kmt_rezept: ["X0106"], waerme_rezept: ["X1501"], kg_gruppe_rezept: ["X0601"],
  elektro_rezept: ["X1302"], ph_mld_waerme: ["X1530"], ph_bb_gruppe: ["X0601"], ph_bb_elektro: ["X1302"],
  ergo_rezept: ["X4102"], ergo_sensomotorisch: ["X4103"], ergo_hirnleistung: ["X4104"], ergo_psychisch: ["X4105"], ergo_gruppe: ["X4209"],
  ergo_thermisch: ["X4301"], er_hand_kasse: ["X4102"],
  logo_rezept: ["33102"], logo_45: ["33103"], logo_60: ["33104"], logo_gruppe: ["33222"], lo_stimme_kasse: ["33103"],
  podo_rezept: ["78010", "78030"], podo_gross: ["78020", "78030"],
};

describe("Preis je Behandlung", () => {
  const amtlich = JSON.parse(readFileSync("data/amtlich/heilmittel.json", "utf8")) as { leistungen: { code: string; hinweis?: string; euroCent: number }[] };
  const cent = (codes: string[], bisEnde2026: boolean) =>
    codes.reduce((summe, code) => {
      const l = amtlich.leistungen.find((x) => x.code === code)!;
      const alt = l.hinweis?.match(/Bis 31\.12\.2026: (\d+),(\d\d) €/);
      return summe + (bisEnde2026 && alt ? Number(alt[1]) * 100 + Number(alt[2]) : l.euroCent);
    }, 0);
  const mitPreis = leistungen(FAECHER).filter((x) => x.o.einzelpreis != null);

  it("steht genau an den Behandlungen auf Verordnung, deren Zahl im Namen steht, und nur in den vier Therapie-Fächern", () => {
    expect(mitPreis.map((x) => x.o.id).sort()).toEqual(Object.keys(POSITIONEN).sort());
    const mitZahl = leistungen(FAECHER).filter((x) => x.o.type === "kasse" && /\d+ (Einheiten|Behandlungen)/.test(x.o.name));
    expect(mitZahl.map((x) => x.o.id).sort()).toEqual(Object.keys(POSITIONEN).sort());
    for (const { o } of mitPreis) {
      expect(o.name, o.id).toMatch(/\bauf Verordnung\b/);
      expect(o.einzelpreis2027 != null, o.id).toBe(o.preis2027 != null);
    }
    for (const s of ALLE_SPECIALTIES) {
      if ((FAECHER as readonly string[]).includes(s.id)) continue;
      expect(s.anlaesse.flatMap((a) => a.options).filter((o: MedOption) => o.einzelpreis != null || o.einzelpreis2027 != null), s.id).toEqual([]);
    }
  });

  it("ist der Vertragspreis (data/amtlich/heilmittel.json), in der Physiotherapie bis 31.12.2026 und ab 1.1.2027", () => {
    for (const { o } of mitPreis) {
      expect(Math.round(o.einzelpreis! * 100), o.id).toBe(cent(POSITIONEN[o.id], true));
      if (o.einzelpreis2027 != null) expect(Math.round(o.einzelpreis2027 * 100), o.id).toBe(cent(POSITIONEN[o.id], false));
    }
  });

  it("ergibt mal der voreingestellten Zahl den voreingestellten Preis; Ausnahme sind zwei Beispielpreise bis 31.12.2026", () => {
    const beispiel: Record<string, [preis: number, vertrag: number]> = { kg_rezept: [180, 178], mt_rezept: [200, 214] };
    for (const { o } of mitPreis) {
      const mal = (einzel: number) => Math.round((Math.round(einzel * 100) * mengeVon(o)!.standard) / 100);
      if (beispiel[o.id]) expect([o.price, mal(o.einzelpreis!)], o.id).toEqual(beispiel[o.id]);
      else expect(mal(o.einzelpreis!), o.id).toBe(o.price);
      if (o.preis2027 != null) expect(mal(o.einzelpreis2027!), o.id).toBe(o.preis2027);
    }
  });

  it("je Anlass gibt es eine voreingestellte Zahl: sechs in Physiotherapie und Podologie, zehn in Ergotherapie und Logopädie", () => {
    const zahl: Record<Fach, number> = { physio: 6, ergo: 10, logo: 10, podo: 6 };
    for (const x of mitPreis) expect(mengeVon(x.o), x.o.id).toEqual({ standard: zahl[x.fach as Fach], wort: x.fach === "podo" ? "Behandlungen" : "Einheiten" });
  });
});

describe("Name", () => {
  it.each([
    ["Krankengymnastik auf Verordnung (6 Einheiten)", 10, "Krankengymnastik auf Verordnung (10 Einheiten)"],
    ["Krankengymnastik in der Gruppe auf Verordnung (2 bis 5 Personen, 6 Einheiten)", 4, "Krankengymnastik in der Gruppe auf Verordnung (2 bis 5 Personen, 4 Einheiten)"],
    ["Logopädie auf Verordnung (10 Einheiten à 30 Minuten)", 20, "Logopädie auf Verordnung (20 Einheiten à 30 Minuten)"],
    ["Logopädie auf Verordnung (10 Einheiten à 45 Minuten)", 1, "Logopädie auf Verordnung (1 Einheit à 45 Minuten)"],
    ["Kleine podologische Behandlung auf Verordnung (6 Behandlungen)", 1, "Kleine podologische Behandlung auf Verordnung (1 Behandlung)"],
  ])("%s mit %i: %s", (name, zahl, neu) => {
    expect(nameMitAnzahl(name, zahl)).toBe(neu);
    // und wieder zurück, auch aus der Einzahl
    expect(nameMitAnzahl(neu, Number(name.match(/(\d+) (Einheiten|Behandlungen)/)![1]))).toBe(name);
  });

  it("der verständliche Name geht mit der Zahl mit", () => {
    expect(klarerName({ id: "mt_rezept", name: "Manuelle Therapie auf Verordnung (10 Einheiten)" })).toBe("Gelenkbehandlung mit den Händen auf Verordnung (10 Einheiten)");
    expect(klarerName({ id: "podo_rezept", name: "Kleine podologische Behandlung auf Verordnung (1 Behandlung)" })).toBe("Kleine medizinische Fußbehandlung auf Verordnung (1 Behandlung)");
    // Leistungen ohne Fachwort bekommen auch mit anderer Zahl keinen, und die voreingestellte Zahl steht weiter in der Liste
    expect(klarerName({ id: "kg_rezept", name: "Krankengymnastik auf Verordnung (10 Einheiten)" })).toBeUndefined();
    expect(klarerName({ id: "kg_selbst", name: "Weitere Krankengymnastik als Selbstzahler (6 Einheiten)" })).toBeUndefined();
    for (const { anlass, fach, o } of leistungen(FAECHER).filter((x) => x.o.einzelpreis != null)) {
      const vorher = option(vorschlag(fach, anlass), o.id).klar;
      expect(option(vorschlag(fach, anlass, 3), o.id).klar, o.id).toBe(vorher && nameMitAnzahl(vorher, 3));
      if (vorher) expect(KLARE_NAMEN[o.name], o.id).toBe(vorher);
    }
  });

  it("in der Auswertung steht er ohne die Zahl, damit dieselbe Leistung eine Zeile bleibt", () => {
    expect(nameOhneAnzahl("Krankengymnastik auf Verordnung (6 Einheiten)")).toBe("Krankengymnastik auf Verordnung");
    expect(nameOhneAnzahl("Krankengymnastik in der Gruppe auf Verordnung (2 bis 5 Personen, 6 Einheiten)")).toBe("Krankengymnastik in der Gruppe auf Verordnung (2 bis 5 Personen)");
    expect(nameOhneAnzahl("Logopädie auf Verordnung (1 Einheit à 45 Minuten)")).toBe("Logopädie auf Verordnung (Einheiten à 45 Minuten)");
    expect(nameOhneAnzahl("Große podologische Behandlung auf Verordnung (6 Behandlungen)")).toBe("Große podologische Behandlung auf Verordnung");
    // Festes Paket ohne Verordnung und Namen ohne Zahl bleiben
    for (const name of ["Stimmtraining für Sprechberufe (5 Einheiten)", "Hirnleistungstraining ohne Verordnung (10 Einheiten)", "Manuelle Lymphdrainage auf Verordnung", "Behandlung als Hausbesuch auf Verordnung (je Besuch)"]) expect(nameOhneAnzahl(name)).toBe(name);
    // Jede Leistung behält einen eigenen Namen, und mit jeder Zahl denselben
    const namen = leistungen(FAECHER).filter((x) => x.o.einzelpreis != null && x.o.id !== "ph_bb_elektro").map((x) => x.o.name);
    expect(new Set(namen.map(nameOhneAnzahl)).size).toBe(new Set(namen).size);
    for (const n of namen) for (const z of [1, 7, 20]) expect(nameOhneAnzahl(nameMitAnzahl(n, z))).toBe(nameOhneAnzahl(n));
    const fakten = { id: "v", status: "ANGENOMMEN", createdAt: SILVESTER, patient: patient() };
    const zeilen = [6, 10].flatMap((n) => rowsOf(fakten, vorschlag("physio", "ruecken", n), { a_ruecken: "kg_rezept" }));
    expect(zeilen.map((z) => z.leistung)).toEqual(["Krankengymnastik auf Verordnung", "Krankengymnastik auf Verordnung"]);
    expect(zeilen.map((z) => z.kasse + z.privat)).toEqual([180, 296]);
  });
});

describe("Preis und Zuzahlung", () => {
  it.each([
    // Vertragspreis × Zahl, auf ganze Euro; Eigenanteil 10 % und 10 € (erste Behandlung bis 31.12.2026) oder 15 € (ab 1.1.2027)
    ["physio", "ruecken", "kg_rezept", 10, 2027, "Krankengymnastik auf Verordnung (10 Einheiten)", 305, 46],
    ["physio", "ruecken", "kg_rezept", 4, 2026, "Krankengymnastik auf Verordnung (4 Einheiten)", 119, 22],
    ["physio", "ruecken", "mt_rezept", 10, 2026, "Manuelle Therapie auf Verordnung (10 Einheiten)", 356, 46],
    ["ergo", "ergo_behandlung", "ergo_rezept", 20, 2026, "Motorisch-funktionelle Behandlung auf Verordnung (20 Einheiten)", 1185, 129],
    ["ergo", "ergo_behandlung", "ergo_psychisch", 20, 2027, "Psychisch-funktionelle Behandlung auf Verordnung (20 Einheiten)", 1976, 213],
    ["logo", "sprache", "logo_rezept", 20, 2027, "Logopädie auf Verordnung (20 Einheiten à 30 Minuten)", 1141, 129],
    ["logo", "sprache", "logo_45", 5, 2026, "Logopädie auf Verordnung (5 Einheiten à 45 Minuten)", 380, 48],
    ["podo", "fuss", "podo_rezept", 4, 2026, "Kleine podologische Behandlung auf Verordnung (4 Behandlungen)", 159, 26],
    ["podo", "fuss", "podo_gross", 1, 2027, "Große podologische Behandlung auf Verordnung (1 Behandlung)", 55, 21],
  ] as const)("%s, %s, %s mit %i (Beginn %i)", (fach, anlass, id, zahl, jahr, name, preis, eigen) => {
    const p = patient({ zuzahlungJahr: jahr });
    const o = option(vorschlag(fach, anlass, zahl, { p }), id);
    expect([o.name, o.total, Math.round(money(o, p).eigen)]).toEqual([name, preis, eigen]);
  });

  it("gilt für alle Leistungen des Anlasses mit Zahl, auch für das ergänzende Heilmittel (10 % ohne zweite Pauschale)", () => {
    const p = patient({ zuzahlungJahr: 2027 });
    const items = vorschlag("physio", "ruecken", 10, { p });
    const vorher = vorschlag("physio", "ruecken", undefined, { p });
    for (const o of items.flatMap((i) => i.options)) {
      const roh = specialty("physio")!.anlaesse.find((a) => a.id === "ruecken")!.options.find((x) => x.id === o.id)!;
      const alt = option(vorher, o.id);
      if (roh.einzelpreis == null) expect(o, o.id).toEqual(alt);
      else expect([o.name.includes("10 Einheiten"), o.total], o.id).toEqual([true, Math.round((Math.round(roh.einzelpreis2027! * 100) * 10) / 100)]);
    }
    const waerme = option(items, "waerme_rezept");
    expect(waerme.total).toBe(166);
    expect(money(waerme, p).eigen).toBeCloseTo(16.6, 6);
    // Selbstzahlerangebote mit fester Zahl und Beträge je Besuch bleiben
    expect(option(items, "kg_selbst")).toMatchObject({ name: "Weitere Krankengymnastik als Selbstzahler (6 Einheiten)", total: 270 });
    expect(option(items, "ph_hb")).toMatchObject({ name: "Behandlung als Hausbesuch auf Verordnung (je Besuch)", total: 23 });
    // Beide gewählt: 304,70 € und 166,20 €, gerundet 305 € und 166 €; Eigenanteil 30,50 € + 16,60 € + einmal 15 €
    const s = summarize(items, { a_ruecken: "kg_rezept", a_ruecken__waerme_rezept: "waerme_rezept" }, p);
    expect([s.planTotal, Math.round(s.eigen * 100) / 100]).toEqual([471, 62.1]);
  });

  it("beide Fälle am Jahreswechsel rechnen mit der Zahl", () => {
    expect(option(vorschlag("physio", "ruecken", 10), "kg_rezept")).toMatchObject({ total: 296, totalJe: { 2026: 296, 2027: 305 } });
    expect(option(vorschlag("logo", "sprache", 20), "logo_rezept").totalJe).toBeUndefined();
  });

  it("ein eigener Preis der Praxis gilt für die Zahl im Namen und wird anteilig umgerechnet", () => {
    const eigen = (zahl: number | undefined, prices: Record<string, number>) => vorschlag("physio", "ruecken", zahl, { prices });
    expect(option(eigen(undefined, { kg_rezept: 192.5 }), "kg_rezept").total).toBe(192.5);
    expect(option(eigen(6, { kg_rezept: 192.5 }), "kg_rezept").total).toBe(192.5);
    const zehn = option(eigen(10, { kg_rezept: 192.5 }), "kg_rezept");
    expect([zehn.total, zehn.totalJe]).toEqual([320.83, undefined]);
    // Die anderen Leistungen behalten den Vertragspreis, eine eingetragene Null bleibt null
    expect(option(eigen(10, { kg_rezept: 192.5 }), "mt_rezept").total).toBe(356);
    expect(option(eigen(10, { kg_rezept: 0 }), "kg_rezept").total).toBe(0);
    // Ein Preis ohne Zahl im Namen wird nicht umgerechnet
    expect(option(vorschlag("physio", "lymph", 10, { prices: { ph_mld: 250 } }), "ph_mld")).toMatchObject({ name: "Manuelle Lymphdrainage auf Verordnung", total: 250 });
  });

  it("Kinder zahlen auch bei anderer Zahl nichts zu, privat Versicherte sehen den Preis ohne Kassenwort", () => {
    const kind = patient({ age: 7 });
    expect(money(option(vorschlag("logo", "sprache", 20, { p: kind }), "logo_rezept"), kind)).toMatchObject({ total: 1141, eigen: 0 });
    const pkv = patient({ insurance: "PKV" });
    const o = option(vorschlag("logo", "sprache", 20, { p: pkv }), "logo_rezept");
    expect(money(o, pkv).eigen).toBe(1141);
    expect(o.zuzahlung).toBeUndefined();
    expect(o.name).toBe("Logopädie auf Verordnung (20 Einheiten à 30 Minuten)");
  });
});

describe("ohne eigene Zahl bleibt alles, wie es war", () => {
  it.each(FAECHER)("%s: kein Eintrag, die voreingestellte Zahl und ungültige Zahlen ergeben denselben Vorschlag", (fach) => {
    for (const a of specialty(fach)!.anlaesse) {
      const ohne = vorschlag(fach, a.id);
      for (const o of a.options) {
        const da = option(ohne, o.id);
        if (da) expect(da.name, o.id).toBe(o.name);
      }
      const standard = a.options.map(mengeVon).find(Boolean)?.standard;
      for (const n of [standard, 0, -3, 100, 2.5, Number.NaN, "10", null]) expect(vorschlag(fach, a.id, n), `${a.id}: ${n}`).toEqual(ohne);
    }
  });

  it("eine Zahl zu einem anderen Anlass ändert nichts, und eine Leistung ohne Zahl bleibt unverändert", () => {
    const ohne = vorschlag("physio", "ruecken");
    expect(buildProposal({ ...eingabe("physio", "ruecken"), anzahl: { lymph: 10, gibt_es_nicht: 3 } }, DEFAULT_PRICES)).toEqual(ohne);
    const hausbesuch = specialty("physio")!.anlaesse.flatMap((a) => a.options).find((o) => o.id === "ph_hb")!;
    expect(mitAnzahl(hausbesuch, 10, 30)).toEqual({ o: hausbesuch, eigener: 30 });
  });

  it("gespeicherte Vorschläge ohne das Feld werden gelesen wie bisher", () => {
    const alt = eingabe("ergo", "ergo_behandlung");
    const gelesen = vorschlagLesen({ input: JSON.parse(JSON.stringify(alt)), createdAt: SILVESTER });
    expect(gelesen.success && "anzahl" in gelesen.data).toBe(false);
    expect(gelesen.success && buildProposal(gelesen.data, DEFAULT_PRICES)).toEqual(buildProposal(alt, DEFAULT_PRICES));
  });
});

describe("Speichern", () => {
  it("nimmt ganze Zahlen von 1 bis 99 an und lehnt alles andere ab", () => {
    for (const n of [1, 6, 20, 99]) expect(proposalInputSchema.parse(eingabe("logo", "sprache", n)).anzahl, String(n)).toEqual({ sprache: n });
    for (const n of [0, -1, 100, 2.5, "10", null]) expect(proposalInputSchema.safeParse(eingabe("logo", "sprache", n)).success, String(n)).toBe(false);
    for (const n of [1, 99]) expect(gueltigeAnzahl(n)).toBe(true);
  });

  it("Summen und Schreiben, die der Server speichert, gelten für die Zahl", () => {
    const r = computeProposal({
      input: proposalInputSchema.parse(eingabe("logo", "sprache", 20)), choices: { a_sprache: "logo_rezept" }, prices: DEFAULT_PRICES, patientName: "Zofia Beispiel", practiceName: "Praxis Beispiel", date: SILVESTER,
    });
    expect([r.planTotalCent, r.eigenanteilCent]).toEqual([114100, 12410]);
    expect(r.letterText).toContain("Logopädie auf Verordnung (20 Einheiten à 30 Minuten)");
    expect(r.letterText).not.toContain("10 Einheiten");
  });

  it("ein Favorit merkt sich die Zahl; ältere Favoriten bleiben lesbar", () => {
    const f = { id: "f1", name: "Folgerezept 20", fach: "logo", anlaesse: ["sprache"], anzahl: { sprache: 20 }, choices: { a_sprache: "logo_45" } };
    expect(favoritSchema.parse(f).anzahl).toEqual({ sprache: 20 });
    const ohneZahl: Partial<typeof f> = { ...f };
    delete ohneZahl.anzahl;
    expect(favoritenLesen([f, ohneZahl, { ...f, anzahl: { sprache: 0 } }]).map((x) => x.anzahl)).toEqual([{ sprache: 20 }, undefined]);
  });
});

describe("Ausgaben", () => {
  it.each([
    ["logo", "sprache", 20, "logo_rezept", "Logopädie auf Verordnung (20 Einheiten à 30 Minuten)", "1.141 €", "124 €"],
    ["ergo", "ergo_behandlung", 20, "ergo_rezept", "Motorisch-funktionelle Behandlung auf Verordnung (20 Einheiten)", "1.185 €", "129 €"],
    ["physio", "ruecken", 10, "kg_rezept", "Krankengymnastik auf Verordnung (10 Einheiten)", "296 €", "40 €"],
    ["podo", "fuss", 4, "podo_gross", "Große podologische Behandlung auf Verordnung (4 Behandlungen)", "222 €", "32 €"],
  ] as const)("%s: Patientenansicht, Schreiben und Kostenübersicht nennen Zahl, Preis und Eigenanteil", (fach, anlass, zahl, id, name, preis, eigen) => {
    const p = patient();
    const items = vorschlag(fach, anlass, zahl, { p });
    const choices = { [`a_${anlass}`]: id };
    const ansicht = text(
      renderToStaticMarkup(
        createElement(PatientProposalView, {
          token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items, patient: p, initialChoices: choices, empfehlung: {}, alreadyResponded: null,
          showJahresvergleich: false, tageBisStichtag: 1, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: "de", dental: false, fach,
        }),
      ),
    );
    const brief = buildLetter({ items, choices, patient: p, patientName: "Zofia Beispiel", practiceName: "Praxis Beispiel", date: SILVESTER, fach });
    const uebersicht = JSON.stringify(kostenuebersicht({ praxis: "Praxis Beispiel", items, patient: p, praxisWahl: choices, patientWahl: null, dental: false, therapie: true, fach, now: SILVESTER }));
    const standard = nameMitAnzahl(name, mengeVon(specialty(fach)!.anlaesse.flatMap((a) => a.options).find((o) => o.id === id)!)!.standard);
    for (const [wo, t] of [["Ansicht", ansicht], ["Schreiben", brief], ["Kostenübersicht", uebersicht]] as const) {
      expect(t, wo).toContain(name);
      expect(t, wo).not.toContain(standard);
      expect(t, wo).toContain(eigen);
    }
    expect(uebersicht).toContain(preis);
  });
});

describe("Feld im Editor", () => {
  const WOERTER = { person: "Patient", mitPerson: "mit dem Patienten", fuerPerson: "für den Patienten" };
  /** Der Punkt eines Anlasses, wie ihn der Editor zeigt. */
  const punkt = (fach: string, anlass: string, x: { zahl?: number; p?: PatientFactors; choices?: Record<string, string>; gesperrt?: boolean; gespraech?: boolean; ohneFeld?: boolean } = {}) => {
    const p = x.p ?? patient();
    const items = vorschlag(fach, anlass, x.zahl, { p });
    const item = items.find((i) => !i.zusatz)!;
    return renderToStaticMarkup(
      createElement(Punkt, {
        item, zusaetze: items.filter((i) => i.zusatz), alle: items, choices: x.choices ?? {}, onWahl: () => {}, gesperrt: !!x.gesperrt, factors: p, zahn: false, gespraech: !!x.gespraech,
        jahr: 2026, zeigeVergleich: false, woerter: WOERTER, fach, ...(x.ohneFeld ? {} : { onAnzahl: () => {} }),
      }),
    );
  };
  const FELD = 'data-testid="anzahl-zeile"';

  it("steht über den Karten, mit der voreingestellten oder der eingetragenen Zahl", () => {
    for (const [fach, anlass, standard, wort] of [["physio", "ruecken", 6, "Einheiten"], ["ergo", "ergo_behandlung", 10, "Einheiten"], ["logo", "sprache", 10, "Einheiten"], ["podo", "fuss", 6, "Behandlungen"]] as const) {
      const html = punkt(fach, anlass);
      expect(html.split(FELD).length - 1, fach).toBe(1);
      expect(html.indexOf(FELD), fach).toBeLessThan(html.indexOf("data-option="));
      expect(text(html), fach).toContain(`${wort} auf der Verordnung`);
      expect(html, fach).toMatch(new RegExp(`<input[^>]*data-testid="anzahl-feld"[^>]*value="${standard}"|<input[^>]*value="${standard}"[^>]*data-testid="anzahl-feld"`));
      const anders = punkt(fach, anlass, { zahl: 3 });
      expect(anders, fach).toMatch(/<input[^>]*value="3"[^>]*data-testid="anzahl-feld"|<input[^>]*data-testid="anzahl-feld"[^>]*value="3"/);
      expect(text(anders), fach).toContain(`voreingestellt: ${standard}`);
    }
  });

  it("fehlt im Gespräch, bei gesperrten Vorschlägen, ohne Funktion zum Ändern und bei Anlässen ohne Zahl", () => {
    expect(punkt("logo", "sprache", { gespraech: true })).not.toContain(FELD);
    expect(punkt("logo", "sprache", { gesperrt: true })).not.toContain(FELD);
    expect(punkt("logo", "sprache", { ohneFeld: true })).not.toContain(FELD);
    for (const [fach, anlass] of [["logo", "logo_schlucken"], ["physio", "praevention"], ["podo", "nagelspange"], ["neuro", specialty("neuro")!.anlaesse[0].id]] as const) expect(punkt(fach, anlass), anlass).not.toContain(FELD);
  });

  it("gilt nur eine Zusatzleistung für eine Zahl, steht es unter dem Kasten, sobald sie angekreuzt ist", () => {
    for (const [fach, anlass, zusatz] of [["ergo", "ergo_privat", "er_hand_kasse"], ["logo", "logo_stimme_beruf", "lo_stimme_kasse"], ["physio", "lymph", "ph_mld_waerme"]] as const) {
      expect(punkt(fach, anlass), anlass).not.toContain(FELD);
      const html = punkt(fach, anlass, { choices: { [`a_${anlass}__${zusatz}`]: zusatz } });
      expect(html.split(FELD).length - 1, anlass).toBe(1);
      expect(html.indexOf(FELD), anlass).toBeGreaterThan(html.lastIndexOf('type="checkbox"'));
    }
    // Rechnet die Hauptleistung mit, bleibt es bei einem Feld oben
    expect(punkt("physio", "ruecken", { choices: { a_ruecken__waerme_rezept: "waerme_rezept" } }).split(FELD).length - 1).toBe(1);
  });

  it("nennt die Höchstmenge des Fachs mit Quelle als Auskunft, nur bei gesetzlich Versicherten, und verspricht keine Prüfung", () => {
    expect(hoechstmengeText("physio")).toMatch(/6 Einheiten, in den Diagnosegruppen ZN und PN .* 10 Einheiten\./);
    expect(hoechstmengeText("ergo")).toMatch(/10 Einheiten, in den Diagnosegruppen PS2 und PS3 .* 20 Einheiten\./);
    expect(hoechstmengeText("logo")).toMatch(/10 Einheiten, in den Diagnosegruppen SP4, SP5 und SP6 20 Einheiten\./);
    expect(hoechstmengeText("podo")).toMatch(/ 6 Behandlungen\./);
    for (const fach of ["neuro", "zahn", undefined]) expect(hoechstmengeText(fach)).toBeNull();
    const gkv = punkt("ergo", "ergo_behandlung");
    expect(text(gkv)).toContain(hoechstmengeText("ergo"));
    expect(text(gkv)).toContain("Sorrida prüft sie nicht.");
    expect(gkv).toContain("https://www.g-ba.de/richtlinien/12/");
    const pkv = punkt("ergo", "ergo_behandlung", { p: patient({ insurance: "PKV" }) });
    expect(pkv).toContain(FELD);
    expect(text(pkv)).not.toMatch(/Höchstmenge|Heilmittel-Richtlinie/);
    // Zuzahlung nur dort nennen, wo eine anfällt
    expect(text(gkv)).toContain("Preis und Zuzahlung gelten für diese Zahl.");
    for (const p of [patient({ insurance: "PKV" }), patient({ age: 7 })]) expect(text(punkt("ergo", "ergo_behandlung", { p }))).toContain("Der Preis gilt für diese Zahl.");
  });

  it("Einstellungen: Der Satz zur Zahl steht nur in den Therapie-Fächern mit solchen Leistungen", () => {
    const seite = (fach: string) => text(renderToStaticMarkup(createElement(SpecialtySettings, { initial: { specialty: fach, medPrices: {}, customOffers: [] } } as unknown as Parameters<typeof SpecialtySettings>[0])));
    for (const [fach, menge] of [["physio", "6 Einheiten"], ["ergo", "10 Einheiten"], ["logo", "10 Einheiten"], ["podo", "6 Behandlungen"]]) expect(seite(fach), fach).toContain(`gilt der Preis für die Zahl im Namen, zum Beispiel ${menge}.`);
    for (const fach of ["haut", "neuro", "hebamme"]) expect(seite(fach), fach).not.toContain("gilt der Preis für die Zahl im Namen");
  });
});
