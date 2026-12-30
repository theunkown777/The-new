import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRICES,
  FESTZUSCHUSS_BEFUNDE,
  ZAHN_TEXTE,
  aufpreisGegenBasis,
  buildProposal,
  chosenOption,
  geringsteWahl,
  interimBefund,
  money,
  planKiefer,
  summarize,
  zuzahlungBetrag,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
} from "./proposals";
import { LOWER_TEETH, UPPER_TEETH, type FindingCode } from "./dentalFindings";
import { ALLE_SPECIALTIES, type MedOption } from "./specialties";
import { PATIENT_LANGS, hasTranslation } from "./patientI18n";
import { TARIF_HINWEIS } from "./aufpreisSatz";

// Neue Optionen aus der Prüfung „Klarplan-Vorschläge“: je Option Typ, Beispielpreis und dass die Vorwahl
// bei der Kassen- bzw. Basisleistung bleibt. Kassenleistungen mit Bedingung sind eigene Zusatz-Positionen.

// zuzahlungJahr 2026: erste Behandlung bis 31.12.2026, damit die Beispielpreise nicht vom heutigen Datum abhängen (lib/vertragspreise.ts)
const GKV: PatientFactors = { age: 45, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026, zuzahlungJahr: 2026 };
const PKV: PatientFactors = { ...GKV, insurance: "PKV" };

/** [id, Fach, Anlass, Typ, Beispielpreis, Alter für den Test] */
const FACH: [string, string, string, MedOption["type"], number, number?][] = [
  ["ha_hks_checkup", "hausarzt", "checkup", "kasse", 0],
  ["ha_lungenkrebs_ldct", "hausarzt", "checkup", "kasse", 0, 60],
  ["ha_reise_standard", "hausarzt", "reise", "kasse", 0],
  ["ha_sport_kasse", "hausarzt", "sport", "kasse", 0],
  ["ha_impf_rsv", "hausarzt", "impfen", "kasse", 231, 80],
  ["ha_medikationsplan", "hausarzt", "chroniker", "kasse", 0],
  ["oct_verdacht", "augen", "netzhaut", "kasse", 0],
  ["kat_edof", "augen", "katarakt", "igel", 0, 70],
  ["kat_biometrie", "augen", "katarakt", "igel", 0, 70],
  ["au_traenenersatz", "augen", "trockenes_auge", "kasse", 0],
  ["au_phake", "augen", "lasern", "igel", 0, 30],
  ["haut_botulinum", "haut", "aesthetik", "igel", 0],
  ["haut_tattoo", "haut", "aesthetik", "igel", 0],
  ["haut_haar_mittel", "haut", "haare", "igel", 0],
  ["brust_mtu", "gyn", "brust", "igel", 0],
  ["nipt_kasse", "gyn", "schwangerschaft", "kasse", 0, 30],
  ["gbs_test", "gyn", "schwangerschaft", "igel", 20, 30],
  ["nackenfalte", "gyn", "schwangerschaft", "igel", 0, 30],
  ["gyn_ring_pflaster", "gyn", "verhuetung", "kasse", 0, 20],
  ["gyn_spritze", "gyn", "verhuetung", "igel", 15, 30],
  ["gyn_wj_laser", "gyn", "wechseljahre", "igel", 0, 52],
  ["uro_trus", "uro", "prostata", "igel", 40, 55],
  ["uro_inko_estim", "uro", "inkontinenz", "kasse", 0],
  ["uro_hwi_ab", "uro", "hwi", "kasse", 0],
  ["uro_ed_tabletten", "uro", "maennergesundheit", "igel", 0],
  ["uro_ed_vakuum", "uro", "maennergesundheit", "kasse", 0],
  ["or_zweitmeinung_gelenk", "ortho", "gelenkschmerz", "kasse", 0],
  ["or_gelenk_rehasport", "ortho", "gelenkschmerz", "kasse", 0],
  ["or_osteo_calcium_vitd", "ortho", "osteoporose", "kasse", 0, 65],
  ["or_zweitmeinung_ws", "ortho", "ruecken", "kasse", 0],
  ["or_ruecken_rehasport", "ortho", "ruecken", "kasse", 0],
  ["or_osteopathie", "ortho", "ruecken", "igel", 0],
  ["audio_hoergeraet", "hno", "hoeren", "kasse", 0],
  ["schnarch_ups", "hno", "schnarchen", "kasse", 0],
  ["hno_tin_geraet", "hno", "tinnitus", "kasse", 0],
  ["hno_slit", "hno", "allergie", "kasse", 0],
  ["ki_reiseberatung", "kinder", "sport_kind", "igel", 25, 10],
  ["ki_reise_standard", "kinder", "sport_kind", "kasse", 0, 10],
  ["ki_menb_ab5", "kinder", "impfen_kind", "igel", 120, 6],
  ["echo_igel", "kardio", "herzcheck", "igel", 60],
  ["mrt_zusatzserie", "radiologie", "mrt_wunsch", "igel", 105],
  ["mamma_mrt", "radiologie", "mamma", "igel", 525, 55],
  ["neuro_ergo_hirnleistung", "neuro", "gedaechtnis", "kasse", 593, 70],
  ["psych_diga", "psych", "therapieplatz", "kasse", 0],
  ["ga_m2pk", "gastro", "darm", "igel", 38, 55],
  ["ga_reizdarm_diga", "gastro", "atemtest", "kasse", 0],
  ["pn_lungenkrebs_ldct", "pneumo", "lunge", "kasse", 0, 60],
  ["endo_adipositas_diga", "endo", "ernaehrung", "kasse", 0],
  ["venen_laser", "chirurgie", "venen", "igel", 1350],
  ["venen_kompression", "chirurgie", "venen", "kasse", 0],
  ["botulinum_augen", "aesthetik", "gesicht", "igel", 0],
  ["facelift", "aesthetik", "gesicht", "igel", 0],
  ["lider_unterlid", "aesthetik", "lider", "igel", 0],
  ["kg_gruppe_rezept", "physio", "ruecken", "kasse", 80],
  ["elektro_rezept", "physio", "ruecken", "kasse", 51],
  ["ph_hb", "physio", "ruecken", "kasse", 23],
  ["ph_video", "physio", "ruecken", "kasse", 0],
  ["ph_mld_waerme", "physio", "lymph", "kasse", 81],
  ["ph_mld_hb", "physio", "lymph", "kasse", 23],
  ["ph_bb_gruppe", "physio", "beckenboden", "kasse", 80],
  ["ph_bb_elektro", "physio", "beckenboden", "kasse", 51],
  ["ph_bb_video", "physio", "beckenboden", "kasse", 0],
  ["ergo_gruppe", "ergo", "ergo_behandlung", "kasse", 208],
  ["ergo_thermisch", "ergo", "ergo_behandlung", "kasse", 89],
  ["ergo_schiene", "ergo", "ergo_behandlung", "kasse", 0],
  ["er_hb_pauschale", "ergo", "ergo_hausbesuch", "kasse", 29],
  ["er_hand_kasse", "ergo", "ergo_privat", "kasse", 593],
  ["logo_hb", "logo", "sprache", "kasse", 23],
  ["logo_gruppe", "logo", "sprache", "kasse", 342],
];

const roh = (fach: string, anlass: string, id: string): MedOption | undefined =>
  ALLE_SPECIALTIES.find((s) => s.id === fach)?.anlaesse?.find((a) => a.id === anlass)?.options.find((o) => o.id === id);

const medizin = (fach: string, anlass: string, patient: PatientFactors) =>
  buildProposal({ teeth: {}, globals: {}, patient, fach, anlaesse: [anlass] }, DEFAULT_PRICES);

describe("Fächer: neue Optionen", () => {
  it.each(FACH)("%s (%s, %s): Typ %s, Preis %d €, Vorwahl bleibt Kasse", (id, fach, anlass, typ, preis, alter) => {
    const o = roh(fach, anlass, id);
    expect(o, id).toBeDefined();
    expect(o!.type).toBe(typ);
    expect(o!.price).toBe(preis);
    const p = { ...GKV, age: alter ?? GKV.age };
    const items = medizin(fach, anlass, p);
    const haupt = items.find((i) => i.key === `a_${anlass}`)!;
    expect(haupt, `${fach}/${anlass}`).toBeDefined();
    // Vorwahl: nie die neue Option (außer sie wäre die einzige Kassenleistung des Punktes), immer eine Kassenleistung
    const kasse = haupt.options.find((x) => x.type === "kasse");
    if (kasse) {
      expect(haupt.options[0].type, `${anlass}: Kasse zuerst`).toBe("kasse");
      expect(haupt.options.find((x) => x.id === haupt.recommended)?.type, `${anlass}: Vorwahl`).toBe("kasse");
    }
    if (haupt.options.length > 1 || o!.zusatz) expect(haupt.recommended).not.toBe(id);
    const alle = items.flatMap((i) => i.options.map((x) => ({ item: i, o: x })));
    const treffer = alle.find((x) => x.o.id === id);
    if (o!.ohneBetrag && preis < 0.5) {
      // Ohne belegbaren Betrag: keine Karte, sondern der Satz am Punkt
      expect(treffer, id).toBeUndefined();
      expect(haupt.notes.map((n) => n.text)).toContain(o!.ohneBetrag);
      return;
    }
    expect(treffer, id).toBeDefined();
    expect(treffer!.o.total).toBe(preis);
    if (o!.zusatz) {
      expect(treffer!.item.key).toBe(`a_${anlass}__${id}`);
      expect(treffer!.item.zusatz).toBe(true);
      expect(treffer!.item.hauptKey).toBe(`a_${anlass}`);
      // Zusatz ist nie von selbst gewählt
      expect(chosenOption(treffer!.item, {})).toBeNull();
    } else expect(treffer!.item.key).toBe(`a_${anlass}`);
    if (o!.type === "igel") expect(money(treffer!.o, p).kasse).toBe(0);
  });

  it("reine Kassenleistungen (nurGkv) fehlen bei Privatversicherten ganz", () => {
    const nurGkv = FACH.filter(([id, fach, anlass]) => roh(fach, anlass, id)?.nurGkv);
    expect(nurGkv.length).toBeGreaterThan(20);
    for (const [id, fach, anlass, , , alter] of nurGkv) {
      const items = medizin(fach, anlass, { ...PKV, age: alter ?? PKV.age });
      expect(items.flatMap((i) => i.options).some((o) => o.id === id), id).toBe(false);
      expect(items.some((i) => i.key === `a_${anlass}__${id}`), id).toBe(false);
    }
  });

  it("RSV-Impfung: Kassenleistung ab 75, mit 60 bis 74 Selbstzahlerleistung, die Vorwahl bleibt die Kassen-Impfung", () => {
    const rsv = (age: number) => medizin("hausarzt", "impfen", { ...GKV, age }).find((i) => i.key === "a_impfen__ha_impf_rsv")?.options[0];
    expect(rsv(80)?.type).toBe("kasse");
    expect(money(rsv(80)!, { ...GKV, age: 80 }).eigen).toBe(0);
    expect(rsv(65)?.type).toBe("igel");
    expect(rsv(65)?.total).toBe(231);
    expect(rsv(55)).toBeUndefined();
  });

  it("Dreimonatsspritze: bis 21 Jahre trägt die Kasse das Mittel (wie Spirale und Stäbchen), ab 22 Selbstzahlerleistung zu 15 €", () => {
    const spritze = (age: number) => medizin("gyn", "verhuetung", { ...GKV, age }).find((i) => i.key === "a_verhuetung")!;
    expect(spritze(19).options.find((o) => o.id === "gyn_spritze")?.type).toBe("kasse");
    expect(spritze(19).recommended).toBe("gyn_pille");
    expect(spritze(30).options.find((o) => o.id === "gyn_spritze")).toMatchObject({ type: "igel", total: 15 });
    expect(spritze(30).recommended).toBe("gyn_pille");
  });

  it("Lungenkrebs-Früherkennung (LDCT) nur von 50 bis 75 Jahren", () => {
    const ldct = (age: number) => medizin("pneumo", "lunge", { ...GKV, age }).some((i) => i.key === "a_lunge__pn_lungenkrebs_ldct");
    expect([ldct(49), ldct(50), ldct(75), ldct(76)]).toEqual([false, true, true, false]);
  });
});

const zahn = (teeth: Record<string, FindingCode>, globals: ProposalInput["globals"], patient: PatientFactors, prices = DEFAULT_PRICES) =>
  buildProposal({ teeth, globals, patient }, prices);
const fehlt = (...z: number[]) => Object.fromEntries(z.map((n) => [String(n), "fehlt" as FindingCode]));
const finde = (items: ProposalItem[], key: string) => items.find((i) => i.key === key);

describe("Zahn: Pflegegrad, Krankengymnastik bei CMD, Übergangsprothese", () => {
  it("Zahnsteinentfernung: Hinweis zu Pflegegrad nur bei Kassenpatienten, ohne neuen Betrag", () => {
    const g = finde(zahn({}, { zahnstein: true }, GKV), "gzahnstein")!;
    expect(g.recommended).toBe("zst");
    expect(g.options[0]).toMatchObject({ id: "zst", type: "kasse", total: DEFAULT_PRICES.zst, hinweis: ZAHN_TEXTE.zstPflege });
    expect(finde(zahn({}, { zahnstein: true }, PKV), "gzahnstein")!.options[0].hinweis).toBeUndefined();
  });

  it("Mundgesundheitsplan bei Pflegegrad: Kassen-Zusatz zu 70 €, ohne Eigenanteil, nur GKV, Vorwahl bleibt Zahnsteinentfernung", () => {
    expect(DEFAULT_PRICES.pflege_praev).toBe(70);
    const items = zahn({}, { zahnstein: true }, GKV);
    expect(items.map((i) => i.key)).toEqual(["gzahnstein", "gzahnstein__pflege_praev"]);
    const z = finde(items, "gzahnstein__pflege_praev")!;
    expect(z).toMatchObject({ zusatz: true, hauptKey: "gzahnstein" });
    expect(z.options[0]).toMatchObject({ id: "pflege_praev", type: "kasse", total: 70, hinweis: ZAHN_TEXTE.pflegeKasse, einordnung: ZAHN_TEXTE.pflegePerson });
    expect(money(z.options[0], GKV).eigen).toBe(0);
    expect(chosenOption(z, {})).toBeNull();
    expect(finde(items, "gzahnstein")!.recommended).toBe("zst");
    expect(aufpreisGegenBasis(z, z.options[0], GKV, { zahn: true, alle: items })).toBeNull();
    expect(zahn({}, { zahnstein: true }, PKV).map((i) => i.key)).toEqual(["gzahnstein"]);
  });

  it("Krankengymnastik bei CMD: Kassen-Zusatz zu 178 € mit Heilmittel-Zuzahlung, nur GKV, Vorwahl bleibt die Schiene", () => {
    expect(DEFAULT_PRICES.kg_cmd).toBe(178);
    const items = zahn({}, { bruxismus: true }, GKV);
    const z = finde(items, "gbruxismus__kg_cmd")!;
    expect(z).toMatchObject({ zusatz: true, hauptKey: "gbruxismus" });
    expect(z.options[0]).toMatchObject({ id: "kg_cmd", type: "kasse", total: 178, zuzahlung: "heilmittel", hinweis: ZAHN_TEXTE.kgCmdKasse, einordnung: ZAHN_TEXTE.kgCmd });
    expect(money(z.options[0], GKV).eigen).toBeCloseTo(zuzahlungBetrag("heilmittel", 178, 2026), 2);
    expect(money(z.options[0], { ...GKV, age: 16 }).eigen).toBe(0);
    expect(finde(items, "gbruxismus")!.recommended).toBe("schiene");
    expect(chosenOption(z, {})).toBeNull();
    expect(finde(zahn({}, { bruxismus: true }, PKV), "gbruxismus__kg_cmd")).toBeUndefined();
  });

  it("Festzuschuss-Befunde 5.1 bis 5.4 nach der Richtlinie ab 1.1.2026 (100 %)", () => {
    expect(Object.fromEntries(["5.1", "5.2", "5.3", "5.4"].map((b) => [b, FESTZUSCHUSS_BEFUNDE[b].euro]))).toEqual({ "5.1": 331.92, "5.2": 455.94, "5.3": 591.32, "5.4": 809.73 });
  });

  it("Befund der Übergangsprothese nach Zahl der fehlenden Zähne je Kiefer, ohne Weisheitszähne", () => {
    const b = (...z: number[]) => interimBefund(planKiefer(LOWER_TEETH, fehlt(...z)));
    expect(b(38)).toBeNull();
    expect(b(36, 38)).toBe("5.1");
    expect(b(36, 46)).toBe("5.1");
    expect(b(34, 35, 36, 44)).toBe("5.1");
    expect(b(34, 35, 36, 37, 44)).toBe("5.2");
    expect(b(31, 32, 33, 34, 35, 36, 37, 41)).toBe("5.2");
    expect(b(31, 32, 33, 34, 35, 36, 37, 41, 42)).toBe("5.3");
    const ohne8 = LOWER_TEETH.filter((n) => n % 10 !== 8);
    expect(b(...ohne8.filter((n) => n !== 33 && n !== 43))).toBe("5.3");
    expect(b(...ohne8)).toBe("5.4");
    expect(interimBefund(planKiefer(UPPER_TEETH, fehlt(...UPPER_TEETH)))).toBe("5.4");
  });

  it("GKV: eine Übergangsprothese je Kiefer direkt hinter der ersten Lücke, Regelversorgung mit eigenem Festzuschuss, nie vorgewählt", () => {
    const items = zahn(fehlt(36), {}, GKV);
    expect(items.map((i) => i.key)).toEqual(["t36", "t36__interim"]);
    const z = finde(items, "t36__interim")!;
    expect(z).toMatchObject({ zusatz: true, hauptKey: "t36", where: "Zahn 36" });
    expect(z.options[0]).toMatchObject({ id: "interim", type: "regel", total: 331.92, befunde: ["5.1"], hinweis: ZAHN_TEXTE.interimKasse, einordnung: ZAHN_TEXTE.interim });
    expect(z.options[0].benefits).toContain("eigener Festzuschuss (nur GKV)");
    // Festzuschuss wie in der Richtlinie: 60 % 199,15 €, 70 % 232,34 €, 75 % 248,94 €
    expect(money(z.options[0], GKV).kasse).toBe(199.15);
    expect(money(z.options[0], { ...GKV, bonusYears: 5 }).kasse).toBe(232.34);
    expect(money(z.options[0], { ...GKV, bonusYears: 10 }).kasse).toBe(248.94);
    expect(money(z.options[0], { ...GKV, haertefall: true }).eigen).toBe(0);
    expect(finde(items, "t36")!.recommended).toBe("br");
    expect(chosenOption(z, {})).toBeNull();
    // Ohne Wahl zählt die Übergangsprothese nicht in die Summe, mit Wahl als eigene Regelversorgung dazu
    const ohne = summarize(items, {}, GKV);
    const mit = summarize(items, { t36__interim: "interim" }, GKV);
    expect(cent(mit.planTotal - ohne.planTotal)).toBe(331.92);
    expect(cent(mit.baseTotal - ohne.baseTotal)).toBe(331.92);
    expect(cent(mit.kasse - ohne.kasse)).toBe(199.15);
  });

  it("GKV: zwei Kiefer, zwei Übergangsprothesen; mehrere Lücken im Kiefer zählen zusammen; zahnlos 5.4", () => {
    expect(zahn(fehlt(16, 36), {}, GKV).map((i) => i.key)).toEqual(["t16", "t16__interim", "t36", "t36__interim"]);
    const zwei = zahn(fehlt(36, 46), {}, GKV);
    expect(zwei.map((i) => i.key)).toEqual(["t46", "t46__interim", "t36"]);
    expect(finde(zwei, "t46__interim")!.options[0].befunde).toEqual(["5.1"]);
    const zahnlos = zahn(fehlt(...LOWER_TEETH.filter((n) => n % 10 !== 8)), {}, GKV);
    expect(zahnlos.map((i) => i.key)).toEqual(["kUK", "kUK__interim"]);
    expect(finde(zahnlos, "kUK__interim")!.options[0]).toMatchObject({ befunde: ["5.4"], total: 809.73 });
    expect(finde(zahnlos, "kUK")!.recommended).toBe("tot");
    // Nur ein Weisheitszahn fehlt: keine Lücke, keine Übergangsprothese
    expect(zahn(fehlt(38), {}, GKV).some((i) => i.key.endsWith("__interim"))).toBe(false);
  });

  it("PKV: ohne Preis der Praxis ein Satz ohne Betrag, mit Preis eine Privat-Karte als Zusatz", () => {
    expect(DEFAULT_PRICES.interim_privat).toBe(0);
    const ohne = zahn(fehlt(36), {}, PKV);
    expect(ohne.map((i) => i.key)).toEqual(["t36"]);
    expect(finde(ohne, "t36")!.notes).toContainEqual({ kind: "info", text: ZAHN_TEXTE.interimOhneBetrag });
    const mit = zahn(fehlt(36), {}, PKV, { ...DEFAULT_PRICES, interim_privat: 300 });
    const z = finde(mit, "t36__interim")!;
    expect(z.options[0]).toMatchObject({ id: "interim", type: "privat", total: 300 });
    expect(z.options[0].benefits).toEqual(["herausnehmbar", "für die Zeit bis zur endgültigen Versorgung"]);
    expect(z.options[0].hinweis).toBeUndefined();
    expect(finde(mit, "t36")!.recommended).toBe("br");
    expect(finde(mit, "t36")!.notes.map((n) => n.text)).not.toContain(ZAHN_TEXTE.interimOhneBetrag);
    expect(aufpreisGegenBasis(z, z.options[0], PKV, { zahn: true, alle: mit })).toEqual({ art: "tarif", betrag: 300, zusatz: true, ohneErstattung: false });
  });

  it("alle neuen Zahn-Texte sind in jeder Sprache übersetzt und ohne Wertung", () => {
    const P = { ...DEFAULT_PRICES, interim_privat: 300 };
    const texte = new Set<string>();
    for (const patient of [GKV, PKV])
      for (const prices of [DEFAULT_PRICES, P])
        for (const i of zahn(fehlt(36), { zahnstein: true, bruxismus: true }, patient, prices)) {
          for (const n of i.notes) if (n.kind === "info") texte.add(n.text);
          for (const o of i.options) for (const t of [o.name, ...o.benefits, o.hinweis, o.einordnung]) if (t) texte.add(t);
        }
    const neu = [...texte].filter((t) => /Pflegegrad|Mundpflege|Mundgesundheit|Zahnersatz|Kiefergelenk|Physiotherapie|Verordnung|Übungen|Übergangsprothese|endgültige|eigener Festzuschuss/.test(t));
    expect(neu.length).toBeGreaterThanOrEqual(17);
    for (const t of neu) {
      expect(t).not.toMatch(/besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i);
      for (const lang of PATIENT_LANGS.filter((l) => l !== "de")) expect(hasTranslation(t, lang), `${lang}: ${t}`).toBe(true);
    }
  });
});

const cent = (x: number) => Math.round(x * 100) / 100;

const VERBOTEN = /besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i;
/** Wörter, die nichts über die Leistung sagen, zählen nicht als Kernwort des Namens. */
const KEIN_KERNWORT = new Set(["sitzung", "privatrezept", "verordnung", "behandlung", "minuten", "zusätzlich"]);
const kernwoerter = (name: string) => name.toLowerCase().split(/[^\p{L}-]+/u).filter((w) => w.length >= 5 && !KEIN_KERNWORT.has(w));
const notizen = (fach: string, anlass: string, patient: PatientFactors) =>
  medizin(fach, anlass, patient).find((i) => i.key === `a_${anlass}`)!.notes.map((n) => n.text);

describe("Sätze ohne Betrag, Dreimonatsspritze, Lungenkrebs-Früherkennung, geringster Eigenanteil", () => {
  const ohneBetrag = ALLE_SPECIALTIES.flatMap((s) => s.anlaesse.flatMap((a) => a.options.filter((o) => o.ohneBetrag).map((o) => ({ fach: s.id, anlass: a.id, o }))));

  it("jeder Satz ohne Betrag nennt die Leistung (Kernwort des Namens), PKV-Fassung ohne Kassenwort und ohne Wertung", () => {
    expect(ohneBetrag.length).toBeGreaterThanOrEqual(15);
    for (const { o } of ohneBetrag) {
      const kern = kernwoerter(o.name);
      for (const satz of [o.ohneBetrag!, o.ohneBetragPkv].filter((x): x is string => !!x)) {
        expect(kern.some((w) => satz.toLowerCase().includes(w)), `${o.id}: ${satz}`).toBe(true);
        expect(satz, o.id).not.toMatch(VERBOTEN);
      }
      // PKV: ein Satz mit Kassenwort würde zum Tarif-Satz und verlöre die Leistung
      const pkvSatz = o.ohneBetragPkv ?? o.ohneBetrag!;
      expect(pkvSatz, o.id).not.toMatch(/\bKass|Krankenkass/);
    }
  });

  it("Tastuntersuchung durch eine MTU: der Satz am Punkt nennt die Leistung, bei GKV und PKV", () => {
    const gkv = notizen("gyn", "brust", { ...GKV, age: 40 });
    const pkv = notizen("gyn", "brust", { ...PKV, age: 40 });
    expect(gkv.some((t) => t.startsWith("Eine Tastuntersuchung der Brust durch eine Medizinische Tastuntersucherin (MTU)") && /Manche Krankenkassen zahlen sie/.test(t))).toBe(true);
    expect(pkv.some((t) => t.startsWith("Eine Tastuntersuchung der Brust durch eine Medizinische Tastuntersucherin (MTU)"))).toBe(true);
    expect(pkv).not.toContain(TARIF_HINWEIS);
  });

  // Vertrag Ergotherapie nach § 125 Abs. 1 SGB V, § 8 Abs. 1: „Eine Zuzahlung für die ergotherapeutische Schiene … wird nicht erhoben.“
  it("Ergotherapie-Schiene: GKV nennt Schiene und Kassenleistung ohne Zuzahlung, PKV ohne Kassenwort", () => {
    const gkv = notizen("ergo", "ergo_behandlung", { ...GKV, age: 40 });
    const satz = gkv.find((t) => t.includes("Schiene"));
    expect(satz).toMatch(/Dann ist sie Kassenleistung, und Sie zahlen für die Schiene keine gesetzliche Zuzahlung\./);
    expect(satz).not.toMatch(/mit gesetzlicher Zuzahlung|10 Prozent/);
    const pkv = notizen("ergo", "ergo_behandlung", { ...PKV, age: 40 });
    const satzPkv = pkv.find((t) => t.includes("Schiene"));
    expect(satzPkv).toBeDefined();
    expect(satzPkv).not.toMatch(/\bKass|Krankenkass/);
  });

  it("Dreimonatsspritze: unter 22 (GKV) neutraler Name und Satz zum Setzen, sonst Name mit dem Mittel aus der Apotheke", () => {
    const spritze = (p: PatientFactors) => medizin("gyn", "verhuetung", p).find((i) => i.key === "a_verhuetung")!.options.find((o) => o.id === "gyn_spritze")!;
    const jung = spritze({ ...GKV, age: 19 });
    expect(jung).toMatchObject({ type: "kasse", total: 0, name: "Dreimonatsspritze (je Spritze)" });
    expect(jung.aufpreisFest).toBe("Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel. Ob für das Setzen der Spritze etwas dazukommt, sagt Ihnen Ihre Praxis.");
    for (const p of [{ ...GKV, age: 30 }, { ...PKV, age: 19 }, { ...GKV, age: null as unknown as number }]) {
      const o = spritze(p);
      expect(o).toMatchObject({ type: "igel", total: 15, name: "Dreimonatsspritze (je Spritze, zzgl. Mittel aus der Apotheke)" });
      expect(o.aufpreisFest).toBeUndefined();
    }
    // Spirale und Stäbchen behalten den Satz zum Einsetzen
    const spirale = medizin("gyn", "verhuetung", { ...GKV, age: 19 }).find((i) => i.key === "a_verhuetung")!.options.find((o) => o.id === "gyn_spirale")!;
    expect(spirale.aufpreisFest).toMatch(/Einsetzen/);
  });

  it("Lungenkrebs-Früherkennung: Bedingung für ehemalige Raucher (Rauchstopp vor weniger als zehn Jahren)", () => {
    for (const [fach, anlass, id] of [["hausarzt", "checkup", "ha_lungenkrebs_ldct"], ["pneumo", "lunge", "pn_lungenkrebs_ldct"]]) {
      const z = medizin(fach, anlass, { ...GKV, age: 60 }).find((i) => i.key === `a_${anlass}__${id}`)!.options[0];
      expect(z.hinweis).toMatch(/noch rauchen oder vor weniger als zehn Jahren aufgehört haben/);
      expect(z.name).toMatch(/aktive und ehemalige/);
    }
  });

  it("geringster Eigenanteil: Zusätze bleiben abgewählt, nie über der Variante mit Kassen- bzw. Basisleistung", () => {
    const faelle: [ProposalItem[], PatientFactors][] = [
      [zahn(fehlt(36), { zahnstein: true, bruxismus: true }, GKV), GKV],
      [zahn(fehlt(36), { zahnstein: true, bruxismus: true }, PKV), PKV],
      [medizin("hausarzt", "checkup", { ...GKV, age: 60 }), { ...GKV, age: 60 }],
      [medizin("gyn", "brust", { ...GKV, age: 40 }), { ...GKV, age: 40 }],
      [medizin("ergo", "ergo_behandlung", { ...GKV, age: 40 }), { ...GKV, age: 40 }],
    ];
    for (const [items, p] of faelle) {
      expect(items.some((i) => i.zusatz)).toBe(true);
      const wahl = geringsteWahl(items, p);
      for (const i of items.filter((x) => x.zusatz)) expect(chosenOption(i, wahl), i.key).toBeNull();
      expect(summarize(items, wahl, p).eigen).toBeLessThanOrEqual(summarize(items, {}, p).eigen + 1e-9);
    }
  });
});
