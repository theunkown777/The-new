import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProposalPriceSettings } from "@/components/ProposalPriceSettings";
import { SpecialtySettings } from "@/components/SpecialtySettings";
import {
  buildProposal,
  DEFAULT_PRICES,
  eigenSpaeter,
  KG_CMD_PREIS,
  money,
  resolvePrices,
  zuzahlungLage,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
  type ProposalOption,
} from "@/lib/proposals";
import { computeProposal, vorschlagLesen } from "@/lib/proposalSchema";
import { ALLE_SPECIALTIES, specialty, type MedOption } from "@/lib/specialties";
import { NEUE_PREISE_SATZ, preisAm, preisHinweis, preisImVorschlag, preisJe } from "@/lib/vertragspreise";
import type { ZuzahlungJahr } from "@/lib/zuzahlung";

// Vertragspreise der Physiotherapie zum 1.1.2027 (Anlage 2 zum Vertrag nach § 125 Abs. 1 SGB V, gültig ab 1.1.2027). Geprüft wird:
// Die voreingestellten Preise ergeben sich aus der amtlichen Liste, ein Vorschlag aus dem Dezember ändert sich nicht, und ein
// eigener Preis der Praxis gilt immer.

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

type Eintrag = { code: string; text: string; hinweis: string | null; kapitel: string; euroCent: number | null };
const LISTE = (JSON.parse(readFileSync("data/amtlich/heilmittel.json", "utf8")) as { leistungen: Eintrag[] }).leistungen;
const PHYSIO = LISTE.filter((l) => l.kapitel === "Physiotherapie");
const cent = (code: string) => PHYSIO.find((l) => l.code === code)!.euroCent!;

const DEZEMBER = new Date("2026-12-15T10:00:00Z");
const JANUAR = new Date("2027-01-05T10:00:00Z");

const GKV: PatientFactors = { age: 50, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0 };
const PKV: PatientFactors = { ...GKV, insurance: "PKV" };

const optionen = specialty("physio")!.anlaesse.flatMap((a) => a.options);
const voreinstellung = (id: string): MedOption => optionen.find((o) => o.id === id)!;

/** Vorschlag der Physiotherapie; `jahr` ist der Fall (erste Behandlung bis 31.12.2026 oder ab 1.1.2027). */
const eingabe = (anlaesse: string[], jahr?: ZuzahlungJahr, rest: Partial<ProposalInput> = {}, p = GKV): ProposalInput => ({
  teeth: {},
  globals: {},
  fach: "physio",
  anlaesse,
  patient: jahr ? { ...p, zuzahlungJahr: jahr } : p,
  ...rest,
});
const bauen = (input: ProposalInput, preise = DEFAULT_PRICES) => buildProposal(input, preise);
const option = (items: ProposalItem[], id: string): ProposalOption => items.flatMap((i) => i.options).find((o) => o.id === id)!;

/** Leistung der App, Position der Liste und Zahl der Einheiten. */
const POSITIONEN: [id: string, code: string, einheiten: number][] = [
  ["kg_rezept", "X0501", 6],
  ["mt_rezept", "X1201", 6],
  ["kgg_rezept", "X0507", 6],
  ["kmt_rezept", "X0106", 6],
  ["waerme_rezept", "X1501", 6],
  ["kg_gruppe_rezept", "X0601", 6],
  ["elektro_rezept", "X1302", 6],
  ["ph_hb", "X9950", 1],
  ["ph_mld_kompr", "X0204", 1],
  ["ph_mld_waerme", "X1530", 6],
  ["ph_mld_hb", "X9950", 1],
  ["ph_bb_gruppe", "X0601", 6],
  ["ph_bb_elektro", "X1302", 6],
];

describe("Amtliche Liste: Kapitel Physiotherapie auf dem Vertragsstand ab 1.1.2027", () => {
  it("hat für alle 58 Positionen einen Preis", () => {
    expect(PHYSIO).toHaveLength(58);
    expect(PHYSIO.filter((l) => !l.euroCent)).toEqual([]);
    // Stichproben aus der Anlage 2 (Seiten 3 bis 9)
    expect([cent("X0501"), cent("X1201"), cent("X0507"), cent("X0106"), cent("X9950"), cent("X9951"), cent("X1906")]).toEqual([3047, 3660, 5739, 2224, 2342, 1346, 6961]);
  });

  it("nennt den Tag, ab dem der Preis gilt, und den Preis davor", () => {
    const kg = PHYSIO.find((l) => l.code === "X0501")!;
    expect(kg.hinweis).toBe("Preis für Behandlungen ab 1.1.2027. Bis 31.12.2026: 29,63 €.");
    // 21901 und 21904 behalten ihren Preis
    expect(PHYSIO.filter((l) => !l.hinweis?.startsWith("Preis für Behandlungen ab 1.1.2027. Bis 31.12.2026: ")).map((l) => l.code)).toEqual(["21901", "21904"]);
  });

  it("jeder Preis steigt um 2,7 bis 2,9 Prozent, kein Lesefehler", () => {
    for (const l of PHYSIO) {
      const alt = l.hinweis?.match(/^Preis für Behandlungen ab 1\.1\.2027\. Bis 31\.12\.2026: (\d+),(\d\d) €\./);
      if (!alt) continue;
      const vorher = Number(alt[1]) * 100 + Number(alt[2]);
      // Auf ganze Cent gerundet: bei kleinen Beträgen (1,40 €) zählt der Cent
      expect(Math.abs(l.euroCent! - vorher * 1.0284), l.code).toBeLessThan(1.5);
    }
  });

  it("hat keine Preise mehr im Text und keine umbenannten Nummern", () => {
    for (const l of PHYSIO) expect(l.text, l.code).not.toMatch(/\d,\d\d -$|durchgeführt werden:$/);
    expect(PHYSIO.some((l) => l.code === "X9933" || l.code === "X9934")).toBe(false);
  });
});

describe("Voreingestellte Preise", () => {
  it.each(POSITIONEN)("%s ab 1.1.2027 = %s mal %i, auf ganze Euro gerundet", (id, code, einheiten) => {
    const o = voreinstellung(id);
    expect(o.preis2027 ?? o.price).toBe(Math.round((cent(code) * einheiten) / 100));
  });

  it("bis 31.12.2026 bleiben sie, wie sie waren", () => {
    expect(POSITIONEN.map(([id]) => [id, voreinstellung(id).price])).toEqual([
      ["kg_rezept", 180],
      ["mt_rezept", 200],
      ["kgg_rezept", 335],
      ["kmt_rezept", 130],
      ["waerme_rezept", 97],
      ["kg_gruppe_rezept", 80],
      ["elektro_rezept", 51],
      ["ph_hb", 23],
      ["ph_mld_kompr", 23],
      ["ph_mld_waerme", 81],
      ["ph_mld_hb", 23],
      ["ph_bb_gruppe", 80],
      ["ph_bb_elektro", 51],
    ]);
  });

  it("jede Kassenleistung der Physiotherapie mit Preis ist geprüft, Selbstzahlerleistungen bleiben", () => {
    const kasse = optionen.filter((o) => o.type === "kasse" && o.price > 0).map((o) => o.id);
    expect(kasse.filter((id) => !POSITIONEN.some(([p]) => p === id))).toEqual([]);
    expect(optionen.filter((o) => o.type !== "kasse" && o.preis2027 != null)).toEqual([]);
  });

  it("andere Fächer haben keinen neuen Preis (dort ändert sich zum 1.1.2027 nichts)", () => {
    for (const s of ALLE_SPECIALTIES.filter((x) => x.id !== "physio"))
      expect(s.anlaesse.flatMap((a) => a.options).filter((o) => o.preis2027 != null), s.id).toEqual([]);
  });

  it("Krankengymnastik bei CMD in der Zahnarztpraxis: 178 € und 183 €", () => {
    expect(KG_CMD_PREIS).toEqual({ price: 178, preis2027: Math.round((cent("X0501") * 6) / 100) });
    expect(DEFAULT_PRICES.kg_cmd).toBe(178);
  });
});

describe("Der Preis folgt dem Fall des Vorschlags", () => {
  const eigen = (o: ProposalOption, jahr: ZuzahlungJahr) => Math.round(money(o, { ...GKV, zuzahlungJahr: jahr }).eigen);

  it("erste Behandlung bis 31.12.2026: bisheriger Preis, ab 1.1.2027: neuer Vertragspreis", () => {
    expect(option(bauen(eingabe(["ruecken"], 2026)), "mt_rezept")).toMatchObject({ total: 200, totalJe: { 2026: 200, 2027: 220 } });
    expect(option(bauen(eingabe(["ruecken"], 2027)), "mt_rezept")).toMatchObject({ total: 220, totalJe: { 2026: 200, 2027: 220 } });
    // Gleich gebliebener Betrag (Hausbesuch) und Selbstzahlerleistung: ein Preis für beide Fälle
    for (const jahr of [2026, 2027] as const) {
      const items = bauen(eingabe(["ruecken"], jahr));
      for (const o of items.flatMap((i) => i.options).filter((x) => x.type === "igel" || x.id === "ph_hb")) expect(o.totalJe, o.id).toBeUndefined();
    }
  });

  it("der andere Fall rechnet mit seinem Preis, gleich von welchem Fall aus", () => {
    for (const jahr of [2026, 2027] as const) {
      const items = bauen(eingabe(["ruecken"], jahr));
      const betraege = (id: string) => [eigen(option(items, id), 2026), eigen(option(items, id), 2027)];
      expect(betraege("kg_rezept")).toEqual([28, 33]); // 18 + 10 und 18,30 + 15
      expect(betraege("mt_rezept")).toEqual([30, 37]); // 20 + 10 und 22 + 15
      expect(betraege("kgg_rezept")).toEqual([44, 49]);
      expect(betraege("waerme_rezept")).toEqual([10, 10]); // nur 10 %: 9,70 € und 10 €
      expect(zuzahlungLage(items, { a_ruecken: "mt_rezept" }, { ...GKV, zuzahlungJahr: jahr })).toMatchObject({ summe: { 2026: 30, 2027: 37 }, neuePreise: true });
    }
    const dezember = option(bauen(eingabe(["ruecken"], 2026)), "mt_rezept");
    expect(eigenSpaeter(dezember, { ...GKV, zuzahlungJahr: 2026 })).toEqual({ bei: "bei erster Behandlung ab 1.1.2027", eigen: 37 });
  });

  it("ein gespeicherter Vorschlag aus dem Dezember zeigt im Januar dieselben Beträge", () => {
    // Ohne gespeicherten Fall (Vorschläge von vor dem 29.12.2026) zählt der Tag, an dem er erstellt wurde
    const gespeichert = { input: eingabe(["ruecken"]), createdAt: DEZEMBER };
    const gelesen = vorschlagLesen(gespeichert);
    if (!gelesen.success) throw new Error("nicht lesbar");
    const mt = option(bauen(gelesen.data), "mt_rezept");
    expect(mt.total).toBe(200);
    expect(money(mt, gelesen.data.patient)).toMatchObject({ total: 200, eigen: 30 });
    // Privatversicherte: ebenso, dort ist der Preis der Eigenanteil
    const privat = vorschlagLesen({ input: eingabe(["ruecken"], undefined, {}, PKV), createdAt: DEZEMBER });
    if (!privat.success) throw new Error("nicht lesbar");
    expect(money(option(bauen(privat.data), "mt_rezept"), privat.data.patient).eigen).toBe(200);
  });

  it("beim Speichern passen Preis, Zuzahlung und Schreiben zum selben Tag", () => {
    const rechnen = (date: Date, jahr?: ZuzahlungJahr) =>
      computeProposal({ input: eingabe(["ruecken"], jahr), choices: { a_ruecken: "mt_rezept" }, prices: DEFAULT_PRICES, patientName: "Test", practiceName: "Test", date });
    expect(rechnen(DEZEMBER)).toMatchObject({ planTotalCent: 20000, eigenanteilCent: 3000 });
    expect(rechnen(JANUAR)).toMatchObject({ planTotalCent: 22000, eigenanteilCent: 3700 });
    // Die Wahl der Praxis geht vor dem Tag
    expect(rechnen(DEZEMBER, 2027)).toMatchObject({ planTotalCent: 22000, eigenanteilCent: 3700 });
    expect(rechnen(JANUAR, 2026)).toMatchObject({ planTotalCent: 20000, eigenanteilCent: 3000 });
  });

  it("ein eigener Preis der Praxis gilt in beiden Fällen, auch wenn er so hoch ist wie der voreingestellte", () => {
    for (const preis of [200, 190, 0])
      for (const jahr of [2026, 2027] as const) {
        const o = option(bauen(eingabe(["ruecken"], jahr, { med: { prices: { mt_rezept: preis } } })), "mt_rezept");
        expect(o.total).toBe(preis);
        expect(o.totalJe).toBeUndefined();
        expect(money(o, { ...PKV, zuzahlungJahr: jahr }).total).toBe(preis);
      }
  });

  it("Krankengymnastik bei CMD: gespeicherte Voreinstellung folgt dem Fall, ein eigener Preis nicht", () => {
    const zahn = (jahr: ZuzahlungJahr, preise = DEFAULT_PRICES) =>
      option(buildProposal({ teeth: {}, globals: { bruxismus: true }, patient: { ...GKV, zuzahlungJahr: jahr } }, preise), "kg_cmd");
    expect([zahn(2026).total, zahn(2027).total]).toEqual([178, 183]);
    expect([eigen(zahn(2026), 2026), eigen(zahn(2026), 2027)]).toEqual([28, 33]);
    // Die Einstellungen speichern alle Preise auf einmal, auch die nicht geänderten
    const alleGespeichert = resolvePrices({ ...DEFAULT_PRICES, veneer: 999 });
    expect([zahn(2026, alleGespeichert).total, zahn(2027, alleGespeichert).total]).toEqual([178, 183]);
    const eigener = resolvePrices({ kg_cmd: 190 });
    expect([zahn(2026, eigener).total, zahn(2027, eigener).total, zahn(2026, eigener).totalJe]).toEqual([190, 190, undefined]);
  });
});

describe("Texte und Anzeige in den Einstellungen", () => {
  afterEach(() => {
    vi.useRealTimers();
  });
  const heuteIst = (tag: Date) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(tag);
  };
  const seite = (fach: string, medPrices: Record<string, number> = {}) =>
    renderToStaticMarkup(createElement(SpecialtySettings, { initial: { specialty: fach, medPrices, customOffers: [] } }));
  /** Wert im Preisfeld einer Leistung. */
  const feld = (html: string, name: string) => {
    const i = html.indexOf(`aria-label="Preis ${name}"`);
    return html.slice(html.lastIndexOf("<input", i), html.indexOf(">", i)).match(/value="(\d+)"/)?.[1];
  };

  it("das Preisfeld zeigt den Preis, der heute gilt; ein eigener Preis bleibt stehen", () => {
    const mt = "Manuelle Therapie auf Verordnung (6 Einheiten)";
    for (const [tag, preis] of [[DEZEMBER, "200"], [JANUAR, "220"]] as const) {
      heuteIst(tag);
      expect(feld(seite("physio"), mt)).toBe(preis);
      expect(feld(seite("physio", { mt_rezept: 190 }), mt)).toBe("190");
      expect(seite("physio")).toContain(`${NEUE_PREISE_SATZ} Ändern Sie hier einen Preis, gilt Ihrer in beiden Fällen.`);
      // Neue Preise zum 1.1.2027 hat nur die Physiotherapie
      expect(seite("ergo")).not.toMatch(/data-testid="neue-vertragspreise"|neue Vertragspreise/);
    }
    heuteIst(DEZEMBER);
    expect(seite("physio")).toContain("Voreingestellt: 200 €, bei erster Behandlung ab 1.1.2027: 220 €");
    heuteIst(new Date("2027-07-01T10:00:00Z"));
    expect(seite("physio")).not.toMatch(/Voreingestellt:|data-testid="neue-vertragspreise"|neue Vertragspreise/);
  });

  it("Zahnarztpraxis: der Hinweis steht nur bei der Krankengymnastik", () => {
    const html = renderToStaticMarkup(createElement(ProposalPriceSettings, { initialPrices: DEFAULT_PRICES, isCustom: false }));
    expect(html).toContain("Beispielwert: 178 €. Solange Sie ihn nicht ändern, rechnet Sorrida bei erster Behandlung ab 1.1.2027 mit 183 €.");
    expect(html.match(/ab 1\.1\.2027/g)).toHaveLength(1);
  });

  it("nennt beide Preise, der heutige zuerst", () => {
    const kg = voreinstellung("kg_rezept");
    expect(preisHinweis(kg, DEZEMBER)).toBe("Voreingestellt: 180 €, bei erster Behandlung ab 1.1.2027: 183 €");
    expect(preisHinweis(kg, JANUAR)).toBe("Voreingestellt: 183 €, bei erster Behandlung bis 31.12.2026: 180 €");
    expect([preisAm(kg, DEZEMBER), preisAm(kg, JANUAR)]).toEqual([180, 183]);
    // Der Wechsel ist um Mitternacht in Deutschland, nicht in UTC
    expect(preisAm(kg, new Date("2026-12-31T22:59:00Z"))).toBe(180);
    expect(preisAm(kg, new Date("2026-12-31T23:00:00Z"))).toBe(183);
  });

  it("sagt nichts, wenn es nur einen Preis gibt oder der alte Fall vorbei ist", () => {
    expect(preisHinweis(voreinstellung("ph_hb"), DEZEMBER)).toBeNull();
    expect(preisJe(voreinstellung("ph_hb"))).toBeNull();
    expect(preisHinweis(voreinstellung("kg_rezept"), new Date("2027-07-01T10:00:00Z"))).toBeNull();
    expect(preisAm(voreinstellung("kg_rezept"), new Date("2027-07-01T10:00:00Z"))).toBe(183);
  });

  it("rechnet ohne neuen Preis wie bisher", () => {
    expect(preisImVorschlag({ price: 45 }, undefined, 2027)).toEqual({ total: 45 });
    expect(preisImVorschlag({ price: 45, preis2027: 50 }, 0, 2027)).toEqual({ total: 0 });
  });

  it("bleibt in den Texten neutral", () => {
    const texte = [NEUE_PREISE_SATZ, preisHinweis(voreinstellung("mt_rezept"), DEZEMBER)!];
    for (const t of texte) expect(t).not.toMatch(/besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i);
  });
});
