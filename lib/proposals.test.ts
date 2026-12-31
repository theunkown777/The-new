import { describe, it, expect } from "vitest";
import { priceOverridesSchema } from "./proposalSchema";
import { hasTranslation, PATIENT_LANGS } from "./patientI18n";
import { vereinbarungNoetig } from "./vereinbarung";
import {
  buildProposal,
  money,
  summarize,
  resolvePrices,
  neighbors,
  buildLetter,
  ageFromBirthDate,
  vergleicheJahre,
  defaultZuschussJahr,
  tageBisStichtag,
  DEFAULT_PRICES,
  planKiefer,
  festzuschussEuro,
  berlinTag,
  showsJahresvergleich,
  hilfsmittelZuzahlung,
  hilfsmittelZuzahlungText,
  erstattungFalls,
  erstattungSatz,
  betragWort,
  patientAnteile,
  UPPER_TEETH,
  LOWER_TEETH,
  ZAHN_TEXTE,
  PRICE_DEFS,
  aufpreisGegenBasis,
  chosenOption,
  kasseZuerst,
  typeLabelOf,
  type ProposalInput,
  type PatientFactors,
} from "./proposals";

// Festes Jahr: Die erwarteten Beträge sind die Festzuschüsse 2026. Ohne Angabe gälte ab 1.1.2027 das Jahr 2027 (defaultZuschussJahr).
const GKV10: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };

function input(partial: Partial<ProposalInput>): ProposalInput {
  return { teeth: {}, globals: {}, patient: GKV10, ...partial };
}
const item = (inp: ProposalInput, key: string) => buildProposal(inp, DEFAULT_PRICES).find((i) => i.key === key)!;
/** Option nach ID statt nach Position: Seit „jede Option“ stehen weitere Möglichkeiten zwischen Basis und Vollkeramik. */
const opt = (it: { options: { id: string }[] }, id: string) => it.options.find((o) => o.id === id)! as ReturnType<typeof item>["options"][number];

describe("neighbors", () => {
  it("crosses the midline between quadrants", () => {
    expect(neighbors(11)).toEqual([21, 12]);
    expect(neighbors(31)).toEqual([41, 32]);
  });
  it("has no distal neighbour for wisdom teeth", () => {
    expect(neighbors(38)).toEqual([37]);
  });
});

describe("Füllungen", () => {
  it("Frontzahn: Komposit ist Kassenleistung, Keramik- und Gold-Inlay stehen mit neutraler Einordnung daneben", () => {
    const i = item(input({ teeth: { "12": "karies_klein" } }), "t12");
    expect(i.options.map((o) => o.id)).toEqual(["fk", "mehrfarben", "inlay", "goldinlay"]);
    expect(i.recommended).toBe("fk");
    expect(opt(i, "mehrfarben")).toMatchObject({ type: "mehrkosten", total: 72, base: 55 });
    expect(opt(i, "inlay")).toMatchObject({ type: "mehrkosten", total: 690, base: 55, einordnung: ZAHN_TEXTE.frontInlay });
    expect(opt(i, "goldinlay")).toMatchObject({ type: "mehrkosten", total: 760, base: 55, einordnung: ZAHN_TEXTE.frontInlay });
    expect(i.excluded).toEqual([]);
    expect(i.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.frontKomposit });
    const pkv = item(input({ teeth: { "12": "karies_klein" }, patient: { ...GKV10, insurance: "PKV" } }), "t12");
    expect(pkv.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.frontKompositPkv });
  });
  it("zeigt Keramik- und Gold-Inlay auch bei kleinem Defekt, mit neutraler Einordnung statt Ausschluss", () => {
    const i = item(input({ teeth: { "25": "karies_klein" } }), "t25");
    expect(i.options.map((o) => o.id)).toEqual(["fk", "komp", "inlay", "goldinlay"]);
    expect(i.excluded).toEqual([]);
    expect(i.recommended).toBe("fk");
    expect(opt(i, "inlay")).toMatchObject({ total: 690, base: 55, einordnung: ZAHN_TEXTE.inlayKlein });
    expect(opt(i, "goldinlay")).toMatchObject({ type: "mehrkosten", total: 760, base: 55, einordnung: ZAHN_TEXTE.inlayKlein });
    const defekt = item(input({ teeth: { "25": "fuellung_defekt" } }), "t25");
    expect(defekt.options.map((o) => o.id)).toEqual(["fk", "komp", "inlay", "goldinlay"]);
    expect(opt(defekt, "inlay").einordnung).toBe(ZAHN_TEXTE.inlayDefekt);
    expect(defekt.recommended).toBe("fk");
  });
  it("wählt auch bei großem Defekt am Backenzahn die Kassenfüllung vor (keine Empfehlung einer Zuzahlungsleistung)", () => {
    const i = item(input({ teeth: { "16": "karies_gross" } }), "t16");
    expect(i.options.map((o) => o.id)).toEqual(["fk", "komp", "inlay", "goldinlay"]);
    expect(opt(i, "goldinlay")).toMatchObject({ total: 950, base: 85 });
    expect(opt(i, "goldinlay").einordnung).toBeUndefined();
    expect(i.recommended).toBe("fk");
  });
  it("Frontzahn mit großem Defekt: Inlays sichtbar, der Satz zu Inlay und Krone steht an den Inlay-Karten", () => {
    const i = item(input({ teeth: { "11": "karies_gross" } }), "t11");
    expect(i.options.map((o) => o.id)).toEqual(["fk", "mehrfarben", "inlay", "goldinlay"]);
    expect(i.recommended).toBe("fk");
    expect(opt(i, "mehrfarben")).toMatchObject({ total: 100, base: 85 });
    expect(i.excluded).toEqual([]);
    expect(i.notes).toEqual([]);
    expect(opt(i, "inlay")).toMatchObject({ total: 890, base: 85, einordnung: ZAHN_TEXTE.frontInlay });
    expect(opt(i, "goldinlay")).toMatchObject({ total: 950, base: 85, einordnung: ZAHN_TEXTE.frontInlay });
  });
  it("Privatpatienten: Namen ohne Kassenwort", () => {
    const pkv = { ...GKV10, insurance: "PKV" as const };
    expect(item(input({ teeth: { "16": "karies_gross" }, patient: pkv }), "t16").options[0].name).toBe("Füllung (selbstadhäsiv)");
    expect(item(input({ teeth: { "46": "wurzel" }, patient: pkv }), "t46").options[0].name).toBe("Wurzelbehandlung");
    expect(item(input({ teeth: { "46": "zerstoert" }, patient: pkv }), "t46").options.map((o) => o.name)).toEqual(["Krone, Standardausführung", "Goldkrone", "Metallkeramik-Krone (verblendet)", "Vollkeramik-Krone"]);
    expect(opt(item(input({ teeth: { "21": "stift" }, patient: pkv }), "t21"), "krgold").name).toBe("Verblendete Goldkrone mit Stiftaufbau");
    expect(opt(item(input({ teeth: { "46": "teilkrone" }, patient: pkv }), "t46"), "tkgold")).toMatchObject({ name: "Gold-Teilkrone", type: "gleichartig", total: 900 });
  });
});

describe("Zahn fehlt", () => {
  it("wählt bei gesunden Nachbarzähnen die Regelversorgung vor und beschreibt den Unterschied zum Implantat nur", () => {
    const i = item(input({ teeth: { "36": "fehlt" } }), "t36");
    expect(i.recommended).toBe("br");
    expect(i.options.map((o) => o.id)).toContain("impl");
    expect(i.notes.map((n) => n.text).join(" ")).toMatch(/haben keinen Befund\. Für eine Brücke werden sie beschliffen, für ein Implantat nicht\./);
  });
  it("recommends a bridge when a neighbour needs a crown anyway", () => {
    expect(item(input({ teeth: { "36": "fehlt", "37": "zerstoert" } }), "t36").recommended).toBe("br");
  });
  it("does not recommend an implant for smokers", () => {
    const i = item(input({ teeth: { "36": "fehlt" }, globals: { raucher: true } }), "t36");
    expect(i.recommended).toBe("br");
    expect(i.notes.some((n) => n.kind === "warn")).toBe(true);
  });
  it("plans two adjacent missing teeth as one bridge (finding 2.2), not as two entries", () => {
    const items = buildProposal(input({ teeth: { "36": "fehlt", "35": "fehlt" } }), DEFAULT_PRICES);
    // Dazu die Übergangsprothese des Kiefers als eigene Zusatz-Position (lib/klarplanVorschlaege.test.ts)
    expect(items.map((i) => i.key)).toEqual(["l35-36", "l35-36__interim"]);
    expect(items[0].options.map((o) => o.id)).toEqual(["br", "brvmk", "brvk", "impl"]);
    expect(opt(items[0], "brvmk").name).toBe("Metallkeramik-Brücke (4 Glieder, verblendet)");
    expect(items[0].options[0].befunde).toEqual(["2.2", "2.7"]);
    expect(items[0].recommended).toBe("br");
  });
  it("offers a partial denture once per jaw when the last tooth of the row is missing", () => {
    const items = buildProposal(input({ teeth: { "36": "fehlt", "37": "fehlt" } }), DEFAULT_PRICES);
    expect(items.map((i) => i.key)).toEqual(["kUK", "kUK__interim"]);
    expect(items[0].options.map((o) => o.id)).toEqual(["tp", "impl"]);
    // Statt Ausschluss: Sätze für den Patienten
    expect(items[0].excluded).toEqual([]);
    expect(items[0].notes.filter((n) => n.kind === "info").map((n) => n.text)).toEqual([ZAHN_TEXTE.freiend, ZAHN_TEXTE.teleskop]);
  });
  it("lets the crown of an abutment tooth drop out when the gap gets a bridge", () => {
    const items = buildProposal(input({ teeth: { "36": "fehlt", "37": "zerstoert" } }), DEFAULT_PRICES);
    const krone = items.find((i) => i.key === "t37")!;
    expect(krone.options.map((o) => o.id)).toEqual(["kr", "krgold", "krvmk", "krvk", "anker"]);
    expect(krone.recommended).toBe("anker");
    expect(money(opt(krone, "anker"), GKV10)).toMatchObject({ total: 0, eigen: 0 });
    // Empfehlung zusammen: Brücke mit Festzuschuss 2.1, keine zweite Krone
    expect(summarize(items, {}, GKV10).netto).toBeCloseTo(921.6 - 691.2);
  });
  it("offers nothing for a missing wisdom tooth", () => {
    expect(item(input({ teeth: { "38": "fehlt" } }), "t38").options).toHaveLength(0);
    expect(item(input({ teeth: { "38": "fehlt" } }), "t38").excluded).toHaveLength(1);
  });
  it("zahnbegrenzte Lücke mit vier Seitenzähnen: Satz zu festsitzendem Zahnersatz, nicht der Freiend-Satz", () => {
    const g = planKiefer(UPPER_TEETH, { "13": "fehlt", "14": "fehlt", "15": "fehlt", "16": "fehlt" });
    expect(g).toMatchObject([{ klasse: 3, grund: "zuLang" }]);
    const it = item(input({ teeth: { "13": "fehlt", "14": "fehlt", "15": "fehlt", "16": "fehlt" } }), "kOK");
    expect(it.options.map((o) => o.id)).toEqual(["tp"]);
    expect(it.excluded).toEqual([]);
    expect(it.notes.map((n) => n.text)).toEqual([ZAHN_TEXTE.festsitzendEinzeln, ZAHN_TEXTE.teleskop]);
    expect(planKiefer(LOWER_TEETH, { "34": "fehlt", "35": "fehlt", "36": "fehlt", "37": "fehlt" })[0].grund).toBe("freiend");
    const freiend4 = item(input({ teeth: { "34": "fehlt", "35": "fehlt", "36": "fehlt", "37": "fehlt" } }), "kUK");
    expect(freiend4.notes.filter((n) => n.kind === "info").map((n) => n.text)).toEqual([ZAHN_TEXTE.freiend, ZAHN_TEXTE.implantateEinzeln, ZAHN_TEXTE.teleskop]);
    expect(planKiefer(UPPER_TEETH, { "11": "fehlt", "14": "fehlt", "15": "fehlt", "24": "fehlt", "25": "fehlt" })[0].grund).toBe("zuViele");
  });
  it("zahnloser Kiefer: Satz zu implantatgetragenem Zahnersatz statt Ausschluss", () => {
    const oben = Object.fromEntries(UPPER_TEETH.map((z) => [String(z), "fehlt" as const]));
    const it = item(input({ teeth: oben }), "kOK");
    expect(it.excluded).toEqual([]);
    expect(it.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.implantatgetragen });
  });
  it("Schneidezahn-Lücke: Satz zur Klebebrücke; im Verblendbereich vollverblendete Metallkeramik-Brücke (gleichartig)", () => {
    const i11 = item(input({ teeth: { "11": "fehlt" } }), "t11");
    // Vorher ohne Metallkeramik-Brücke im Verblendbereich; die Vollverblendung ist dort eine gleichartige Versorgung.
    expect(i11.options.map((o) => o.id)).toEqual(["br", "brvmk", "brvk", "impl"]);
    expect(opt(i11, "brvmk")).toMatchObject({ type: "gleichartig", name: "Vollverblendete Metallkeramik-Brücke", total: DEFAULT_PRICES.bruecke_vmk });
    expect(opt(item(input({ teeth: { "36": "fehlt" } }), "t36"), "brvmk").name).toBe("Metallkeramik-Brücke (verblendet)");
    expect(i11.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.klebebruecke });
    expect(item(input({ teeth: { "36": "fehlt" } }), "t36").notes.some((n) => n.text === ZAHN_TEXTE.klebebruecke)).toBe(false);
    // 25 fehlt: Anker 24 und 26, 26 liegt außerhalb
    const i25 = item(input({ teeth: { "25": "fehlt" } }), "t25");
    expect(i25.options.map((o) => o.id)).toEqual(["br", "brvmk", "brvk", "impl"]);
    expect(opt(i25, "brvmk")).toMatchObject({ type: "gleichartig", total: 2100, name: "Metallkeramik-Brücke (verblendet)" });
  });
});

describe("Prophylaxe und Wunschleistungen", () => {
  it("zeigt die PZR auch bei Parodontitis, mit dem Satz zur Reihenfolge statt Ausschluss", () => {
    const i = item(input({ globals: { zahnstein: true, psi: true } }), "gzahnstein");
    expect(i.options.map((o) => o.id)).toEqual(["zst", "pzr"]);
    expect(i.recommended).toBe("zst");
    expect(i.excluded).toEqual([]);
    expect(opt(i, "pzr").einordnung).toBe(ZAHN_TEXTE.pzrVorPar);
    const pkv = item(input({ globals: { zahnstein: true, psi: true }, patient: { ...GKV10, insurance: "PKV" } }), "gzahnstein");
    expect(opt(pkv, "pzr").einordnung).toBe(ZAHN_TEXTE.pzrVorParPkv);
    expect(item(input({ globals: { zahnstein: true } }), "gzahnstein").options[1].einordnung).toBeUndefined();
    // Kein Laser-Zusatz ohne gelesene Leitlinie, und kein Satz mit Nutzenaussage ohne Quelle
    const par = item(input({ globals: { psi: true } }), "gpsi");
    expect(par.options.map((o) => o.id)).toEqual(["par"]);
    expect(par.excluded).toEqual([]);
  });
  it("only offers bleaching when the patient asked for it", () => {
    const items = buildProposal(input({ teeth: { "11": "karies_klein" } }), DEFAULT_PRICES);
    expect(items.some((i) => i.key === "gbleaching")).toBe(false);
  });
  it("Bleaching: Altersgrenze nach VO (EG) 1223/2009 als Hinweis nur für die Praxis, bei bekanntem Alter unter 18 deutlich; keine Vorauswahl", () => {
    const norm = "(VO (EG) 1223/2009, Anhang III Nr. 12)";
    for (const age of [46, null]) {
      const i = item(input({ globals: { bleaching: true }, patient: { ...GKV10, age } }), "gbleaching");
      expect(i.notes).toContainEqual({ kind: "warn", text: `Zahnaufheller mit mehr als 0,1 % Wasserstoffperoxid nicht bei Personen unter 18 Jahren anwenden ${norm}.` });
      expect(i.options[0].benefits.join(" ")).not.toMatch(/18/);
    }
    const jung = item(input({ globals: { bleaching: true }, patient: { ...GKV10, age: 17 } }), "gbleaching");
    const warn = jung.notes.filter((n) => n.kind === "warn").map((n) => n.text);
    expect(warn).toHaveLength(1);
    expect(warn[0]).toMatch(/^Laut Geburtsdatum unter 18 Jahre alt: /);
    expect(warn[0]).toContain(norm);
    // Sorrida merkt das Bleaching in keinem Alter vor; vormerken kann nur die Praxis per Klick.
    for (const age of [17, 46, null]) expect(item(input({ globals: { bleaching: true }, patient: { ...GKV10, age } }), "gbleaching").recommended, String(age)).toBeNull();
    expect(jung.options.map((o) => o.id)).toEqual(["bl", "bl_home", "bl_power"]);
    // Der Patientenbrief zeigt nur Hinweise der Art „info“.
    const brief = buildLetter({ items: [jung], choices: { gbleaching: "bl" }, patient: { ...GKV10, age: 17 }, patientName: "", practiceName: "Praxis Test", date: new Date(2026, 10, 17) });
    expect(brief).not.toContain("1223/2009");
  });
  it("zeigt Erwachsenen die Fissurenversiegelung als Privatleistung, mit Kassen-Hinweis und Einordnung, ohne Vorauswahl", () => {
    const i = item(input({ teeth: { "36": "fissur" } }), "t36");
    expect(i.options.map((o) => [o.id, o.type, o.total])).toEqual([["fv", "privat", 32]]);
    expect(i.options[0]).toMatchObject({ hinweis: ZAHN_TEXTE.fissurKasse, einordnung: ZAHN_TEXTE.fissurErwachsene });
    expect(i.recommended).toBeNull();
    expect(i.excluded).toEqual([]);
    // Alter unbekannt: Hinweis, wann die Kasse zahlt, aber keine Einordnung „bei Erwachsenen“
    const unbekannt = item(input({ teeth: { "36": "fissur" }, patient: { ...GKV10, age: null } }), "t36");
    expect(unbekannt.options[0].hinweis).toBe(ZAHN_TEXTE.fissurKasse);
    expect(unbekannt.options[0].einordnung).toBeUndefined();
    // Kind, anderer Zahn: privat ohne Vorauswahl
    expect(item(input({ teeth: { "35": "fissur" }, patient: { ...GKV10, age: 12 } }), "t35").recommended).toBeNull();
  });
  it("seals children's molars as a GKV benefit", () => {
    const kid = { ...GKV10, age: 12 };
    const i = item(input({ teeth: { "36": "fissur" }, patient: kid }), "t36");
    expect(i.options[0].type).toBe("kasse");
  });
});

describe("money", () => {
  const bridge = item(input({ teeth: { "36": "fehlt" } }), "t36");
  it("applies the fixed Festzuschuss of the finding (2.1, 75 %) with 10 years of Bonusheft", () => {
    expect(money(bridge.options[0], GKV10).kasse).toBeCloseTo(691.2);
    expect(money(opt(bridge, "impl"), GKV10).eigen).toBeCloseTo(2708.8);
  });
  it("estimates the Regelversorgung for GKV patients with the average costs of the finding, not the practice price", () => {
    expect(bridge.options[0].total).toBeCloseTo(921.6);
    expect(money(bridge.options[0], GKV10).eigen).toBeCloseTo(230.4);
    expect(money(bridge.options[0], { ...GKV10, bonusYears: 0 }).eigen).toBeCloseTo(368.64);
    const pkv = item(input({ teeth: { "36": "fehlt" }, patient: { ...GKV10, insurance: "PKV", erstattungProzent: 80 } }), "t36");
    expect(pkv.options[0].total).toBe(1750);
  });
  it("covers the whole Regelversorgung for Härtefälle and pays the double Festzuschuss otherwise", () => {
    const h = { ...GKV10, haertefall: true };
    expect(money(bridge.options[0], h).eigen).toBe(0);
    expect(money(opt(bridge, "brvk"), h).kasse).toBeCloseTo(921.6);
    expect(money(opt(bridge, "brvk"), h).eigen).toBeCloseTo(2450 - 921.6);
  });
  it("treats a ceramic inlay as Mehrkosten with the GKV share of the filling", () => {
    const inlay = item(input({ teeth: { "16": "karies_gross" } }), "t16").options.find((o) => o.id === "inlay")!;
    expect(money(inlay, GKV10)).toMatchObject({ kasse: 85, eigen: 805 });
  });
  it("never lets the patient share go negative or NaN", () => {
    const billig = buildProposal(input({ teeth: { "25": "karies_klein" } }), { ...DEFAULT_PRICES, komp_klein: 40 })[0].options[1];
    expect(money(billig, GKV10).eigen).toBe(0);
    expect(money(opt(bridge, "brvk"), { ...GKV10, erstattungProzent: NaN }).netto).toBeCloseTo(2450 - 691.2);
  });
  // Verbraucherzentrale (Bleaching): „Tarifabhängig können Zahnzusatzversicherungen einen Teil der Kosten übernehmen.“
  it("Bleaching: eine Zusatzversicherung kann tarifabhängig einen Teil erstatten", () => {
    const bl = item(input({ globals: { bleaching: true }, patient: { ...GKV10, erstattungProzent: 50 } }), "gbleaching").options[0];
    expect(bl.ohneErstattung).toBeUndefined();
    expect(money(bl, { ...GKV10, erstattungProzent: 50 }).netto).toBe(195);
  });
  it("uses finding 1.1 for a crown and adds 1.3 in the visible area", () => {
    const molar = item(input({ teeth: { "36": "zerstoert" } }), "t36");
    expect(molar.options[0].befunde).toEqual(["1.1"]);
    expect(money(molar.options[0], GKV10).kasse).toBeCloseTo(298.79);
    expect(money(molar.options[1], GKV10).kasse).toBeCloseTo(298.79);
    const front = item(input({ teeth: { "21": "zerstoert" } }), "t21");
    expect(front.options[0].befunde).toEqual(["1.1", "1.3"]);
    expect(money(front.options[0], GKV10).kasse).toBeCloseTo(298.79 + 100.83);
    expect(money(front.options[0], { ...GKV10, bonusYears: 0 }).kasse).toBeCloseTo(239.03 + 80.66);
  });
  it("adds a veneer (2.7) per visible tooth of a bridge", () => {
    const b = item(input({ teeth: { "24": "fehlt" } }), "t24");
    expect(b.options[0].befunde).toEqual(["2.1", "2.7", "2.7", "2.7"]);
    expect(money(b.options[0], GKV10).kasse).toBeCloseTo(691.2 + 3 * 99.33);
  });
  it("never pays more than the costs", () => {
    const cheap = buildProposal(input({ teeth: { "36": "zerstoert" } }), { ...DEFAULT_PRICES, krone_vk: 200 })[0];
    expect(money(opt(cheap, "krvk"), GKV10)).toMatchObject({ kasse: 200, eigen: 0 });
  });
  it("describes the crown by the visible area, not by tooth type", () => {
    expect(item(input({ teeth: { "35": "zerstoert" } }), "t35").options[0].benefits[0]).toMatch(/unverblendet/);
    expect(item(input({ teeth: { "34": "zerstoert" } }), "t34").options[0].benefits[0]).toMatch(/Keramikverblendung/);
  });
  it("lets the GKV pay the equivalent filling under a Mehrkostenvereinbarung", () => {
    const f = item(input({ teeth: { "25": "karies_klein" } }), "t25").options[1];
    expect(money(f, GKV10)).toMatchObject({ kasse: 55, eigen: 105 });
  });
  it("PKV: Die Praxis berechnet den Gesamtbetrag, der Tarif erstattet (falls bekannt) seinen Satz davon", () => {
    const o = opt(bridge, "impl");
    const m = money(o, { ...GKV10, insurance: "PKV", erstattungProzent: 80 });
    expect(m.kasse).toBe(0);
    expect(m.eigen).toBe(o.total);
    expect(m.erstattet).toBeCloseTo(0.8 * o.total);
    expect(m.netto).toBeCloseTo(680);
    // Ohne bekannten Satz: keine Erstattung, netto = eigen = Gesamtbetrag
    expect(money(o, { ...GKV10, insurance: "PKV", erstattungProzent: 0 })).toMatchObject({ kasse: 0, eigen: o.total, erstattet: 0, netto: o.total });
  });
  it("GKV bleibt: Kasse, Eigenanteil, Erstattung der Zusatzversicherung auf den Eigenanteil", () => {
    const m = money(opt(bridge, "impl"), { ...GKV10, erstattungProzent: 50 });
    expect(m.kasse).toBeCloseTo(691.2);
    expect(m.eigen).toBeCloseTo(2708.8);
    expect(m.erstattet).toBeCloseTo(1354.4);
    expect(m.netto).toBeCloseTo(1354.4);
  });
});

describe("Erstattung nur als „falls“ (F2)", () => {
  const pkv0: PatientFactors = { ...GKV10, insurance: "PKV", erstattungProzent: 0 };
  const pkv80: PatientFactors = { ...pkv0, erstattungProzent: 80 };
  const inp = (p: PatientFactors) => input({ teeth: { "16": "karies_gross", "36": "fehlt" }, patient: p });
  it("Helfer: Satz, Falls-Satz, Wort für den Betrag", () => {
    expect(erstattungSatz(pkv0)).toBeNull();
    expect(erstattungSatz({ erstattungProzent: NaN })).toBeNull();
    expect(erstattungSatz(pkv80)).toBe(80);
    expect(erstattungFalls(pkv0, 100)).toBeNull();
    expect(erstattungFalls(pkv80, 1200)).toBe("Falls Ihr Tarif 80 % erstattet: ca. 1.200 € Erstattung");
    expect(erstattungFalls({ ...GKV10, erstattungProzent: 50 }, 300)).toBe("Falls Ihre Zusatzversicherung 50 % erstattet: ca. 300 € Erstattung");
    expect(betragWort(pkv0)).toBe("Gesamtbetrag");
    expect(betragWort(GKV10)).toBe("Ihr Eigenanteil");
  });
  it("summarize und patientAnteile: eigen ist der Betrag, den die Praxis berechnet", () => {
    const items = buildProposal(inp(pkv80), DEFAULT_PRICES);
    const s = summarize(items, {}, pkv80);
    expect(s.kasse).toBe(0);
    expect(s.eigen).toBeCloseTo(s.planTotal);
    expect(s.erstattet).toBeCloseTo(0.8 * s.planTotal);
    expect(s.netto).toBeCloseTo(s.eigen - s.erstattet);
    expect(patientAnteile(items, {}, pkv80)).toMatchObject({ kasse: 0, eigen: s.eigen, erstattet: s.erstattet });
    const g = buildProposal(inp(GKV10), DEFAULT_PRICES);
    const sg = summarize(g, {}, GKV10);
    expect(sg.kasse + sg.eigen).toBeCloseTo(sg.planTotal);
  });
  it("Brief PKV ohne Satz: Gesamtbetrag, Hinweis auf den Tarif, kein „Falls“", () => {
    const p = pkv0;
    const text = buildLetter({ items: buildProposal(inp(p), DEFAULT_PRICES), choices: {}, patient: p, patientName: "Herr Beispiel", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
    expect(text).toContain("Gesamtbetrag");
    expect(text).toContain("Diesen Betrag berechnen wir Ihnen.");
    expect(text).toContain("hängt von Ihrem Tarif ab");
    expect(text).toContain("Bei jedem Punkt steht zuerst die Basisleistung.");
    expect(text).not.toContain("Falls");
    expect(text).not.toContain("Ihr Eigenanteil ca.");
  });
  it("Brief PKV 80 %: zuerst der Gesamtbetrag, danach „Falls Ihr Tarif 80 % erstattet“", () => {
    const text = buildLetter({ items: buildProposal(inp(pkv80), DEFAULT_PRICES), choices: {}, patient: pkv80, patientName: "Herr Beispiel", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
    const i = text.indexOf("Gesamtbetrag bei der besprochenen Wahl");
    expect(i).toBeGreaterThan(-1);
    expect(text.indexOf("Falls Ihr Tarif 80 % erstattet")).toBeGreaterThan(i);
    expect(text).toContain("Ob und wie viel Ihre Versicherung erstattet, klären Sie bitte vorher mit ihr.");
  });
  it("Brief GKV 50 %: zuerst die Summe des Eigenanteils, danach „Falls Ihre Zusatzversicherung 50 %“", () => {
    const p: PatientFactors = { ...GKV10, erstattungProzent: 50 };
    const items = buildProposal(inp(p), DEFAULT_PRICES);
    const text = buildLetter({ items, choices: {}, patient: p, patientName: "Frau Weber", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
    const i = text.indexOf("Summe Ihres Eigenanteils");
    expect(i).toBeGreaterThan(-1);
    expect(text.indexOf("Falls Ihre Zusatzversicherung 50 %")).toBeGreaterThan(i);
    // Die Summe ist der Eigenanteil vor der Erstattung
    const s = summarize(items, {}, p);
    expect(text).toContain(`Summe Ihres Eigenanteils bei der besprochenen Wahl; wo noch nichts entschieden ist, mit der zuerst genannten Leistung gerechnet: ca. ${Math.round(s.eigen).toLocaleString("de-DE")} €`);
    // Ohne Satz kein „Falls“
    expect(buildLetter({ items: buildProposal(inp(GKV10), DEFAULT_PRICES), choices: {}, patient: GKV10, patientName: "", practiceName: "P", date: new Date(2026, 9, 30) })).not.toContain("Falls");
  });
});

describe("summarize and letter", () => {
  const inp = input({ teeth: { "16": "karies_gross", "36": "fehlt" }, globals: { zahnstein: true } });
  const items = buildProposal(inp, DEFAULT_PRICES);
  it("rechnet ohne Auswahl der Praxis überall mit der Kassen- bzw. Regelleistung", () => {
    const s = summarize(items, {}, GKV10);
    expect(s.baseTotal).toBeCloseTo(85 + 921.6 + 18);
    expect(s.planTotal).toBeCloseTo(s.baseTotal);
  });
  it("respects explicit choices", () => {
    const s = summarize(items, { t16: "inlay", gzahnstein: "pzr" }, GKV10);
    expect(s.planTotal).toBeCloseTo(890 + 921.6 + 110);
  });
  it("mentions the legal basis in the letter", () => {
    const text = buildLetter({ items, choices: {}, patient: GKV10, patientName: "Frau Weber", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
    expect(text).toMatch(/§ 630c Abs. 3 BGB/);
    expect(text).not.toMatch(/Empfehlung|empfehlen/i);
    expect(text).toMatch(/Noch nicht entschieden\. Wir besprechen die Möglichkeiten mit Ihnen\./);
  });
});

describe("resolvePrices", () => {
  it("ignores invalid overrides", () => {
    const p = resolvePrices({ inlay: 950, pzr: -5, krone_vk: "x", unknown: 1 });
    expect(p.inlay).toBe(950);
    expect(p.pzr).toBe(DEFAULT_PRICES.pzr);
    expect(p.krone_vk).toBe(DEFAULT_PRICES.krone_vk);
  });
  it("neue Beispielpreise ohne Migration: gespeicherte Preise ohne die neuen Schlüssel bekommen den Beispielwert und bestehen die Prüfung", () => {
    // So liegt eine Preisliste in Practice.proposalPrices (JSON), die vor den neuen Schlüsseln gespeichert wurde
    const alt = { fk_klein: 60, inlay: 900 };
    const p = resolvePrices(alt);
    expect(p).toMatchObject({ fk_klein: 60, inlay: 900, inlay_klein: 690, gold_inlay: 950, gold_inlay_klein: 760, krone_vmk: 850, legierung_gold_krone: 350, legierung_gold_teilkrone: 280, bruecke_vmk: 2100, wk_privat: 650 });
    expect(priceOverridesSchema.parse(p)).toEqual(p);
    // Ohne einen der neuen Schlüssel lehnt die Prüfung ab; beide Absender schicken resolvePrices(...), also alle.
    const { gold_inlay: _weg, ...ohne } = p;
    expect(priceOverridesSchema.safeParse(ohne).success).toBe(false);
    expect(resolvePrices({ gold_inlay: 1000 }).gold_inlay).toBe(1000);
    expect(buildProposal(input({ teeth: { "16": "karies_gross" } }), resolvePrices({ gold_inlay: 1000 }))[0].options.find((o) => o.id === "goldinlay")!.total).toBe(1000);
  });
});

describe("ageFromBirthDate", () => {
  it("counts birthdays correctly", () => {
    expect(ageFromBirthDate(new Date(2010, 10, 1), new Date(2026, 9, 30))).toBe(15);
    expect(ageFromBirthDate(null)).toBeNull();
  });
});

describe("Festzuschuss 2026 vs. 2027", () => {
  const bridge = item(input({ teeth: { "36": "fehlt" } }), "t36");
  const p2026 = { ...GKV10, zuschussJahr: 2026 as const };

  it("lowers every bonus level by ten points for approvals from 2027", () => {
    const p = { ...GKV10, bonusYears: 0 as const };
    expect(money(bridge.options[0], p, 2026).kasse).toBeCloseTo(552.96);
    // Ab 2027 gilt für Befund 2.1 auch der neue Betrag: 953,10 € statt 921,60 € (G-BA-Beschluss vom 17.12.2026).
    expect(money(bridge.options[0], p, 2027).kasse).toBeCloseTo(476.55); // 953,10 × 50 %
    expect(money(bridge.options[0], GKV10, 2027).kasse).toBeCloseTo(619.52); // 953,10 × 65 % = 619,515
  });
  it("keeps Härtefälle at the double Festzuschuss in both years", () => {
    const p = { ...GKV10, haertefall: true };
    // Regelversorgung im Härtefall: Die Kasse trägt die vollen Kosten des Jahres (100 %), Befund 2.1
    expect(money(bridge.options[0], p, 2027).kasse).toBeCloseTo(953.1);
    expect(money(bridge.options[0], p, 2026).kasse).toBeCloseTo(921.6);
    expect(money(bridge.options[0], p, 2027).eigen).toBeCloseTo(0);
  });
  it("does not change GKV benefits without Festzuschuss", () => {
    const f = item(input({ teeth: { "25": "karies_klein" } }), "t25").options[1];
    expect(money(f, GKV10, 2026).eigen).toBe(money(f, GKV10, 2027).eigen);
  });
  it("compares the chosen plan across both years", () => {
    const items = buildProposal(input({ teeth: { "36": "fehlt", "25": "karies_klein" } }), DEFAULT_PRICES);
    const v = vergleicheJahre(items, {}, p2026);
    expect(v.betroffen).toBe(true);
    // Regelversorgung: Kosten und Festzuschuss desselben Jahres, 921,60 − 691,20 = 230,40 € und 953,10 − 619,52 = 333,58 €
    expect(v.netto2027 - v.netto2026).toBeCloseTo(333.58 - 230.4);
  });
  it("switches the default year after the deadline", () => {
    expect(defaultZuschussJahr(new Date(2026, 11, 31, 18))).toBe(2026);
    expect(defaultZuschussJahr(new Date(2027, 0, 1, 8))).toBe(2027);
    expect(tageBisStichtag(new Date(2026, 9, 30))).toBe(62);
  });
  it("adds the 2027 amounts and the deadline to the patient letter before the deadline", () => {
    const items = buildProposal(input({ teeth: { "36": "fehlt" } }), DEFAULT_PRICES);
    const text = buildLetter({ items, choices: {}, patient: p2026, patientName: "Frau Weber", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
    expect(text).toMatch(/bei Bewilligung ab 1\.1\.2027/);
    expect(text).toMatch(/31\.12\.2026/);
    const after = buildLetter({ items, choices: {}, patient: { ...GKV10, zuschussJahr: 2027 }, patientName: "Frau Weber", practiceName: "Praxis Test", date: new Date(2027, 1, 1) });
    expect(after).not.toMatch(/31\.12\.2026/);
  });
});

describe("Zuzahlung Heilmittel ab 2027", () => {
  it("rechnet bis Ende 2026 mit 10 €, danach mit 15 € je Verordnung", async () => {
    const { heilmittelZuzahlung, heilmittelZuzahlungText } = await import("@/lib/proposals");
    expect(heilmittelZuzahlung(200, new Date(2026, 11, 31))).toBeCloseTo(30);
    expect(heilmittelZuzahlung(200, new Date(2027, 0, 1))).toBeCloseTo(35);
    expect(heilmittelZuzahlungText(new Date(2027, 0, 2))).toMatch(/15 €/);
  });
});

describe("Lücken je Kiefer (Festzuschuss-Befunde)", () => {
  const fz = (teeth: Record<string, "fehlt" | "zerstoert">, satz: PatientFactors) =>
    [...planKiefer(UPPER_TEETH, teeth), ...planKiefer(LOWER_TEETH, teeth)].map((g) => [g.befunde.join("+"), festzuschussEuro(g, satz)]);
  const F = (...z: number[]) => Object.fromEntries(z.map((n) => [String(n), "fehlt" as const]));
  const H = { ...GKV10, haertefall: true };
  const B0 = { ...GKV10, bonusYears: 0 as const };

  it("Einzelzahnlücke im Seitenzahnbereich: 2.1", () => {
    expect(fz(F(36), H)).toEqual([["2.1", 921.6]]);
    expect(fz(F(36), GKV10)).toEqual([["2.1", 691.2]]);
  });
  it("zwei fehlende Zähne: 2.2 und eine Verblendung für den sichtbaren Pfeiler 34", () => {
    expect(fz(F(35, 36), H)).toEqual([["2.2+2.7", 1184.28]]);
    expect(fz(F(35, 36), B0)).toEqual([["2.2+2.7", 710.56]]);
  });
  it("drei fehlende Zähne: 2.3 mit Verblendungen", () => {
    expect(fz(F(14, 15, 16), H)).toEqual([["2.3+2.7+2.7+2.7", 1572.21]]);
  });
  it("vier Schneidezähne: 2.4 mit sechs Verblendungen", () => {
    expect(fz(F(12, 11, 21, 22), H)).toEqual([["2.4+2.7+2.7+2.7+2.7+2.7+2.7", 2082.54]]);
  });
  it("Lücke über die Mittellinie: 2.2", () => {
    expect(fz(F(11, 21), H)).toEqual([["2.2+2.7+2.7+2.7+2.7", 1581.6]]);
  });
  it("zwei Einzellücken mit gemeinsamem Pfeiler: 2.1 und 2.5", () => {
    expect(fz(F(24, 26), H)).toEqual([["2.1+2.5+2.7+2.7+2.7", 1830.27]]);
    expect(fz(F(24, 26), GKV10)).toEqual([["2.1+2.5+2.7+2.7+2.7", 1372.7]]);
  });
  it("Einzellücke neben größerer Lücke: die größere bekommt 2.2, die einzelne 2.5", () => {
    expect(fz(F(14, 16, 17), H)[0][0]).toBe("3.1"); // 17 fehlt: Ende der Zahnreihe
    expect(fz(F(13, 15, 16), H)[0][0]).toMatch(/^2\.2\+2\.5/); // Reihenfolge entlang der Zahnreihe: Lücke 16/15 zuerst
  });
  it("je Kiefer getrennt", () => {
    expect(fz(F(36, 46), H)).toEqual([["2.1", 921.6], ["2.1", 921.6]]);
    expect(fz(F(16, 36), H)).toEqual([["2.1+2.7", 1054.04], ["2.1", 921.6]]); // Pfeiler 15 liegt im sichtbaren Bereich
  });
  it("Freiend oder mehr als vier fehlende Zähne: einmal 3.1 je Kiefer", () => {
    expect(fz(F(36, 37), H)).toEqual([["3.1", 952.15]]);
    expect(fz(F(35, 36, 45, 46, 47), H)).toEqual([["3.1", 952.15]]);
    expect(fz(F(14, 15, 16, 17), GKV10)).toEqual([["3.1", 714.11]]);
  });
  it("Restbestand und zahnloser Kiefer: Klasse 4", () => {
    const ok = UPPER_TEETH.filter((n) => n % 10 !== 8 && n !== 13 && n !== 23);
    expect(fz(F(...ok), H)).toEqual([["4.1", 994.8]]);
    expect(fz(F(...LOWER_TEETH.filter((n) => n % 10 !== 8)), GKV10)).toEqual([["4.4", 772.16]]);
  });
  it("Weisheitszähne zählen nicht", () => {
    expect(fz(F(18, 28, 38, 48), H)).toEqual([]);
  });
  it("erzeugt je Lücke genau einen Eintrag und behält den Schlüssel der Einzelzahnlücke", () => {
    // Ohne die Zusatz-Position Übergangsprothese je Kiefer (eigener Test in lib/klarplanVorschlaege.test.ts)
    const keys = (t: Record<string, "fehlt">) => buildProposal(input({ teeth: t }), DEFAULT_PRICES).filter((i) => !i.zusatz).map((i) => i.key);
    expect(keys(F(36))).toEqual(["t36"]);
    expect(keys(F(24, 26))).toEqual(["l24-26"]);
    expect(keys(F(36, 46))).toEqual(["t46", "t36"]);
    expect(keys(F(35, 36, 45, 46, 47))).toEqual(["kUK"]);
  });
  it("fehlt nur der letzte Backenzahn, steht der Hinweis auf die verkürzte Zahnreihe da", () => {
    const i = item(input({ teeth: F(37) }), "t37");
    expect(i.options.map((o) => o.id)).toEqual(["tp", "impl"]);
    expect(i.notes.map((n) => n.text).join(" ")).toMatch(/verkürzte Zahnreihe/);
  });
});

describe("Stichtag in deutscher Zeit", () => {
  it("wechselt um Mitternacht deutscher Zeit, auch wenn der Server in UTC läuft", () => {
    const kurzVor = new Date("2026-12-31T22:30:00Z"); // 23:30 in Deutschland
    const kurzNach = new Date("2026-12-31T23:30:00Z"); // 00:30 am 1.1. in Deutschland
    expect(berlinTag(kurzVor)).toBe("2026-12-31");
    expect(defaultZuschussJahr(kurzVor)).toBe(2026);
    expect(defaultZuschussJahr(kurzNach)).toBe(2027);
    expect(showsJahresvergleich(kurzNach)).toBe(false);
    expect(tageBisStichtag(kurzVor)).toBe(0);
  });
});

describe("Brief: Wahl und Empfehlung", () => {
  const items = buildProposal(input({ teeth: { "36": "fehlt", "25": "karies_klein" } }), DEFAULT_PRICES);
  const brief = (choices: Record<string, string>, patient = GKV10) =>
    buildLetter({ items, choices, patient, patientName: "Frau Weber", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
  it("nennt nur eine wirklich getroffene Auswahl „besprochene Wahl“", () => {
    expect(brief({})).toMatch(/Noch nicht entschieden\. Wir besprechen die Möglichkeiten mit Ihnen\./);
    expect(brief({})).not.toMatch(/Empfehlung/);
    expect(brief({ t36: "impl" })).toMatch(/← von Ihrer Praxis vorgemerkt/);
    expect(brief({ t36: "impl" })).toMatch(/Wenn Sie überall die zuerst genannte Leistung wählen/);
    expect(brief({ t36: "br", t25: "fk" })).toMatch(/Besprochene Wahl: Brücke, Regelversorgung/);
    expect(brief({ t36: "br", t25: "fk" })).not.toMatch(/Noch nicht entschieden/);
  });
  it("behauptet die Kassenleistung nur, wo es sie gibt", () => {
    expect(brief({})).toMatch(/Die Kassenleistung ist bei jedem Punkt möglich/);
    const mitBleaching = buildProposal(input({ globals: { bleaching: true } }), DEFAULT_PRICES);
    const text = buildLetter({ items: mitBleaching, choices: {}, patient: GKV10, patientName: "Frau Weber", practiceName: "Praxis Test", date: new Date(2026, 9, 30) });
    expect(text).not.toMatch(/bei jedem Punkt möglich/);
  });
  // Ohne Tabelle 2027 heißen die Beträge weiter „vorläufig“: lib/festzuschussOhneTabelle.test.ts
  it("nennt die Kürzung 2027 „per Gesetz“, mit eingelesener Tabelle ohne „vorläufig“ und „voraussichtlich“", () => {
    const text = brief({ t36: "br" }, { ...GKV10, zuschussJahr: 2026 });
    expect(text).toMatch(/per Gesetz um zehn Prozentpunkte[^\n]*Bei einer Bewilligung ab dem 1\.1\.2027 steigt er bei der besprochenen Wahl[^\n]* auf ca\. \d+\s€ \(ca\. \d+\s€ mehr\)\.\n/);
    expect(text).toMatch(/\(bei Bewilligung ab 1\.1\.2027: ca\. /);
    expect(text).not.toMatch(/vorläufig|voraussichtlich/);
  });
});

describe("Krone mit Stiftaufbau und Teilkrone", () => {
  it("Stiftaufbau: Befund 1.4 kommt zum Kronenbefund dazu", () => {
    const it36 = item(input({ teeth: { "36": "stift" } }), "t36");
    const kr = it36.options.find((o) => o.id === "kr")!;
    expect(kr.befunde).toEqual(["1.1", "1.4"]);
    expect(kr.total).toBeCloseTo(398.39 + 83.52, 2);
    const m = money(kr, GKV10);
    expect(m.kasse).toBeCloseTo((398.39 + 83.52) * 0.75, 1);
    expect(it36.notes.some((n) => /Stiftaufbau gibt der Krone Halt/.test(n.text))).toBe(true);
    // Im sichtbaren Bereich zusätzlich die Verblendung
    expect(item(input({ teeth: { "21": "stift" } }), "t21").options.find((o) => o.id === "kr")!.befunde).toEqual(["1.1", "1.3", "1.4"]);
  });

  it("Stiftaufbau bei Privatpatienten: Praxispreis mit Stift, keine Kassenwörter", () => {
    const pkv = item(input({ teeth: { "36": "stift" }, patient: { ...GKV10, insurance: "PKV", erstattungProzent: 80 } }), "t36");
    const kr = pkv.options.find((o) => o.id === "kr")!;
    expect(kr.total).toBe(DEFAULT_PRICES.krone_regel + DEFAULT_PRICES.stift);
    expect(kr.name).toBe("Krone mit Stiftaufbau, Standardausführung");
    expect(JSON.stringify(pkv)).not.toMatch(/Festzuschuss|Kasse /);
  });

  it("Teilkrone: Befund 1.2, Keramik als gleichartige Versorgung mit demselben Festzuschuss", () => {
    const it47 = item(input({ teeth: { "47": "teilkrone" } }), "t47");
    const tk = it47.options.find((o) => o.id === "tk")!;
    const tkk = it47.options.find((o) => o.id === "tkk")!;
    expect(tk.befunde).toEqual(["1.2"]);
    expect(tk.total).toBeCloseTo(457.27, 2);
    expect(money(tk, GKV10).kasse).toBeCloseTo(457.27 * 0.75, 1);
    expect(money(tkk, GKV10).kasse).toBeCloseTo(money(tk, GKV10).kasse, 2);
    expect(money(tkk, GKV10).netto).toBeCloseTo(DEFAULT_PRICES.teilkrone_keramik - 457.27 * 0.75, 1);
    expect(it47.recommended).toBe("tk");
    // Auch im sichtbaren Bereich bleibt die Regelversorgung die Vorauswahl.
    expect(item(input({ teeth: { "14": "teilkrone" } }), "t14").recommended).toBe("tk");
  });

  it("Goldlegierung: bei Kassenpatienten Regel-Variante mit gleichem Festzuschuss, Aufpreis genau der Zuschlag, auch im Härtefall", () => {
    const it46 = item(input({ teeth: { "46": "zerstoert" } }), "t46");
    expect(it46.options.map((o) => o.id)).toEqual(["kr", "krgold", "krvmk", "krvk"]);
    const kr = opt(it46, "kr"), gold = opt(it46, "krgold");
    expect(gold).toMatchObject({ type: "regel", name: "Goldkrone, Regelversorgung", legierung: 350, befunde: ["1.1"] });
    expect(money(gold, GKV10).kasse).toBeCloseTo(money(kr, GKV10).kasse, 2);
    expect(money(gold, GKV10).eigen - money(kr, GKV10).eigen).toBeCloseTo(350, 2);
    const hf = { ...GKV10, haertefall: true };
    expect(money(gold, hf).eigen).toBeCloseTo(350, 2);
    expect(money(kr, hf).eigen).toBeCloseTo(0, 2);
    expect(opt(it46, "krvmk")).toMatchObject({ type: "gleichartig", total: 850, befunde: ["1.1"] });
    // Verblendbereich: die Regelversorgung ist nur auf der sichtbaren Seite verblendet (BEMA 20b); die vollverblendete
    // Metallkeramik-Krone ist gleichartig (vorher fehlte sie hier).
    const it25 = item(input({ teeth: { "25": "zerstoert" } }), "t25");
    expect(it25.options.map((o) => o.id)).toEqual(["kr", "krgold", "krvmk", "krvk"]);
    expect(opt(it25, "krvmk")).toMatchObject({ type: "gleichartig", name: "Vollverblendete Metallkeramik-Krone", total: 850 });
    expect(opt(item(input({ teeth: { "11": "stift" } }), "t11"), "krvmk").name).toBe("Vollverblendete Metallkeramik-Krone mit Stiftaufbau");
    expect(opt(it25, "krgold").name).toBe("Verblendete Krone auf Goldlegierung, Regelversorgung");
    // 35 und 45 liegen außerhalb des Verblendbereichs
    for (const z of ["35", "45"]) expect(item(input({ teeth: { [z]: "zerstoert" } }), `t${z}`).options.map((o) => o.id)).toContain("krvmk");
    // Stiftaufbau: Namen mit „mit Stiftaufbau“, Preis mit Stift
    const st = item(input({ teeth: { "46": "stift" } }), "t46");
    expect(st.options.map((o) => o.name)).toEqual(["Krone mit Stiftaufbau, Regelversorgung", "Goldkrone mit Stiftaufbau, Regelversorgung", "Metallkeramik-Krone (verblendet) mit Stiftaufbau", "Vollkeramik-Krone mit Stiftaufbau"]);
    expect(opt(st, "krvmk").total).toBe(850 + DEFAULT_PRICES.stift);
    // Teilkrone
    const tk = item(input({ teeth: { "47": "teilkrone" } }), "t47");
    expect(tk.options.map((o) => o.id)).toEqual(["tk", "tkgold", "tkk"]);
    expect(money(opt(tk, "tkgold"), GKV10).eigen - money(opt(tk, "tk"), GKV10).eigen).toBeCloseTo(280, 2);
    // Kein neues recommended: Vorauswahl bleibt die Regelversorgung
    for (const i of [it46, it25, st, tk]) expect(i.recommended).toBe(i.options[0].id);
  });

  it("Wurzelbehandlung am Backenzahn: zusätzlich ganz privat, mit Einordnung und Satz zur Kassenregel; vorn und bei Privatpatienten nicht", () => {
    const m = item(input({ teeth: { "36": "wurzel" } }), "t36");
    expect(m.options.map((o) => o.id)).toEqual(["wk", "wkplus", "wkprivat", "ext"]);
    expect(opt(m, "wkprivat")).toMatchObject({ type: "privat", total: 650, einordnung: ZAHN_TEXTE.wurzelPrivat });
    expect(m.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.wurzelBackenzahn });
    expect(m.recommended).toBe("wk");
    expect(item(input({ teeth: { "35": "wurzel" } }), "t35").options.map((o) => o.id)).toEqual(["wk", "wkplus", "ext"]);
    expect(item(input({ teeth: { "36": "wurzel" }, patient: { ...GKV10, insurance: "PKV" } }), "t36").options.map((o) => o.id)).toEqual(["wk", "wkplus", "ext"]);
  });

  it("Härtefall: Krone mit Stiftaufbau in der Regelversorgung ohne Eigenanteil", () => {
    const kr = item(input({ teeth: { "36": "stift" }, patient: { ...GKV10, haertefall: true } }), "t36").options.find((o) => o.id === "kr")!;
    expect(money(kr, { ...GKV10, haertefall: true }).netto).toBeCloseTo(0, 2);
  });
});

describe("Zuzahlung bei Hilfs- und Arzneimitteln ab 2027", () => {
  const d26 = new Date("2026-12-31T12:00:00+01:00");
  const d27 = new Date("2027-01-01T00:30:00+01:00");
  it("bis 31.12.2026: 10 %, mindestens 5 €, höchstens 10 €", () => {
    expect(hilfsmittelZuzahlung(30, d26)).toBe(5);
    expect(hilfsmittelZuzahlung(80, d26)).toBe(8);
    expect(hilfsmittelZuzahlung(900, d26)).toBe(10);
    expect(hilfsmittelZuzahlung(3, d26)).toBe(3);
    expect(hilfsmittelZuzahlungText(d26)).toBe("10 % des Preises, mindestens 5 €, höchstens 10 €");
  });
  it("ab 1.1.2027 (deutsche Zeit): mindestens 7,50 €, höchstens 15 €", () => {
    expect(hilfsmittelZuzahlung(30, d27)).toBe(7.5);
    expect(hilfsmittelZuzahlung(120, d27)).toBe(12);
    expect(hilfsmittelZuzahlung(900, d27)).toBe(15);
    expect(hilfsmittelZuzahlung(3, d27)).toBe(3);
    expect(hilfsmittelZuzahlungText(d27)).toBe("10 % des Preises, mindestens 7,50 €, höchstens 15 €");
  });
});

// Prüfung „jede Option“, Gruppe zahn (audit.json): weitere reale Optionen, Kasse bzw. Basis bleibt zuerst und vorgewählt.
describe("Zahn: weitere Optionen aus der Prüfung", () => {
  const PKV: PatientFactors = { ...GKV10, insurance: "PKV" };
  const alle = (inp: ProposalInput, P = DEFAULT_PRICES) => buildProposal(inp, P);
  const aufpreis = (items: ReturnType<typeof alle>, key: string, id: string, p: PatientFactors) => {
    const it = items.find((i) => i.key === key)!;
    return aufpreisGegenBasis(it, opt(it, id), p, { zahn: true, alle: items });
  };

  it("Beispielpreise sind ganze Euro (Preisfeld mit Schritt 1); ohne belegbaren Betrag steht 0", () => {
    for (const d of PRICE_DEFS) expect(Number.isInteger(d.default), d.key).toBe(true);
    expect(PRICE_DEFS.filter((d) => d.default === 0).map((d) => d.key).sort()).toEqual(["bleaching_intern", "bleaching_praxis", "funktionsanalyse_instr", "interim_privat", "klebebruecke", "schiene_privat"]);
    expect(priceOverridesSchema.safeParse(DEFAULT_PRICES).success).toBe(true);
    expect(DEFAULT_PRICES).toMatchObject({ funktionsanalyse: 65, ext_ein: 24, ext_mehr: 30, ext_ein_privat: 17, ext_mehr_privat: 22, bleaching_home: 300, bleaching_praxis: 0, bleaching_power: 700 });
  });

  it("entzündeter Nerv: Zahn entfernen als weitere Kassenleistung, die Wurzelbehandlung bleibt vorgewählt", () => {
    for (const [zahn, preis] of [["36", 30], ["11", 24], ["15", 24]] as const) {
      const items = alle(input({ teeth: { [zahn]: "wurzel" } }));
      const it = items.find((i) => i.key === `t${zahn}`)!;
      const ext = opt(it, "ext");
      expect(ext).toMatchObject({ type: "kasse", name: "Zahn entfernen (Extraktion)", total: preis, hinweis: ZAHN_TEXTE.extraktionKasse, einordnung: ZAHN_TEXTE.extraktion });
      expect(ext.benefits).toContain("Kassenleistung");
      expect(it.options[0].id).toBe("wk");
      expect(it.recommended).toBe("wk");
      expect(kasseZuerst(it).recommended).toBe("wk");
      expect(chosenOption(it, {})?.id).toBe("wk");
      // Weitere Kassenleistung: keine Aufpreis-Zeile, die Kasse trägt alles
      expect(aufpreis(items, `t${zahn}`, "ext", GKV10)).toBeNull();
      expect(money(ext, GKV10)).toMatchObject({ kasse: preis, eigen: 0 });
      expect(summarize([it], {}, GKV10).eigen).toBe(money(it.options[0], GKV10).eigen);
    }
  });

  it("Zahn entfernen bei Privatpatienten: GOZ-Beispielpreis, ohne Kassenwort, Basisleistung", () => {
    const m = opt(item(input({ teeth: { "36": "wurzel" }, patient: PKV }), "t36"), "ext");
    expect(m).toMatchObject({ type: "kasse", total: 22, hinweis: undefined });
    expect(m.benefits).toEqual(["der Zahn wird gezogen", "die Lücke plant Ihre Praxis danach eigens"]);
    expect(typeLabelOf(m, "PKV")).toBe("Basisleistung");
    expect(opt(item(input({ teeth: { "21": "wurzel" }, patient: PKV }), "t21"), "ext").total).toBe(17);
    expect(item(input({ teeth: { "36": "wurzel" }, patient: PKV }), "t36").recommended).toBe("wk");
  });

  it("Knirschen: Funktionsanalyse als eigene Zusatz-Position zur Schiene, nie vorgewählt", () => {
    const items = alle(input({ globals: { bruxismus: true } }));
    const haupt = items.find((i) => i.key === "gbruxismus")!;
    expect(haupt.options.map((o) => o.id)).toEqual(["schiene"]);
    expect(haupt.recommended).toBe("schiene");
    const fa = items.find((i) => i.key === "gbruxismus__fa")!;
    expect(items.indexOf(fa)).toBe(items.indexOf(haupt) + 1);
    expect(fa).toMatchObject({ zusatz: true, hauptKey: "gbruxismus", recommended: null, where: "Allgemein", title: haupt.title });
    expect(fa.options).toHaveLength(1);
    expect(fa.options[0]).toMatchObject({ id: "fa", type: "privat", total: 65, hinweis: ZAHN_TEXTE.funktionsanalyseKasse, einordnung: ZAHN_TEXTE.funktionsanalyse });
    expect(fa.options[0].benefits).toEqual(["Fragen zu Beschwerden, Abtasten von Kaumuskeln und Kiefergelenken", "mit schriftlicher Dokumentation"]);
    expect(fa.options[0].nutzen).toBeUndefined();
    expect(chosenOption(fa, {})).toBeNull();
    expect(chosenOption(fa, { gbruxismus__fa: "fa" })?.id).toBe("fa");
    expect(aufpreis(items, "gbruxismus__fa", "fa", GKV10)).toEqual({ art: "zusaetzlich", betrag: 65, mitKasse: true });
    // Ohne Wahl zählt nur die Schiene
    expect(summarize(items, {}, GKV10).eigen).toBe(0);
    expect(summarize(items, { gbruxismus__fa: "fa" }, GKV10).eigen).toBe(65);
    // Privatpatienten: Zusatz-Position ohne Satz zur gesetzlichen Kasse
    const pkv = alle(input({ globals: { bruxismus: true }, patient: PKV }));
    const faP = pkv.find((i) => i.key === "gbruxismus__fa")!;
    expect(faP.options[0].hinweis).toBeUndefined();
    expect(aufpreis(pkv, "gbruxismus__fa", "fa", PKV)).toEqual({ art: "tarif", betrag: 65, zusatz: true, ohneErstattung: false });
  });

  it("Basis und Plan: eine gewählte Privat-Zusatzposition macht die schriftliche Vereinbarung nötig, eine weitere Kassenleistung nicht", () => {
    const cent = (s: { baseTotal: number; planTotal: number }) => ({ status: "OFFEN", baseTotalCent: Math.round(s.baseTotal * 100), planTotalCent: Math.round(s.planTotal * 100) });
    const items = alle(input({ globals: { bruxismus: true } }));
    // Nur die Schiene (Kasse): Basis = Plan
    const nurKasse = summarize(items, {}, GKV10);
    expect(nurKasse.planTotal).toBe(nurKasse.baseTotal);
    expect(vereinbarungNoetig(cent(nurKasse))).toBe(false);
    // Schiene + Funktionsanalyse (Privatleistung): Die 65 € zählen nur im Plan.
    const mitFa = summarize(items, { gbruxismus__fa: "fa" }, GKV10);
    expect(mitFa.baseTotal).toBe(DEFAULT_PRICES.schiene);
    expect(mitFa.planTotal).toBe(DEFAULT_PRICES.schiene + 65);
    expect(vereinbarungNoetig(cent(mitFa))).toBe(true);
    // Entzündeter Nerv, Zahn entfernen gewählt: weitere Kassenleistung, kein Mehrbetrag
    const wurzel = alle(input({ teeth: { "36": "wurzel" } }));
    const ext = summarize(wurzel, { t36: "ext" }, GKV10);
    expect(ext.planTotal).toBe(ext.baseTotal);
    expect(vereinbarungNoetig(cent(ext))).toBe(false);
  });

  it("Knirschen: andere Schienenart und instrumentelle Funktionsanalyse ohne Betrag als Satz, mit Preis der Praxis als Karte", () => {
    const ohne = item(input({ globals: { bruxismus: true } }), "gbruxismus");
    expect(ohne.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.schienePrivatOhneBetrag });
    expect(ohne.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.funktionsanalyseInstrOhneBetrag });
    expect(alle(input({ globals: { bruxismus: true } })).some((i) => i.key === "gbruxismus__ifa")).toBe(false);
    // Privatpatienten: keine Kassenschiene, deshalb auch keine „andere Schienenart“
    const pkvItem = item(input({ globals: { bruxismus: true }, patient: PKV }), "gbruxismus");
    expect(pkvItem.notes.some((n) => n.text === ZAHN_TEXTE.schienePrivatOhneBetrag)).toBe(false);

    const P = { ...DEFAULT_PRICES, schiene_privat: 450, funktionsanalyse_instr: 220 };
    const items = alle(input({ globals: { bruxismus: true } }), P);
    const mit = items.find((i) => i.key === "gbruxismus")!;
    expect(mit.options.map((o) => o.id)).toEqual(["schiene", "schieneprivat"]);
    expect(opt(mit, "schieneprivat")).toMatchObject({ type: "privat", total: 450, hinweis: ZAHN_TEXTE.schienePrivatKasse, einordnung: ZAHN_TEXTE.schienePrivat });
    expect(opt(mit, "schieneprivat").hinweis).not.toMatch(/BEMA|K1/);
    expect(mit.recommended).toBe("schiene");
    expect(chosenOption(mit, {})?.id).toBe("schiene");
    expect(aufpreis(items, "gbruxismus", "schieneprivat", GKV10)).toEqual({ art: "ohneKasse", betrag: 450, zuzahlungHinweis: false });
    expect(mit.notes.some((n) => n.text === ZAHN_TEXTE.schienePrivatOhneBetrag || n.text === ZAHN_TEXTE.funktionsanalyseInstrOhneBetrag)).toBe(false);
    const ifa = items.find((i) => i.key === "gbruxismus__ifa")!;
    expect(ifa).toMatchObject({ zusatz: true, hauptKey: "gbruxismus", recommended: null });
    expect(ifa.options[0]).toMatchObject({ id: "ifa", type: "privat", total: 220, einordnung: ZAHN_TEXTE.funktionsanalyseInstr });
    expect(item(input({ globals: { bruxismus: true }, patient: PKV }), "gbruxismus").options.map((o) => o.id)).toEqual(["schiene"]);
  });

  it("fehlender Schneidezahn: Klebebrücke ohne Betrag als Satz, mit Preis der Praxis als weitere Regelversorgung", () => {
    expect(item(input({ teeth: { "11": "fehlt" } }), "t11").options.map((o) => o.id)).toEqual(["br", "brvmk", "brvk", "impl"]);
    const P = { ...DEFAULT_PRICES, klebebruecke: 900 };
    const it = item(input({ teeth: { "11": "fehlt" } }), "t11");
    const mit = buildProposal(input({ teeth: { "11": "fehlt" } }), P).find((i) => i.key === "t11")!;
    expect(it.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.klebebruecke });
    expect(mit.options.map((o) => o.id)).toEqual(["br", "brvmk", "brvk", "impl", "klebe"]);
    const k = opt(mit, "klebe");
    expect(k).toMatchObject({ type: "regel", name: "Klebebrücke (Adhäsivbrücke)", total: 900, befunde: ["2.1", "2.7"], hinweis: ZAHN_TEXTE.klebebrueckeKasse, einordnung: ZAHN_TEXTE.klebebrueckeKarte });
    expect(mit.notes.some((n) => n.text === ZAHN_TEXTE.klebebruecke)).toBe(false);
    expect(mit.recommended).toBe("br");
    expect(chosenOption(mit, {})?.id).toBe("br");
    // Festzuschuss 2.1 und einmal 2.7 (nur der ersetzte Zahn), 75 % bei 10 Jahren Bonusheft (2026)
    expect(festzuschussEuro(k, { ...GKV10, zuschussJahr: 2026 })).toBeCloseTo(cent(921.6 * 0.75) + cent(132.44 * 0.75), 2);
    expect(money(k, { ...GKV10, zuschussJahr: 2026 }).eigen).toBeCloseTo(900 - (cent(921.6 * 0.75) + cent(132.44 * 0.75)), 2);
    // Privatpatienten: Wahlleistung ohne Kassenwort
    const pkv = buildProposal(input({ teeth: { "11": "fehlt" }, patient: PKV }), P).find((i) => i.key === "t11")!;
    expect(opt(pkv, "klebe")).toMatchObject({ type: "gleichartig", hinweis: undefined });
    expect(opt(pkv, "klebe").benefits.join(" ")).not.toMatch(/Kasse|Festzuschuss/);
    expect(pkv.recommended).toBe("br");
    // Nicht am Seitenzahn und nicht bei zwei fehlenden Schneidezähnen
    expect(buildProposal(input({ teeth: { "36": "fehlt" } }), P).find((i) => i.key === "t36")!.options.some((o) => o.id === "klebe")).toBe(false);
    expect(buildProposal(input({ teeth: { "11": "fehlt", "21": "fehlt" } }), P).find((i) => i.key === "l11-21")!.options.some((o) => o.id === "klebe")).toBe(false);
  });

  it("Bleaching: Verfahren der Praxis mit Preisen der Verbraucherzentrale, ohne Vorauswahl, Warnhinweis bleibt", () => {
    const items = alle(input({ globals: { bleaching: true } }));
    const it = items.find((i) => i.key === "gbleaching")!;
    expect(it.options.map((o) => [o.id, o.type, o.total])).toEqual([
      ["bl", "privat", 390],
      ["bl_home", "privat", 300],
      ["bl_power", "privat", 700],
    ]);
    for (const o of it.options) {
      expect(o.ohneErstattung, o.id).toBeUndefined();
      expect(o.benefits, o.id).toContain("auf ausdrücklichen Wunsch (§ 2 Abs. 3 GOZ)");
    }
    expect(opt(it, "bl_home").einordnung).toBe(ZAHN_TEXTE.blHome);
    expect(it.recommended).toBeNull();
    expect(chosenOption(it, {})).toBeNull();
    expect(summarize(items, {}, GKV10).eigen).toBe(0);
    expect(summarize(items, { gbleaching: "bl_home" }, GKV10).eigen).toBe(300);
    expect(money(opt(it, "bl_home"), { ...GKV10, erstattungProzent: 50 }).netto).toBe(150);
    expect(aufpreis(items, "gbleaching", "bl_power", GKV10)).toEqual({ art: "ohneKasse", betrag: 700, zuzahlungHinweis: false });
    expect(it.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.blInternOhneBetrag });
    expect(it.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.blPraxisOhneBetrag });
    expect(it.notes.filter((n) => n.kind === "warn")).toHaveLength(1);
    // Internes Bleaching erst mit Preis der Praxis als Karte
    const mit = buildProposal(input({ globals: { bleaching: true }, patient: { ...GKV10, age: 17 } }), { ...DEFAULT_PRICES, bleaching_intern: 150 }).find((i) => i.key === "gbleaching")!;
    expect(opt(mit, "bl_intern")).toMatchObject({ type: "privat", total: 150, einordnung: ZAHN_TEXTE.blIntern });
    expect(mit.notes.some((n) => n.text === ZAHN_TEXTE.blInternOhneBetrag)).toBe(false);
    expect(mit.notes.filter((n) => n.kind === "warn")[0].text).toMatch(/^Laut Geburtsdatum unter 18 Jahre alt: /);
    expect(mit.recommended).toBeNull();
  });

  it("Aufhellen in der Praxis: ohne Preis der Praxis ein Satz ohne Betrag, mit Preis eine Karte zum Gesamtpreis", () => {
    // Die Quelle nennt nur einen Preis je Zahn; ohne Zahl der Zähne kein Betrag in Summe und Aufpreis-Zeile.
    const ohne = buildProposal(input({ globals: { bleaching: true } }), DEFAULT_PRICES).find((i) => i.key === "gbleaching")!;
    expect(ohne.options.some((o) => o.id === "bl_praxis")).toBe(false);
    expect(ohne.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.blPraxisOhneBetrag });
    for (const patient of [GKV10, PKV]) {
      const items = buildProposal(input({ globals: { bleaching: true }, patient }), { ...DEFAULT_PRICES, bleaching_praxis: 400 });
      const it = items.find((i) => i.key === "gbleaching")!;
      expect(opt(it, "bl_praxis")).toMatchObject({ type: "privat", total: 400, name: "Aufhellen in der Praxis (In-Office-Bleaching)" });
      expect(opt(it, "bl_praxis").name).not.toMatch(/je Zahn/);
      expect(it.notes.some((n) => n.text === ZAHN_TEXTE.blPraxisOhneBetrag)).toBe(false);
      expect(it.recommended).toBeNull();
      const s = summarize(items, { gbleaching: "bl_praxis" }, patient);
      expect(s.eigen).toBe(400);
      // Reine Privatleistung ohne Kassenanteil: Basis 0, Plan 400, also schriftliche Vereinbarung.
      expect([s.baseTotal, s.planTotal]).toEqual([0, 400]);
    }
    expect(hasTranslation(ZAHN_TEXTE.blPraxisOhneBetrag)).toBe(true);
    expect(hasTranslation("Aufhellen in der Praxis (In-Office-Bleaching)")).toBe(true);
  });

  it("neue Patiententexte ohne verbotene Wörter und ohne Nutzenversprechen", () => {
    const P = { ...DEFAULT_PRICES, schiene_privat: 450, funktionsanalyse_instr: 220, klebebruecke: 900, bleaching_intern: 150, bleaching_praxis: 400 };
    const texte: string[] = [];
    for (const patient of [GKV10, PKV]) {
      const items = buildProposal(input({ teeth: { "11": "fehlt", "36": "wurzel", "45": "wurzel" }, globals: { bruxismus: true, bleaching: true }, patient }), P);
      for (const i of items) {
        texte.push(...i.notes.filter((n) => n.kind === "info").map((n) => n.text));
        for (const o of i.options) {
          texte.push(o.name, ...o.benefits, o.hinweis ?? "", o.einordnung ?? "");
          expect(o.nutzen, o.id).toBeUndefined();
        }
      }
    }
    for (const t of texte) expect(t).not.toMatch(/besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i);
    // Auch die Karten, die erst mit einem Preis der Praxis erscheinen, sind in jeder Sprache übersetzt.
    for (const lang of PATIENT_LANGS.filter((l) => l !== "de"))
      for (const t of texte.filter(Boolean)) expect(hasTranslation(t, lang), `${lang}: ${t}`).toBe(true);
  });
});

const cent = (x: number) => Math.round(x * 100) / 100;
