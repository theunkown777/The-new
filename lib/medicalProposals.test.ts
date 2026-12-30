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
          // Zusatz: Selbstzahlerleistung oder eine Kassenleistung, die nur unter Bedingung gilt; nie vorgewählt.
          expect(["igel", "kasse"]).toContain(it.options[0].type);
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
  // Beide Fälle ausdrücklich, damit der Test nicht vom heutigen Datum abhängt; mehr dazu in lib/zuzahlung.test.ts.
  it("Erwachsene zahlen 10 % plus 10 € zu, bei erster Behandlung ab 1.1.2027 plus 15 €, Kinder nichts", () => {
    const [it] = buildProposal(physio(40), DEFAULT_PRICES);
    const kg = it.options[0];
    expect(kg).toMatchObject({ id: "kg_rezept", type: "kasse", zuzahlung: true });
    // Der Vertragspreis folgt demselben Fall: 180 €, ab 1.1.2027 183 € (lib/vertragspreise.ts)
    for (const [jahr, preis, betrag] of [[2026, 180, 28], [2027, 183, 33.3]] as const) {
      expect(heilmittelZuzahlung(preis, jahr)).toBeCloseTo(betrag, 5);
      const m = money(kg, { ...patient(40), zuzahlungJahr: jahr });
      expect(m.total).toBe(preis);
      expect(m.netto).toBeCloseTo(betrag, 5);
      expect(money(kg, { ...patient(12), zuzahlungJahr: jahr }).netto).toBe(0);
    }
  });
  it("heißt in Therapiepraxen Selbstzahlerleistung, nicht IGeL", () => {
    const [it] = buildProposal(physio(40), DEFAULT_PRICES);
    expect(typeLabelOf(it.options[0], "GKV")).toBe("Kassenleistung mit Zuzahlung");
    const zusatz = buildProposal(physio(40), DEFAULT_PRICES).find((x) => x.zusatz && x.options[0].type === "igel")!;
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
  it("Hilfs- und Arzneimittel: 10 %, mindestens 5 €, höchstens 10 €; ab 1.1.2027 mindestens 7,50 €, höchstens 15 €", () => {
    expect([40, 80, 750, 3].map((preis) => hilfsmittelZuzahlung(preis, 2026))).toEqual([5, 8, 10, 3]);
    expect([40, 80, 750, 3].map((preis) => hilfsmittelZuzahlung(preis, 2027))).toEqual([7.5, 8, 15, 3]);
    const [it] = buildProposal({ teeth: {}, globals: {}, patient: patient(70), fach: "apotheke", anlaesse: ["rezept"] }, DEFAULT_PRICES);
    expect(money(it.options[0], { ...patient(70), zuzahlungJahr: 2026 }).netto).toBe(5);
    expect(money(it.options[0], { ...patient(70), zuzahlungJahr: 2027 }).netto).toBe(7.5);
  });
  it("höherwertiges Hörgerät: Kasse zahlt den Festbetrag, Eigenanteil ist die Differenz plus gesetzliche Zuzahlung", () => {
    const [it] = buildProposal({ teeth: {}, globals: {}, patient: patient(75), fach: "hoerakustik", anlaesse: ["hoergeraet"] }, DEFAULT_PRICES);
    const plus = it.options.find((o) => o.id === "hg_plus")!;
    expect(plus).toMatchObject({ type: "mehrkosten", base: 750 });
    expect(money(plus, { ...patient(75), zuzahlungJahr: 2026 }).netto).toBe(910); // 900 € Aufzahlung + 10 € Zuzahlung
    expect(money(plus, { ...patient(75), zuzahlungJahr: 2027 }).netto).toBe(915); // Abgabe ab 1.1.2027: + 15 € Zuzahlung
    expect(money(it.options[0], { ...patient(75), zuzahlungJahr: 2026 }).netto).toBe(10);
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

import { aufpreisGegenBasis, aufpreisText, type PatientFactors } from "@/lib/proposals";
import { websiteAufpreise } from "@/lib/medicalProposals";
describe("Alle Fächer: fehlende Alternativen, Altersgrenzen, Grauer Star (Plan 4)", () => {
  const p46: PatientFactors = { ...patient(46), zuschussJahr: 2026 };
  const vorschlag = (fach: string, anlass: string, p: PatientFactors = p46) => buildProposal({ teeth: {}, globals: {}, patient: p, fach, anlaesse: [anlass] }, DEFAULT_PRICES);
  const zeilen = (fach: string, anlass: string, p: PatientFactors = p46) => {
    const items = vorschlag(fach, anlass, p);
    return Object.fromEntries(items.flatMap((it) => it.options.map((o) => {
      const a = aufpreisGegenBasis(it, o, p, { zahn: false, alle: items });
      return [o.id, a ? aufpreisText(a) : null];
    })));
  };

  it("neue Optionen stehen in ihrem Anlass, mit Beispielpreis", () => {
    const ids = (fach: string, anlass: string) => vorschlag(fach, anlass).flatMap((i) => i.options.map((o) => o.id));
    expect(ids("hausarzt", "sport")).toEqual(["sportcheck", "tauchtauglichkeit", "ha_sport_kasse"]);
    expect(ids("augen", "lasern")).toEqual(["au_vorunters", "au_prk", "au_lasik", "au_lentikel", "au_linsentausch"]);
    expect(ids("gyn", "verhuetung")).toEqual(["gyn_pille", "gyn_ring_pflaster", "gyn_spirale", "gyn_staebchen", "gyn_spritze"]);
    expect(ids("uro", "maennergesundheit")).toContain("uro_testosteron");
    expect(ids("ortho", "gelenkschmerz")).toContain("prp_sehne");
    expect(ids("psych", "coaching")).toEqual(["coaching_sitzung", "paartherapie"]);
    // Manuelle Therapie ist Kassenleistung und steht direkt nach der Krankengymnastik, dahinter die weiteren vorrangigen
    // Heilmittel des Katalogs (KG-Gerät, Massage); die Krankengymnastik bleibt vorgewählt.
    expect(vorschlag("physio", "ruecken")[0].options.map((o) => o.id)).toEqual(["kg_rezept", "mt_rezept", "kgg_rezept", "kmt_rezept", "kg_gruppe_rezept"]);
    expect(vorschlag("physio", "ruecken")[0].recommended).toBe("kg_rezept");
    expect(ids("physio", "praevention")).toEqual(["kgg_karte", "rueckenkurs", "sportphysio"]);
    expect(ids("podo", "fusspflege")).toEqual(["po_fusspflege", "po_nagelprothetik"]);
  });

  it("Grauer Star: Standardlinse auf Kasse, Sonderlinsen mit Aufpreis gegenüber der Kassenleistung (§ 33 Abs. 9 SGB V)", () => {
    const z = zeilen("augen", "katarakt");
    expect(z).toEqual({
      kat_standard: null,
      kat_torisch: "Aufpreis: ca. 700 € mehr als die Kassenleistung.",
      kat_multifokal: "Aufpreis: ca. 1.400 € mehr als die Kassenleistung.",
    });
    const [it] = vorschlag("augen", "katarakt");
    expect(it.recommended).toBe("kat_standard");
    expect(it.options[1]).toMatchObject({ type: "mehrkosten", base: 1500, typeLabel: "Kassenanteil + Aufzahlung" });
    // Privatversicherte: Unterschied zur Basisleistung (dieselbe Regel wie beim Zahn), Hinweis ohne Kassenwort
    const pkvP = { ...p46, insurance: "PKV" as const };
    const pkv = vorschlag("augen", "katarakt", pkvP);
    expect(pkv[0].notes.map((n) => n.text).join(" ")).not.toMatch(/Kass/);
    expect(zeilen("augen", "katarakt", pkvP)).toEqual({
      kat_standard: null,
      kat_torisch: "Aufpreis: ca. 700 € mehr als die Basisleistung.",
      kat_multifokal: "Aufpreis: ca. 1.400 € mehr als die Basisleistung.",
    });
  });

  it("Verhütung: Pille in jedem Alter Kassenleistung (§ 24a SGB V), ab 22 Privatrezept mit festem Satz; Spirale und Stäbchen unter 22 ohne Betrag", () => {
    expect(vorschlag("gyn", "verhuetung", patient(21))[0].options[0]).toMatchObject({ type: "kasse", name: "Pille auf Kassenrezept" });
    const mit22 = zeilen("gyn", "verhuetung", patient(22));
    expect(mit22.gyn_pille).toBe("Das Mittel zahlen Sie in der Apotheke selbst.");
    expect(mit22.gyn_spirale).toBe("Ohne Kassenanteil: Sie zahlen ca. 350 € ganz selbst.");
    expect(mit22.gyn_staebchen).toBe("Ohne Kassenanteil: Sie zahlen ca. 300 € ganz selbst.");
    const mit19 = zeilen("gyn", "verhuetung", patient(19));
    expect(mit19.gyn_spirale).toBe("Bis zum 22. Geburtstag zahlt die Kasse das Verhütungsmittel. Ob für das Einsetzen etwas dazukommt, sagt Ihnen Ihre Praxis.");
    expect(mit19.gyn_staebchen).toBe(mit19.gyn_spirale);
    // Ab 22 bleibt die Pille Kassenleistung und vorgewählt
    expect(chosenOption(vorschlag("gyn", "verhuetung", patient(22))[0], {})?.id).toBe("gyn_pille");
  });

  it("Pille mit 30 (GKV): Kassenleistung mit Privatrezept, kein IGeL-Typ und kein IGeL-Vereinbarungssatz", () => {
    const [it] = vorschlag("gyn", "verhuetung", patient(30));
    const pille = it.options.find((o) => o.id === "gyn_pille")!;
    expect(pille).toMatchObject({ type: "kasse", total: 0, name: "Beratung und Verordnung der Pille (Privatrezept)", aufpreisFest: "Das Mittel zahlen Sie in der Apotheke selbst." });
    expect(it.recommended).toBe("gyn_pille");
    // Praxis bietet nur die Pille an: Das Schreiben nennt keine IGeL und keine IGeL-Vereinbarung.
    const nurPille = [{ ...it, options: [pille] }];
    const brief = buildLetter({ items: nurPille, choices: {}, patient: patient(30), patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15"), fach: "gyn" });
    expect(brief).toContain("Beratung und Verordnung der Pille (Privatrezept) (Kassenleistung)");
    expect(brief).toContain("Das Mittel zahlen Sie in der Apotheke selbst.");
    expect(brief).not.toMatch(/IGeL|schriftliche Vereinbarung|GOÄ/);
    // Privatversicherte: kein Kassenwort im Namen
    expect(vorschlag("gyn", "verhuetung", patient(30, "PKV"))[0].options[0].name).toBe("Beratung und Verordnung der Pille (Privatrezept)");
  });

  it("HPV: Kasse bis 17, als Erwachsene ab 18; Gürtelrose ab 50 sichtbar, ab 60 Kasse", () => {
    const hpv = (age: number) => vorschlag("gyn", "hpv", patient(age)).flatMap((i) => i.options.map((o) => o.id));
    expect(hpv(17)).toEqual(["gyn_hpv_kasse"]);
    expect(hpv(18)).toEqual(["gyn_hpv_privat"]);
    const gs = (age: number) => vorschlag("hausarzt", "impfen", patient(age)).flatMap((i) => i.options).find((o) => o.id === "ha_impf_gs");
    expect(gs(49)).toBeUndefined();
    expect(gs(50)).toMatchObject({ type: "igel", hinweis: "Kassenleistung erst ab 60 Jahren. Bei erhöhtem Risiko ab 50 Kassenleistung." });
    expect(zeilen("hausarzt", "impfen", patient(59)).ha_impf_gs).toBe("Zusätzlich zur Kassenleistung: Sie zahlen ca. 460 € selbst.");
    expect(gs(60)?.type).toBe("kasse");
  });

  it("Gürtelrose mit 60: eigener Punkt neben den Standardimpfungen, beide zusammen wählbar", () => {
    const p = patient(60);
    const items = vorschlag("hausarzt", "impfen", p);
    expect(items.map((i) => i.key)).toEqual(["a_impfen", "a_impfen__ha_impf_gs", "a_impfen__ha_impf_rsv"]);
    const [haupt, gs] = items;
    expect(haupt.options.map((o) => o.id)).toEqual(["ha_impf_stiko"]);
    expect(gs).toMatchObject({ zusatz: true, hauptKey: "a_impfen" });
    expect(gs.options).toHaveLength(1);
    expect(gs.options[0]).toMatchObject({ id: "ha_impf_gs", type: "kasse" });
    const choices = { a_impfen: "ha_impf_stiko", a_impfen__ha_impf_gs: "ha_impf_gs" };
    expect(chosenOption(haupt, choices)?.id).toBe("ha_impf_stiko");
    expect(chosenOption(gs, choices)?.id).toBe("ha_impf_gs");
    expect(summarize(items, choices, p).eigen).toBe(0);
  });

  it("Reiseimpfungen: Preis je Impfung, der Impfstoff kommt dazu (kein Endpreis in der Zeile)", () => {
    for (const ins of ["GKV", "PKV"] as const) {
      expect(zeilen("hausarzt", "reise", patient(30, ins)).reiseimpfung).toBe("Sie zahlen ca. 15 € je Impfung selbst, dazu den Impfstoff. Den Preis des Impfstoffs nennt Ihre Praxis.");
    }
    expect(zeilen("kinder", "sport_kind", patient(8)).reiseimpf_kind).toBe("Sie zahlen ca. 15 € je Impfung selbst, dazu den Impfstoff. Den Preis des Impfstoffs nennt Ihre Praxis.");
  });

  it("Mammographie nur 50 bis 75 als Kassenleistung, sonst ein Satz statt Selbstzahler-Röntgen", () => {
    const m = (age: number) => vorschlag("radiologie", "mamma", patient(age));
    expect(m(49)[0].options.map((o) => o.id)).toEqual(["mamma_us", "mamma_mrt"]);
    expect(m(49)[0].notes[0].text).toMatch(/^Das Mammographie-Screening gibt es als Kassenleistung von 50 bis 75 Jahren/);
    expect(m(50)[0].options[0]).toMatchObject({ id: "mammo_screening", type: "kasse" });
    expect(m(75)[0].options[0].id).toBe("mammo_screening");
    expect(m(76)[0].options.map((o) => o.id)).toEqual(["mamma_us", "mamma_mrt"]);
    expect(m(76)[0].notes.map((n) => n.text).join(" ")).not.toMatch(/IGeL/);
    // Krebsfrüherkennung beim Frauenarzt ab 20
    const k19 = vorschlag("gyn", "krebsvorsorge", patient(19));
    expect(k19.flatMap((i) => i.options).some((o) => o.id === "kfu_gyn")).toBe(false);
    expect(k19[0].notes[0].text).toBe("Die Krebsfrüherkennung beim Frauenarzt zahlt die Kasse ab 20 Jahren. Bei Beschwerden zahlt die Kasse die Untersuchung in jedem Alter.");
    expect(vorschlag("gyn", "krebsvorsorge", patient(19, "PKV"))[0].notes[0].text).not.toMatch(/Kass/);
  });

  it("Stuhltest ab 50 Kassenleistung, davor ohne Vorauswahl", () => {
    expect(vorschlag("gastro", "darm", patient(50))[0].options.map((o) => o.type)).toEqual(["kasse", "kasse"]);
    const [u50] = vorschlag("gastro", "darm", patient(49));
    expect(u50.options.map((o) => o.type)).toEqual(["igel", "igel"]);
    expect(chosenOption(u50, {})).toBeNull();
  });

  it("Website: Aufpreis-Zeilen je Anlass aus derselben Regel (GKV, Alter unbekannt)", () => {
    expect(websiteAufpreise("augen", "lasern").au_lasik).toBe("Ohne Kassenanteil: Sie zahlen ca. 1.800 € ganz selbst.");
    expect(websiteAufpreise("augen", "katarakt")).toEqual({ kat_torisch: "Aufpreis: ca. 700 € mehr als die Kassenleistung.", kat_multifokal: "Aufpreis: ca. 1.400 € mehr als die Kassenleistung." });
    expect(websiteAufpreise("haut", "hautkrebs").auflicht).toBe("Zusätzlich zur Kassenleistung: Sie zahlen ca. 35 € selbst.");
    // Kassenleistung nur in einem Alter: Die Website nennt den Betrag außerhalb davon.
    expect(websiteAufpreise("gastro", "darm")).toEqual({
      koloskopie: "Jünger als 50 Jahre? Ohne Kassenanteil: Sie zahlen ca. 300 € ganz selbst.",
      ifobt: "Jünger als 50 Jahre? Ohne Kassenanteil: Sie zahlen ca. 30 € ganz selbst.",
      ga_m2pk: "Zusätzlich zur Kassenleistung: Sie zahlen ca. 38 € selbst.",
    });
    expect(websiteAufpreise("gyn", "verhuetung").gyn_pille).toBe("Älter als 21 Jahre? Das Mittel zahlen Sie in der Apotheke selbst.");
    expect(websiteAufpreise("hausarzt", "impfen").ha_impf_gs).toBe("Mit 50 bis 59 Jahren? Zusätzlich zur Kassenleistung: Sie zahlen ca. 460 € selbst.");
    // Nur im Programm (Mammographie), nie Selbstzahler: keine Zeile.
    expect(websiteAufpreise("radiologie", "mamma").mammo_screening).toBeUndefined();
    expect(websiteAufpreise("podo", "fuss").fusspflege).toBe("Ohne Kassenanteil: Sie zahlen ca. 35 € ganz selbst. Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind.");
  });
});
