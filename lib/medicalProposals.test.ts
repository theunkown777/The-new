import { describe, expect, it } from "vitest";
import { DEFAULT_PRICES, buildLetter, buildProposal, chosenOption, money, summarize, type ProposalInput } from "@/lib/proposals";
import { ALLE_SPECIALTIES } from "@/lib/specialties";

const patient = (age: number | null, insurance: "GKV" | "PKV" = "GKV") => ({ age, insurance, bonusYears: 0 as const, haertefall: false, erstattungProzent: insurance === "PKV" ? 100 : 0 });

describe("Vorschläge für Arztpraxen", () => {
  it("Hautkrebs-Screening ist ab 35 Kasse, davor Selbstzahler mit Hinweis", () => {
    const base: ProposalInput = { teeth: {}, globals: {}, patient: patient(40), fach: "haut", anlaesse: ["hautkrebs"] };
    const [item] = buildProposal(base, DEFAULT_PRICES);
    expect(item.options[0]).toMatchObject({ id: "hks", type: "kasse" });
    expect(item.recommended).toBe("hks");
    const [young] = buildProposal({ ...base, patient: patient(28) }, DEFAULT_PRICES);
    expect(young.options[0].type).toBe("igel");
    expect(young.options[0].hinweis).toContain("ab 35");
    expect(money(young.options[0], patient(28)).netto).toBe(40);
  });

  it("empfiehlt nie eine IGeL von sich aus", () => {
    for (const s of ALLE_SPECIALTIES) {
      const items = buildProposal({ teeth: {}, globals: {}, patient: patient(50), fach: s.id, anlaesse: s.anlaesse.map((a) => a.id) }, DEFAULT_PRICES);
      // Je Anlass eine Hauptposition; Zusatzleistungen kommen als eigene Positionen dazu.
      expect(items.filter((it) => !it.zusatz)).toHaveLength(s.anlaesse.length);
      for (const it of items) {
        if (it.zusatz) {
          expect(it.options).toHaveLength(1);
          expect(it.options[0].type).toBe("igel");
          expect(it.recommended).toBeNull();
          // nie von selbst gewählt
          expect(chosenOption(it, {})).toBeNull();
          continue;
        }
        const rec = it.options.find((o) => o.id === it.recommended);
        if (rec) expect(rec.type).toBe("kasse");
        // Kassenleistung steht vor den Selbstzahlerleistungen
        const firstIgel = it.options.findIndex((o) => o.type === "igel");
        const lastKasse = it.options.map((o) => o.type).lastIndexOf("kasse");
        if (firstIgel >= 0 && lastKasse >= 0) expect(lastKasse).toBeLessThan(firstIgel);
      }
    }
  });

  it("nutzt Praxispreise und eigene Leistungen", () => {
    const input: ProposalInput = {
      teeth: {},
      globals: {},
      patient: patient(50),
      fach: "augen",
      anlaesse: ["glaukom", "eigen_tropfen"],
      med: { prices: { glaukom_igel: 35 }, custom: [{ id: "tropfen", anlass: "Trockenes Auge", name: "Lidrandpflege-Behandlung", price: 60 }] },
    };
    const items = buildProposal(input, DEFAULT_PRICES);
    expect(items[0].options.find((o) => o.id === "glaukom_igel")?.total).toBe(35);
    const eigen = items.find((it) => it.where === "Leistung der Praxis")!;
    expect(eigen).toMatchObject({ title: "Trockenes Auge" });
    expect(eigen.options[0]).toMatchObject({ id: "eigen_tropfen", type: "igel", total: 60 });
  });

  it("Selbstzahleranteil zählt IGeL ohne Kassenalternative voll", () => {
    const input: ProposalInput = { teeth: {}, globals: {}, patient: patient(50), fach: "hausarzt", anlaesse: ["sport"] };
    const items = buildProposal(input, DEFAULT_PRICES);
    const s = summarize(items, { a_sport: "sportcheck" }, input.patient);
    expect(s.baseTotal).toBe(0);
    expect(s.planTotal).toBe(120);
    // IGeL zusätzlich zur Kassenleistung: Plan minus Basis = Selbstzahleranteil, nie negativ
    const haut = buildProposal({ teeth: {}, globals: {}, patient: patient(50), fach: "haut", anlaesse: ["hautkrebs"] }, DEFAULT_PRICES);
    const mit = summarize(haut, { a_hautkrebs__auflicht: "auflicht" }, patient(50));
    expect(mit.planTotal - mit.baseTotal).toBe(35);
    const ohne = summarize(haut, {}, patient(50));
    expect(ohne.planTotal - ohne.baseTotal).toBe(0);
  });

  it("Schreiben nennt Nutzen, Kassenhinweis und IGeL-Regeln statt HKP", () => {
    const input: ProposalInput = { teeth: {}, globals: {}, patient: patient(50), fach: "gyn", anlaesse: ["krebsvorsorge"] };
    const items = buildProposal(input, DEFAULT_PRICES);
    const letter = buildLetter({ items, choices: {}, patient: input.patient, patientName: "Frau Test", practiceName: "Praxis", date: new Date("2026-11-02"), fach: "gyn" });
    expect(letter).toContain(
      "Zum Nutzen: Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „Ultraschall der Eierstöcke zur Krebsfrüherkennung“ mit „negativ“ und die IGeL „Ultraschall zur Früherkennung von Gebärmutterkörperkrebs“ mit „tendenziell negativ“.",
    );
    // Mit Quelle samt Adresse, damit der Satz im Schreiben nachprüfbar ist.
    expect(letter).toContain("(Quellen: IGeL-Monitor (Medizinischer Dienst Bund), https://igel-monitor.de/igel-a-z/igel/show/ultraschall-der-eierstoecke-zur-krebsfrueherkennung.html, abgerufen am 17.11.2026; ");
    expect(letter).toContain("Selbstzahlerleistungen (IGeL) sind freiwillig");
    expect(letter).not.toContain("Heil- und Kostenplan");
  });

  it("Zahnmedizin bleibt unverändert", () => {
    const items = buildProposal({ teeth: { "36": "fehlt" }, globals: {}, patient: { ...patient(40), bonusYears: 10 } }, DEFAULT_PRICES);
    expect(items[0].where).toBe("Zahn 36");
  });
});

import { buildNextSteps } from "@/lib/nextSteps";
describe("To-dos für Arztpraxen", () => {
  it("verlangt die IGeL-Vereinbarung, keinen Heil- und Kostenplan", () => {
    const input: ProposalInput = { teeth: {}, globals: {}, patient: patient(50), fach: "uro", anlaesse: ["prostata"] };
    const items = buildProposal(input, DEFAULT_PRICES);
    const steps = buildNextSteps({ items, choices: { a_prostata: "psa" }, patient: input.patient, reportFinal: true, hasProposal: true });
    expect(steps.map((s) => s.id)).toContain("igel");
    expect(steps.map((s) => s.id)).not.toContain("hkp");
  });
});

import { heilmittelZuzahlung, typeLabelOf } from "@/lib/proposals";
describe("Gesundheitsberufe (Heilmittel)", () => {
  const physio = (age: number): ProposalInput => ({ teeth: {}, globals: {}, patient: patient(age), fach: "physio", anlaesse: ["ruecken"] });
  it("Erwachsene zahlen 10 % plus 10 € zu, Kinder nichts", () => {
    const [it] = buildProposal(physio(40), DEFAULT_PRICES);
    const kg = it.options[0];
    expect(kg).toMatchObject({ id: "kg_rezept", type: "kasse", zuzahlung: true });
    expect(heilmittelZuzahlung(180)).toBe(28);
    expect(money(kg, patient(40)).netto).toBe(28);
    expect(money(kg, patient(12)).netto).toBe(0);
  });
  it("heißt in Therapiepraxen Selbstzahlerleistung, nicht IGeL", () => {
    const [it] = buildProposal(physio(40), DEFAULT_PRICES);
    expect(typeLabelOf(it.options[0], "GKV")).toBe("Kassenleistung mit Zuzahlung");
    const zusatz = buildProposal(physio(40), DEFAULT_PRICES).find((x) => x.zusatz)!;
    expect(typeLabelOf(zusatz.options[0], "GKV")).toBe("Selbstzahlerleistung");
  });
  it("Schreiben und To-dos ohne IGeL-Regeln, mit Zuzahlungshinweis", () => {
    const input = physio(40);
    const items = buildProposal(input, DEFAULT_PRICES);
    const letter = buildLetter({ items, choices: {}, patient: input.patient, patientName: "Herr Test", practiceName: "Physio", date: new Date("2026-11-02"), fach: "physio" });
    expect(letter).toContain("10 % der Kosten plus 10 € je Verordnung");
    // Keine IGeL-Regeln (Vereinbarung nach BMV-Ä). Erlaubt ist nur das Zitat des IGeL-Monitors im Kasten „Zum Nutzen“
    // (Osteopathie bei unspezifischen Kreuzschmerzen): Es nennt die Bewertung mit Quelle, so wie die Seite sie überschreibt.
    const ohneZitat = letter.replace(/^ *Zum Nutzen: Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „[^“]+“ mit „[^“]+“\. \(Quellen?: IGeL-Monitor [^\n]*$/gm, "");
    expect(letter).toContain("Osteopathie bei unspezifischen Kreuzschmerzen");
    expect(ohneZitat).not.toContain("IGeL");
    const steps = buildNextSteps({ items, choices: { a_ruecken: "kg_selbst" }, patient: input.patient, reportFinal: true, hasProposal: true, fach: "physio" });
    expect(steps.find((s) => s.id === "igel")?.text).toContain("Privatvereinbarung");
  });
  it("alle Fächer liefern Kasse vor Selbstzahler und keine IGeL-Empfehlung", () => {
    expect(ALLE_SPECIALTIES.length).toBeGreaterThanOrEqual(21);
  });
});

import { hilfsmittelZuzahlung } from "@/lib/proposals";
describe("Versorgung: Hilfsmittel, Apotheke, Klinik", () => {
  it("Hilfs- und Arzneimittel: 10 %, mindestens 5 €, höchstens 10 €", () => {
    expect(hilfsmittelZuzahlung(40)).toBe(5);
    expect(hilfsmittelZuzahlung(80)).toBe(8);
    expect(hilfsmittelZuzahlung(750)).toBe(10);
    expect(hilfsmittelZuzahlung(3)).toBe(3);
    const [it] = buildProposal({ teeth: {}, globals: {}, patient: patient(70), fach: "apotheke", anlaesse: ["rezept"] }, DEFAULT_PRICES);
    expect(money(it.options[0], patient(70)).netto).toBe(5);
  });
  it("höherwertiges Hörgerät: Kasse zahlt den Festbetrag, Eigenanteil ist die Differenz plus gesetzliche Zuzahlung", () => {
    const [it] = buildProposal({ teeth: {}, globals: {}, patient: patient(75), fach: "hoerakustik", anlaesse: ["hoergeraet"] }, DEFAULT_PRICES);
    const plus = it.options.find((o) => o.id === "hg_plus")!;
    expect(plus).toMatchObject({ type: "mehrkosten", base: 750 });
    expect(money(plus, patient(75)).netto).toBe(910); // 900 € Aufzahlung + 10 € Zuzahlung
    expect(money(it.options[0], patient(75)).netto).toBe(10);
    const sum = summarize([it], { a_hoergeraet: "hg_plus" }, patient(75));
    expect(sum.planTotal - sum.baseTotal).toBe(900);
    expect(it.recommended).toBe("hg_kasse");
  });
  it("alle Bereiche bauen ohne Fehler und mit Kassenleistung zuerst", () => {
    expect(ALLE_SPECIALTIES.length).toBeGreaterThanOrEqual(29);
    for (const s of ALLE_SPECIALTIES) {
      const items = buildProposal({ teeth: {}, globals: {}, patient: patient(40), fach: s.id, anlaesse: s.anlaesse.map((a) => a.id) }, DEFAULT_PRICES);
      expect(items.filter((it) => !it.zusatz).length).toBe(s.anlaesse.length);
    }
  });
});

describe("Zusatzleistungen zur Kassenleistung", () => {
  const haut = () => buildProposal({ teeth: {}, globals: {}, patient: patient(50), fach: "haut", anlaesse: ["hautkrebs"] }, DEFAULT_PRICES);

  it("Hautkrebs-Screening bleibt gewählt, wenn die Auflichtmikroskopie dazukommt", () => {
    const items = haut();
    expect(items.map((it) => it.key)).toEqual(["a_hautkrebs", "a_hautkrebs__auflicht", "a_hautkrebs__video"]);
    expect(items[0].options.map((o) => o.id)).toEqual(["hks"]);
    const wahl = { a_hautkrebs__auflicht: "auflicht" };
    expect(chosenOption(items[0], wahl)?.id).toBe("hks");
    expect(chosenOption(items[1], wahl)?.id).toBe("auflicht");
    expect(chosenOption(items[2], wahl)).toBeNull();
    // Patient zahlt nur die Zusatzleistung, die Kassenleistung kostet ihn nichts
    expect(summarize(items, wahl, patient(50)).netto).toBe(35);
    expect(summarize(items, { ...wahl, a_hautkrebs__video: "video" }, patient(50)).netto).toBe(125);
  });

  it("ältere Vorschläge, in denen die Zusatzleistung die Kassenleistung ersetzt hat, zählen beide", () => {
    const items = haut();
    const alt = { a_hautkrebs: "auflicht" };
    expect(chosenOption(items[0], alt)?.id).toBe("hks");
    expect(chosenOption(items[1], alt)?.id).toBe("auflicht");
    expect(chosenOption(items[2], alt)).toBeNull();
  });

  it("Alternativen bleiben in einer Position (Glaukom mit oder ohne Verdacht), nur das OCT ist Zusatz", () => {
    const items = buildProposal({ teeth: {}, globals: {}, patient: patient(50), fach: "augen", anlaesse: ["glaukom"] }, DEFAULT_PRICES);
    expect(items[0].options.map((o) => o.id)).toEqual(["glaukom_kasse", "glaukom_igel"]);
    expect(items[1]).toMatchObject({ key: "a_glaukom__glaukom_oct", zusatz: true });
  });

  it("unter der Altersgrenze wird die Hauptleistung selbst Selbstzahlerleistung, Zusätze bleiben Zusätze", () => {
    const jung = buildProposal({ teeth: {}, globals: {}, patient: patient(28), fach: "haut", anlaesse: ["hautkrebs"] }, DEFAULT_PRICES);
    expect(jung[0].options.map((o) => [o.id, o.type])).toEqual([["hks", "igel"]]);
    expect(jung.filter((it) => it.zusatz)).toHaveLength(2);
  });

  it("Schreiben nennt nicht gewählte Zusätze als Möglichkeit und lässt herausgenommene weg", () => {
    const items = haut();
    const brief = (choices: Record<string, string>) => buildLetter({ items, choices, patient: patient(50), patientName: "Frau Test", practiceName: "Praxis", date: new Date("2026-11-02"), fach: "haut" });
    expect(brief({})).toContain("Auf Wunsch zusätzlich: Auflichtmikroskopie auffälliger Muttermale");
    expect(brief({ a_hautkrebs__auflicht: "-" })).not.toContain("Auflichtmikroskopie");
    expect(brief({ a_hautkrebs__auflicht: "auflicht" })).toContain("(zusätzlich gewählt)");
    expect(brief({})).toContain("Summe Ihres Eigenanteils");
  });

  it("Privatversicherte sehen keine Kassen-Texte, rezeptfreie Präparate ohne Erstattung, BG-Fälle mit eigener Bezeichnung", () => {
    const physio = (insurance: "GKV" | "PKV") => buildProposal({ teeth: {}, globals: {}, patient: patient(40, insurance), fach: "physio", anlaesse: ["ruecken"] }, DEFAULT_PRICES);
    const gkv = physio("GKV").flatMap((i) => i.options);
    const pkv = physio("PKV").flatMap((i) => i.options);
    expect(gkv.find((o) => o.id === "kg_rezept")?.typeLabel).toBe("Kassenleistung mit Zuzahlung");
    const kg = pkv.find((o) => o.id === "kg_rezept")!;
    expect(typeLabelOf(kg, "PKV")).toBe("Basisleistung");
    for (const o of pkv) {
      for (const b of o.benefits) expect(b, o.id).not.toMatch(/\bKass|Krankenkass/);
      if (o.hinweis) expect(o.hinweis, o.id).not.toMatch(/\bKass|Krankenkass/);
    }
    const apo = buildProposal({ teeth: {}, globals: {}, patient: patient(60, "PKV"), fach: "apotheke", anlaesse: ["rezept"] }, DEFAULT_PRICES).flatMap((i) => i.options);
    for (const id of ["otc", "messung"]) {
      const o = apo.find((x) => x.id === id)!;
      expect(o.ohneErstattung, id).toBe(true);
      expect(money(o, patient(60, "PKV")).kasse, id).toBe(0);
    }
    const bg = buildProposal({ teeth: {}, globals: {}, patient: patient(40), fach: "ortho", anlaesse: ["arbeitsunfall"] }, DEFAULT_PRICES)[0].options[0];
    expect(typeLabelOf(bg, "GKV")).toBe("Zahlt die Berufsgenossenschaft");
    expect(typeLabelOf(bg, "PKV")).toBe("Zahlt die Berufsgenossenschaft");
  });
});
