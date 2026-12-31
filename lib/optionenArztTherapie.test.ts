// Weitere Optionen in Arzt- und Therapiepraxen (Prüfung audit.json, Gruppen „arzt“ und „therapie_rest“): jede neue Option
// mit Typ und Beispielpreis, die Kassen- bzw. Basisleistung bleibt zuerst und vorgewählt, Kassenleistungen unter Bedingung
// sind Zusätze ohne Vorwahl. Dazu die zwei Techniken: Option ohne Betrag (ohneBetrag) und Zusatz-Heilmittel auf derselben
// Verordnung ohne zweite Pauschale (zuzahlung "heilmittelZusatz").
import { describe, expect, it } from "vitest";
import {
  aufpreisGegenBasis,
  aufpreisText,
  buildProposal,
  chosenOption,
  DEFAULT_PRICES,
  heilmittelZuzahlung,
  kasseZuerst,
  money,
  summarize,
  typeLabelOf,
  zuzahlungBetrag,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
} from "@/lib/proposals";
import { specialty, type MedOption } from "@/lib/specialties";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PatientProposalView } from "@/components/PatientProposalView";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";
import { kostenuebersicht } from "@/lib/kostenuebersicht";

// Fester Fall (erste Behandlung bis 31.12.2026), damit Preise und Zuzahlung nicht vom heutigen Datum abhängen. Den Fall ab
// 1.1.2027 prüfen lib/vertragspreise.test.ts und lib/zuzahlung.test.ts.
const patient = (age: number | null, insurance: "GKV" | "PKV" = "GKV"): PatientFactors => ({ age, insurance, bonusYears: 0, haertefall: false, erstattungProzent: 0, zuzahlungJahr: 2026 });
const vorschlag = (fach: string, anlass: string, p: PatientFactors = patient(40), prices?: Record<string, number>): ProposalItem[] =>
  buildProposal({ teeth: {}, globals: {}, patient: p, fach, anlaesse: [anlass], ...(prices ? { med: { prices } } : {}) } as ProposalInput, DEFAULT_PRICES).map(kasseZuerst);
const option = (fach: string, anlass: string, id: string): MedOption => specialty(fach)!.anlaesse.find((a) => a.id === anlass)!.options.find((o) => o.id === id)!;

/** [Fach, Anlass, Option, Typ, Beispielpreis, Zusatz, Basis des Punkts (vorgewählt) oder null, Alter des Beispielpatienten] */
const NEU: [string, string, string, "kasse" | "igel", number, boolean, string | null, number][] = [
  ["augen", "fuehrerschein", "sehtest_fs_cd", "igel", 69, false, null, 40],
  ["ortho", "osteoporose", "or_osteo_labor", "kasse", 0, true, "dxa_kasse", 60],
  ["ortho", "osteoporose", "or_osteo_dmp", "kasse", 0, true, "dxa_kasse", 60],
  ["ortho", "osteoporose", "or_osteo_rehasport", "kasse", 0, true, "dxa_kasse", 60],
  ["ortho", "arbeitsunfall", "or_bg_eap", "kasse", 0, true, "or_bg", 40],
  ["kinder", "impfen_kind", "ki_rsv", "kasse", 0, true, "ki_impf", 0],
  ["kardio", "sportkardio", "ka_sport_basis", "igel", 95, false, null, 40],
  ["kardio", "sportkardio", "ka_sport_kasse", "kasse", 0, true, null, 40],
  ["hausarzt", "chroniker", "ha_regelversorgung", "kasse", 0, false, "ha_dmp", 40],
  ["hausarzt", "chroniker", "ha_diga", "kasse", 0, true, "ha_dmp", 40],
  ["pneumo", "rauchstopp", "rauchstopp_medikament", "kasse", 0, true, null, 40],
  ["pneumo", "rauchstopp", "rauchstopp_diga", "kasse", 0, true, null, 40],
  ["endo", "ernaehrung", "ernaehrung_dmp_schulung", "kasse", 0, true, null, 40],
  ["psych", "therapieplatz", "akutbehandlung", "kasse", 0, false, "richtlinie", 40],
  ["physio", "lymph", "ph_mld_kompr", "kasse", 23, true, "ph_mld", 40],
  ["physio", "ruecken", "kgg_rezept", "kasse", 335, false, "kg_rezept", 40],
  ["physio", "ruecken", "kmt_rezept", "kasse", 130, false, "kg_rezept", 40],
  ["physio", "ruecken", "waerme_rezept", "kasse", 97, true, "kg_rezept", 40],
  ["ergo", "ergo_hausbesuch", "er_hb_beratung", "kasse", 187, true, "er_hb", 40],
  ["ergo", "ergo_behandlung", "ergo_video", "kasse", 0, true, "ergo_rezept", 40],
  ["ergo", "ergo_behandlung", "ergo_sensomotorisch", "kasse", 790, false, "ergo_rezept", 40],
  ["ergo", "ergo_behandlung", "ergo_hirnleistung", "kasse", 593, false, "ergo_rezept", 40],
  ["ergo", "ergo_behandlung", "ergo_psychisch", "kasse", 988, false, "ergo_rezept", 40],
  ["logo", "logo_schlucken", "lo_schluck_hb", "kasse", 23, true, "lo_schluck", 40],
  ["logo", "logo_stimme_beruf", "lo_stimme_kasse", "kasse", 761, true, null, 40],
  ["logo", "sprache", "logo_video", "kasse", 0, true, "logo_rezept", 40],
  ["logo", "sprache", "logo_45", "kasse", 761, false, "logo_rezept", 40],
  ["logo", "sprache", "logo_60", "kasse", 951, false, "logo_rezept", 40],
  ["podo", "fuss", "podo_hb", "kasse", 26, true, "podo_rezept", 40],
  ["podo", "fuss", "podo_gross", "kasse", 333, false, "podo_rezept", 40],
];

/**
 * Leistungen nur der gesetzlichen Kasse (nurGkv): DMP (§ 137f SGB V), Akutbehandlung (Psychotherapie-Richtlinie),
 * Rauchstopp-Arzneimittel (§ 34 Abs. 2 SGB V), DiGA (§ 33a SGB V), Rehasport mit Zustimmung der Kasse, Videotherapie
 * (Heilmittel-Verträge § 125 SGB V), Folgeuntersuchung auf Kasse nach dem Sport-Check. Privatversicherte sehen sie nicht.
 */
const NUR_GKV = new Set(["or_osteo_dmp", "or_osteo_rehasport", "ka_sport_kasse", "ha_diga", "rauchstopp_medikament", "rauchstopp_diga", "ernaehrung_dmp_schulung", "akutbehandlung", "ergo_video", "logo_video"]);

describe("neue Optionen in Arzt- und Therapiepraxen", () => {
  it.each(NEU)("%s/%s: %s (%s, %d €)", (fach, anlass, id, typ, preis, zusatz, basis, alter) => {
    for (const insurance of ["GKV", "PKV"] as const) {
      const items = vorschlag(fach, anlass, patient(alter, insurance));
      const haupt = items.find((i) => !i.zusatz)!;
      if (insurance === "PKV" && NUR_GKV.has(id)) {
        // Nur in der gesetzlichen Kasse: bei Privatversicherten keine Karte und keine Zusatz-Position.
        expect(items.flatMap((i) => i.options.map((o) => o.id)), id).not.toContain(id);
        expect(haupt.recommended).toBe(basis);
        continue;
      }
      const punkt = items.find((i) => i.options.some((o) => o.id === id))!;
      expect(punkt, `${id} ${insurance}`).toBeDefined();
      const o = punkt.options.find((x) => x.id === id)!;
      expect(o.type).toBe(typ);
      expect(o.total).toBe(preis);
      if (zusatz) {
        // Eigene Position zum Ankreuzen: nie von selbst gewählt, die Hauptleistung bleibt gewählt.
        expect(punkt.zusatz).toBe(true);
        expect(punkt.hauptKey).toBe(haupt.key);
        expect(punkt.recommended).toBeNull();
        expect(chosenOption(punkt, {})).toBeNull();
      } else expect(punkt).toBe(haupt);
      // Die Kassen- bzw. Basisleistung bleibt an Position 0 und vorgewählt; ohne Basis ist nichts vorgewählt.
      expect(haupt.recommended).toBe(basis);
      expect(chosenOption(haupt, {})?.id ?? null).toBe(basis);
      if (basis) expect(haupt.options[0].id).toBe(basis);
    }
  });

  it("Kassenleistungen unter Bedingung sind Zusätze: Sport-Check, Stimmtherapie, DMP, Rauchstopp", () => {
    for (const [fach, anlass, id] of [
      ["kardio", "sportkardio", "ka_sport_kasse"],
      ["logo", "logo_stimme_beruf", "lo_stimme_kasse"],
      ["ortho", "osteoporose", "or_osteo_dmp"],
      ["endo", "ernaehrung", "ernaehrung_dmp_schulung"],
      ["pneumo", "rauchstopp", "rauchstopp_medikament"],
    ] as const)
      expect(option(fach, anlass, id).zusatz, id).toBe(true);
    // Ohne Wahl zählt beim Sport-Check und beim Stimmtraining nichts: keine Kassenleistung still vorgewählt.
    for (const [fach, anlass] of [["kardio", "sportkardio"], ["logo", "logo_stimme_beruf"], ["pneumo", "rauchstopp"]] as const) {
      const items = vorschlag(fach, anlass);
      expect(items.map((i) => chosenOption(i, {}))).toEqual(items.map(() => null));
      expect(summarize(items, {}, patient(40)).eigen).toBe(0);
    }
  });

  it("gestrichene Varianten fehlen (Vasektomie auf Kasse, U10 über Vertrag der Kasse)", () => {
    const ids = (fach: string) => specialty(fach)!.anlaesse.flatMap((a) => a.options.map((o) => o.id));
    expect(ids("uro")).not.toContain("uro_vasek_kasse");
    expect(ids("kinder")).not.toContain("ki_u10_vertrag");
  });

  it("Altersgrenzen: DMP Osteoporose ab 50, RSV-Antikörper bis zum zweiten Geburtstag sichtbar", () => {
    const ids = (fach: string, anlass: string, age: number) => vorschlag(fach, anlass, patient(age)).flatMap((i) => i.options.map((o) => o.id));
    expect(ids("ortho", "osteoporose", 49)).not.toContain("or_osteo_dmp");
    expect(ids("ortho", "osteoporose", 50)).toContain("or_osteo_dmp");
    expect(ids("kinder", "impfen_kind", 1)).toContain("ki_rsv");
    expect(ids("kinder", "impfen_kind", 2)).not.toContain("ki_rsv");
  });

  it("neutraler Satz an der Karte (einordnung) kommt an, auch bei Privatversicherten", () => {
    const o = vorschlag("psych", "therapieplatz", patient(40))[0].options.find((x) => x.id === "akutbehandlung")!;
    expect(o.einordnung).toBe("Bei einer akuten psychischen Krise, nach der Sprechstunde. Die Termine werden auf eine spätere Kurz- oder Langzeittherapie angerechnet.");
    // Privatversicherte: die einordnung einer Karte ohne Kassenwort kommt an (Kompressionsverband zur Lymphdrainage)
    const kompr = vorschlag("physio", "lymph", patient(40, "PKV")).find((i) => i.zusatz)!.options[0];
    expect(kompr.einordnung).toBe("Nur zusammen mit der Lymphdrainage und nur, wenn der Verband mit verordnet ist.");
    const video = vorschlag("ergo", "ergo_behandlung").find((i) => i.options[0].id === "ergo_video")!.options[0];
    expect(video.einordnung).toBe("Nicht für Wärme- oder Kälteanwendungen, Schienen und verordnete Hausbesuche.");
  });

  it("keine verbotenen Wörter in den Texten der neuen Optionen", () => {
    const VERBOTEN = /besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i;
    for (const [fach, anlass, id] of [...NEU, ["augen", "fuehrerschein", "au_fs_gutachten"] as const]) {
      const o = option(fach, anlass, id);
      for (const t of [o.name, ...o.benefits, o.kasseWenn, o.einordnung, o.ohneBetrag, o.ohneBetragPkv].filter(Boolean)) expect(t, `${id}: ${t}`).not.toMatch(VERBOTEN);
    }
  });
});

describe("Option ohne belegbaren Beispielbetrag (Augen: Untersuchung nach nicht bestandenem Sehtest)", () => {
  const o = option("augen", "fuehrerschein", "au_fs_gutachten");

  it("ohne Preis der Praxis: keine Karte, ein Satz am Punkt, nichts in der Summe", () => {
    expect(o.price).toBe(0);
    for (const insurance of ["GKV", "PKV"] as const) {
      const items = vorschlag("augen", "fuehrerschein", patient(40, insurance));
      expect(items.flatMap((i) => i.options.map((x) => x.id))).toEqual(["sehtest_fs", "sehtest_fs_cd"]);
      const satz = items[0].notes.find((n) => n.text.includes("Untersuchung beim Augenarzt erforderlich"))!;
      expect(satz.kind).toBe("info");
      expect(satz.text).toContain("Ihre Praxis nennt den Preis einzeln, deshalb steht hier kein Betrag.");
      // Privatversicherte lesen kein Kassenwort, aber denselben Sachverhalt.
      if (insurance === "PKV") expect(satz.text).not.toMatch(/Kass/);
      else expect(satz.text).toContain("zahlt die Kasse nicht");
      expect(items[0].recommended).toBeNull();
      expect(summarize(items, {}, patient(40, insurance)).eigen).toBe(0);
    }
  });

  it("mit Preis der Praxis: wählbare Karte mit Aufpreis-Zeile, zählt in die Summe, kein Satz mehr", () => {
    const p = patient(40);
    const items = vorschlag("augen", "fuehrerschein", p, { au_fs_gutachten: 120 });
    const it0 = items[0];
    const karte = it0.options.find((x) => x.id === "au_fs_gutachten")!;
    expect(karte).toMatchObject({ type: "igel", total: 120 });
    expect(karte.hinweis).toBe("Die Untersuchung und die Bescheinigung für die Führerscheinstelle zahlt die Kasse nicht. Den Preis nennt Ihre Praxis nach dem Umfang der Untersuchung.");
    expect(it0.notes.some((n) => n.text.includes("Untersuchung beim Augenarzt erforderlich"))).toBe(false);
    expect(it0.recommended).toBeNull();
    expect(aufpreisText(aufpreisGegenBasis(it0, karte, p, { zahn: false, alle: items })!)).toBe("Ohne Kassenanteil: Sie zahlen ca. 120 € ganz selbst.");
    expect(summarize(items, { [it0.key]: "au_fs_gutachten" }, p).eigen).toBe(120);
  });

  it("Lkw- und Busführerschein: Selbstzahler mit dem Satz zu den anderen Stellen", () => {
    const karte = vorschlag("augen", "fuehrerschein")[0].options.find((x) => x.id === "sehtest_fs_cd")!;
    expect(karte.hinweis).toContain("Augenoptiker (nach § 67 Abs. 4 Fahrerlaubnis-Verordnung)");
    expect(money(karte, patient(40)).eigen).toBe(69);
  });
});

describe("Zusatz-Heilmittel auf derselben Verordnung: die Pauschale je Verordnung zählt nur einmal", () => {
  const vor2027 = new Date("2026-12-16T12:00:00Z");
  const ab2027 = new Date("2027-01-02T12:00:00Z");

  it("zuzahlungBetrag: 10 % ohne Pauschale, vor und ab 2027", () => {
    expect(zuzahlungBetrag("heilmittelZusatz", 23, vor2027)).toBeCloseTo(2.3, 10);
    expect(zuzahlungBetrag("heilmittelZusatz", 23, ab2027)).toBeCloseTo(2.3, 10);
    expect(zuzahlungBetrag("heilmittel", 23, vor2027)).toBeCloseTo(12.3, 10);
    expect(zuzahlungBetrag("heilmittel", 23, ab2027)).toBeCloseTo(17.3, 10);
    expect(zuzahlungBetrag("heilmittelZusatz", 0)).toBe(0);
  });

  it("Lymphdrainage mit Kompressionsverband: eine Pauschale, Kinder zahlen nichts", () => {
    const p = patient(40);
    // Mit Preis der Praxis für die Lymphdrainage (sonst 0 €, dann zählt nur der Verband).
    const items = vorschlag("physio", "lymph", p, { ph_mld: 100 });
    const kompr = items.find((i) => i.zusatz)!;
    expect(kompr.options[0]).toMatchObject({ id: "ph_mld_kompr", zuzahlung: "heilmittelZusatz" });
    expect(typeLabelOf(kompr.options[0], "GKV")).toBe("Kassenleistung mit Zuzahlung");
    expect(money(kompr.options[0], p).eigen).toBeCloseTo(2.3, 10);
    const beide = summarize(items, { [kompr.key]: "ph_mld_kompr" }, p);
    expect(beide.eigen).toBeCloseTo(heilmittelZuzahlung(100, 2026) + 2.3, 10);
    expect(summarize(items, { [kompr.key]: "ph_mld_kompr" }, patient(12)).eigen).toBe(0);
  });

  it("Krankengymnastik mit Wärme: 28 € + 9,70 €, nicht 28 € + 19,70 € (erste Behandlung bis 31.12.2026)", () => {
    const p = patient(40);
    const items = vorschlag("physio", "ruecken", p);
    const waerme = items.find((i) => i.options[0]?.id === "waerme_rezept")!;
    expect(summarize(items, {}, p).eigen).toBeCloseTo(28, 10);
    expect(summarize(items, { [waerme.key]: "waerme_rezept" }, p).eigen).toBeCloseTo(28 + 9.7, 10);
    // Kassenleistung: keine Aufpreis-Zeile, die Karte nennt die Zuzahlung als Eigenanteil.
    expect(aufpreisGegenBasis(waerme, waerme.options[0], p, { zahn: false, alle: items })).toBeNull();
  });

  it("Hausbesuche (Logopädie, Podologie) und Beratung zu Hause (Ergotherapie) ohne zweite Pauschale", () => {
    const p = patient(40);
    for (const [fach, anlass, id, preis] of [
      ["logo", "logo_schlucken", "lo_schluck_hb", 23],
      ["podo", "fuss", "podo_hb", 26],
      ["ergo", "ergo_hausbesuch", "er_hb_beratung", 187],
    ] as const) {
      const o = vorschlag(fach, anlass, p).find((i) => i.options[0]?.id === id)!.options[0];
      expect(o.zuzahlung, id).toBe("heilmittelZusatz");
      expect(money(o, p).eigen, id).toBeCloseTo(preis * 0.1, 10);
    }
  });

  it("Video-Einheiten: kein zusätzlicher Betrag, Hinweis auf die gesetzliche Zuzahlung der Verordnung", () => {
    for (const [fach, anlass, id] of [["logo", "sprache", "logo_video"], ["ergo", "ergo_behandlung", "ergo_video"]] as const) {
      const o = vorschlag(fach, anlass).find((i) => i.options[0]?.id === id)!.options[0];
      expect(o).toMatchObject({ type: "kasse", total: 0, zuzahlung: "heilmittelZusatz" });
      expect(money(o, patient(40)).eigen).toBe(0);
    }
  });

  it("Stimmtherapie hat eine eigene Verordnung: volle Zuzahlung mit Pauschale", () => {
    const o = vorschlag("logo", "logo_stimme_beruf").find((i) => i.zusatz)!.options[0];
    expect(o).toMatchObject({ id: "lo_stimme_kasse", zuzahlung: true, total: 761 });
    expect(money(o, patient(40)).eigen).toBeCloseTo(heilmittelZuzahlung(761, 2026), 10);
  });
});

describe("Privatversicherte: keine gesetzliche Zuzahlung, keine Leistungen nur der gesetzlichen Kasse", () => {
  const ansicht = (items: ProposalItem[], p: PatientFactors) =>
    renderToStaticMarkup(
      createElement(PatientProposalView, {
        token: "t",
        practiceName: "Praxis Beispiel",
        firstName: "Zofia",
        items: items.filter((i) => i.options.length > 0),
        patient: p,
        initialChoices: {},
        empfehlung: {},
        alreadyResponded: null,
        showJahresvergleich: false,
        tageBisStichtag: 16,
        expiresAt: "2027-01-15T10:00:00Z",
        installments: DEFAULT_INSTALLMENTS,
        lang: "de",
        dental: false,
      }),
    );

  it("Rauchstopp und Ergotherapie: bei PKV keine Zuzahlung an den Optionen und kein Wort „Zuzahlung“ in der Ansicht", () => {
    const pkv = patient(40, "PKV");
    for (const [fach, anlass] of [["pneumo", "rauchstopp"], ["ergo", "ergo_behandlung"], ["logo", "sprache"], ["physio", "lymph"]] as const) {
      const items = vorschlag(fach, anlass, pkv);
      for (const o of items.flatMap((i) => i.options)) expect(o.zuzahlung, `${fach} ${o.id}`).toBeUndefined();
      const html = ansicht(items, pkv);
      expect(html, `${fach}/${anlass}`).not.toMatch(/Zuzahlung/);
      const k = kostenuebersicht({ praxis: "Praxis Beispiel", items, patient: pkv, praxisWahl: {}, patientWahl: null, dental: false, therapie: fach !== "pneumo", fach });
      expect(JSON.stringify(k.positionen), `${fach}/${anlass}`).not.toMatch(/Zuzahlung/);
    }
    // Kassenpatienten behalten die Zuzahlung an denselben Optionen
    const gkv = vorschlag("pneumo", "rauchstopp", patient(40)).flatMap((i) => i.options).find((o) => o.id === "rauchstopp_medikament")!;
    expect(gkv.zuzahlung).toBe("arzneimittel");
    expect(ansicht(vorschlag("ergo", "ergo_behandlung", patient(40)), patient(40))).toMatch(/Zuzahlung/);
  });

  it("Leistungen nur der gesetzlichen Kasse fehlen bei PKV, die Basis des Punktes bleibt vorgewählt", () => {
    for (const [fach, anlass, id] of [
      ["ortho", "osteoporose", "or_osteo_dmp"],
      ["ortho", "osteoporose", "or_osteo_rehasport"],
      ["psych", "therapieplatz", "akutbehandlung"],
      ["pneumo", "rauchstopp", "rauchstopp_medikament"],
      ["endo", "ernaehrung", "ernaehrung_dmp_schulung"],
      ["hausarzt", "chroniker", "ha_diga"],
      ["kardio", "sportkardio", "ka_sport_kasse"],
    ] as const) {
      expect(option(fach, anlass, id).nurGkv, id).toBe(true);
      const ids = (p: PatientFactors) => vorschlag(fach, anlass, p).flatMap((i) => i.options.map((o) => o.id));
      expect(ids(patient(60)), id).toContain(id);
      expect(ids(patient(60, "PKV")), id).not.toContain(id);
    }
    // „Muster 56“ (Formular der Kasse) steht bei Privatversicherten nirgends
    const pkvTexte = vorschlag("ortho", "osteoporose", patient(60, "PKV")).flatMap((i) => [...i.notes.map((n) => n.text), ...i.options.flatMap((o) => [o.name, ...o.benefits, o.hinweis ?? ""])]);
    expect(pkvTexte.join(" ")).not.toMatch(/Muster 56|DMP/);
  });
});
