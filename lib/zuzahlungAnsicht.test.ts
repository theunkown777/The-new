import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { PatientProposalView } from "@/components/PatientProposalView";
import { OptionKarte, ZusatzZeile } from "@/components/vorschlag/OptionKarte";
import { ZuzahlungZeile } from "@/components/vorschlag/ZuzahlungZeile";
import { agreementContext } from "@/lib/agreementContext";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";
import { kostenuebersicht } from "@/lib/kostenuebersicht";
import { PATIENT_LANGS, UI, euro, hasTranslation, tr, uiFuer, type PatientLang } from "@/lib/patientI18n";
import { buildProposal, DEFAULT_PRICES, money, summarize, summeOhneZuzahlung, zuzahlungLage, type PatientFactors, type ProposalInput, type ProposalItem, type ProposalOption } from "@/lib/proposals";
import { specialty } from "@/lib/specialties";
import { NEUE_PREISE_SATZ } from "@/lib/vertragspreise";
import { vorleseText } from "@/lib/vorlesen";
import { ZUZAHLUNG_QUELLEN, zuzahlungRegel, zuzahlungRegelPraxis } from "@/lib/zuzahlung";

// Gesetzliche Zuzahlung am Jahreswechsel in den Ansichten: Patientenlink, Vorlesen, Kostenübersicht, Bestätigung und die
// Auswahl der Praxis. Rechenweg und Sätze: lib/zuzahlung.test.ts.

const DEZEMBER = new Date("2026-12-29T10:00:00Z");
const JANUAR = new Date("2027-01-05T10:00:00Z");
const patient = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 45, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, ...x });
const eingabe = (fach: string, anlass: string, p: PatientFactors): ProposalInput => ({ teeth: {}, globals: {}, patient: p, fach, anlaesse: [anlass] }) as ProposalInput;
const vorschlag = (fach: string, anlass: string, p: PatientFactors = patient()): ProposalItem[] => buildProposal(eingabe(fach, anlass, p), DEFAULT_PRICES).filter((i) => i.options.length > 0);
const option = (items: ProposalItem[], id: string): ProposalOption => items.flatMap((i) => i.options).find((o) => o.id === id)!;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(DEZEMBER);
});
afterEach(() => {
  vi.useRealTimers();
});

/** Feste Leerzeichen (Ukrainisch, Russisch) wie normale, damit sich Texte vergleichen lassen. */
const glatt = (s: string) => s.replace(/\s+/g, " ").trim();
const klar = (html: string) => glatt(html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'"));
/** Text jedes Elements mit dieser Kennung (Absatz, Kasten oder Zeile ohne gleichnamiges Element darin). */
const kasten = (html: string, id: string) => [...html.matchAll(new RegExp(`<(\\w+)[^>]*data-testid="${id}"[^>]*>([\\s\\S]*?)</\\1>`, "g"))].map((m) => klar(m[2]));

function patientenlink(a: { fach: string; anlass: string; p: PatientFactors; lang?: PatientLang; choices?: Record<string, string>; readOnly?: boolean }) {
  return renderToStaticMarkup(
    createElement(PatientProposalView, {
      token: "t",
      practiceName: "Praxis Beispiel",
      firstName: "Zofia",
      items: vorschlag(a.fach, a.anlass, a.p),
      patient: a.p,
      initialChoices: a.choices ?? {},
      empfehlung: {},
      alreadyResponded: null,
      showJahresvergleich: false,
      tageBisStichtag: 2,
      expiresAt: "2027-01-15T10:00:00Z",
      installments: DEFAULT_INSTALLMENTS,
      lang: a.lang ?? "de",
      dental: false,
      fach: a.fach,
      readOnly: a.readOnly,
    }),
  );
}

const THERAPIE: [string, string, string, number, number][] = [
  ["physio", "ruecken", "a_ruecken", 28, 33],
  ["ergo", "ergo_behandlung", "a_ergo_behandlung", 55, 60],
  ["logo", "sprache", "a_sprache", 60, 65],
  ["podo", "fuss", "a_fuss", 34, 39],
];

describe("Patientenlink", () => {
  it.each(THERAPIE)("%s (%s): bis 31.12.2026 gerechnet, mit Regel und dem Betrag ab 1.1.2027", (fach, anlass, key, alt, neu) => {
    const id = vorschlag(fach, anlass).find((i) => i.key === key)!.options[0].id;
    for (const heute of [DEZEMBER, JANUAR]) {
      vi.setSystemTime(heute);
      const html = patientenlink({ fach, anlass, p: patient({ zuzahlungJahr: 2026 }), choices: { [key]: id } });
      expect(kasten(html, "zuzahlung-hinweis")).toEqual([`Gesetzliche Zuzahlung zum Jahreswechsel ${zuzahlungRegel("heilmittel")} Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.`]);
      expect(kasten(html, "zuzahlung-anders")[0]).toBe(`· Erste Behandlung ab 1.1.2027: ${euro(neu, "de")}`);
      expect(kasten(html, "zuzahlung-summe")).toEqual([`Erste Behandlung ab 1.1.2027: ${euro(neu, "de")}`]);
      expect(klar(html)).toContain(euro(alt, "de"));
    }
  });

  it.each(THERAPIE)("%s (%s): ab 1.1.2027 gerechnet, mit Regel und ohne zweiten Betrag", (fach, anlass, key, _alt, neu) => {
    const id = vorschlag(fach, anlass).find((i) => i.key === key)!.options[0].id;
    vi.setSystemTime(JANUAR);
    const html = patientenlink({ fach, anlass, p: patient({ zuzahlungJahr: 2027 }), choices: { [key]: id } });
    expect(kasten(html, "zuzahlung-hinweis")[0]).toContain("Die Beträge hier gelten für eine erste Behandlung ab 1.1.2027.");
    expect(html).not.toContain('data-testid="zuzahlung-anders"');
    expect(html).not.toContain('data-testid="zuzahlung-summe"');
    expect(klar(html)).toContain(euro(neu, "de"));
  });

  it("sagt dasselbe in jeder Sprache und in Einfacher Sprache", () => {
    const p = patient({ zuzahlungJahr: 2026 });
    for (const lang of PATIENT_LANGS) {
      const t = UI[lang];
      const html = patientenlink({ fach: "physio", anlass: "ruecken", p, lang, choices: { a_ruecken: "kg_rezept" } });
      const hinweis = kasten(html, "zuzahlung-hinweis")[0];
      for (const satz of [t.zuzahlungTitel, t.zuzahlungRegel({ art: "heilmittel" }), t.zuzahlungGilt({ art: "heilmittel", jahr: 2026 })]) expect(hinweis, lang).toContain(glatt(satz));
      expect(kasten(html, "zuzahlung-summe"), lang).toEqual([glatt(`${t.zuzahlungAnders({ art: "heilmittel", jahr: 2027 })} ${euro(33, lang)}`)]);
    }
    // Einfache Sprache schaltet die Ansicht selbst um (uiFuer); dieselbe Regel in kurzen Sätzen
    const einfach = uiFuer("de", true, "physio");
    expect(einfach.zuzahlungRegel({ art: "heilmittel" })).toBe(
      "Wichtig ist der Tag Ihrer ersten Behandlung. Ist der Tag bis 31.12.2026? Dann sind es 10 € für jedes Rezept. Ist der Tag ab 1.1.2027? Dann sind es 15 € für jedes Rezept. Dazu kommen immer 10 % der Kosten.",
    );
    for (const satz of [einfach.zuzahlungTitel, ...(["heilmittel", "hilfsmittel", "arzneimittel"] as const).map((art) => einfach.zuzahlungRegel({ art }))])
      for (const s of satz.split(/(?<=[.?])\s/)) expect(s.split(" ").length, s).toBeLessThanOrEqual(13);
  });

  it("jede Sprache nennt beide Daten und beide Beträge", () => {
    for (const lang of PATIENT_LANGS) {
      const t = UI[lang];
      const ohneZeichen = (s: string) => glatt(s.replace(/[\u2066-\u2069\u200e\u200f]/g, ""));
      const heil = ohneZeichen(t.zuzahlungRegel({ art: "heilmittel" }));
      for (const teil of ["31.12.2026", "1.1.2027"]) expect(heil, lang).toContain(teil);
      expect(heil, lang).toMatch(/(10 €|€10)/);
      expect(heil, lang).toMatch(/(15 €|€15)/);
      for (const art of ["hilfsmittel", "arzneimittel"] as const) {
        const s = ohneZeichen(t.zuzahlungRegel({ art }));
        for (const teil of ["31.12.2026", "1.1.2027"]) expect(s, `${lang} ${art}`).toContain(teil);
        expect(s, `${lang} ${art}`).toMatch(/7[.,]50/);
      }
      for (const art of ["heilmittel", "hilfsmittel", "arzneimittel", "gemischt"] as const) {
        expect(t.zuzahlungGilt({ art, jahr: 2026 }), `${lang} ${art}`).toContain("31.12.2026");
        expect(t.zuzahlungGilt({ art, jahr: 2027 }), `${lang} ${art}`).toContain("1.1.2027");
        expect(t.zuzahlungAnders({ art, jahr: 2027 }), `${lang} ${art}`).toContain("1.1.2027");
      }
    }
  });

  it("die Lese-Ansicht zeigt Regel und beide Beträge je Leistung, aber keine Summe", () => {
    const html = patientenlink({ fach: "physio", anlass: "ruecken", p: patient({ zuzahlungJahr: 2026 }), readOnly: true });
    expect(kasten(html, "zuzahlung-hinweis").length).toBe(1);
    expect(kasten(html, "zuzahlung-anders").length).toBeGreaterThan(0);
    expect(html).not.toContain('data-testid="zuzahlung-summe"');
  });

  it("Privatversicherte und Kinder sehen nichts davon, ab Juli 2027 niemand mehr mit neuen Beträgen", () => {
    for (const p of [patient({ insurance: "PKV" }), patient({ age: 12 })]) expect(patientenlink({ fach: "physio", anlass: "ruecken", p })).not.toMatch(/data-testid="zuzahlung-/);
    vi.setSystemTime(new Date("2027-07-05T10:00:00Z"));
    expect(patientenlink({ fach: "physio", anlass: "ruecken", p: patient({ zuzahlungJahr: 2027 }) })).not.toMatch(/data-testid="zuzahlung-/);
  });

  it("gewählte Leistung ohne Preis: Die Summe sagt, dass die Zuzahlung dazukommt", () => {
    const items = vorschlag("podo", "nagelspange");
    const wahl = { [items[0].key]: "po_spange_kasse" };
    expect(summeOhneZuzahlung(items, wahl, patient())).toBe(true);
    const html = patientenlink({ fach: "podo", anlass: "nagelspange", p: patient({ zuzahlungJahr: 2026 }), choices: wahl });
    expect(kasten(html, "plus-zuzahlung")).toEqual(["+ gesetzliche Zuzahlung"]);
    // Mit einer zweiten, bezahlten Leistung daneben gilt das für beide Summen
    const p = patient({ zuzahlungJahr: 2026 });
    const beide = buildProposal({ teeth: {}, globals: {}, patient: p, fach: "podo", anlaesse: ["fuss", "nagelspange"] } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
    const html2 = renderToStaticMarkup(
      createElement(PatientProposalView, {
        token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items: beide, patient: p, initialChoices: { a_fuss: "podo_rezept", a_nagelspange: "po_spange_kasse" }, empfehlung: {}, alreadyResponded: null,
        showJahresvergleich: false, tageBisStichtag: 2, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: "de", dental: false, fach: "podo",
      }),
    );
    expect(kasten(html2, "plus-zuzahlung")).toEqual(["+ gesetzliche Zuzahlung"]);
    expect(kasten(html2, "zuzahlung-summe")).toEqual(["Erste Behandlung ab 1.1.2027: 39 € + gesetzliche Zuzahlung"]);
  });
});

describe("Vorlesen", () => {
  it("liest Regel, Fall und den Betrag ab 1.1.2027 mit", () => {
    const p = patient({ zuzahlungJahr: 2026 });
    const items = vorschlag("physio", "ruecken", p);
    const t = UI.de;
    const text = vorleseText({
      ueberschrift: "Ihr Vorschlag",
      items,
      patient: p,
      choices: { a_ruecken: "kg_rezept" },
      summe: summarize(items, { a_ruecken: "kg_rezept" }, p).eigen,
      hinweise: [t.zuzahlungTitel, t.zuzahlungRegel({ art: "heilmittel" }), t.zuzahlungGilt({ art: "heilmittel", jahr: 2026 })],
      summeAnders: `${t.zuzahlungAnders({ art: "heilmittel", jahr: 2027 })} ${euro(33, "de")}`,
      lang: "de",
      t,
    });
    expect(text).toContain(zuzahlungRegel("heilmittel"));
    expect(text).toMatch(/28 €\. Erste Behandlung ab 1\.1\.2027: 33 €\.$/);
    // Leistung ohne Preis: nie „0 €“
    expect(text).toContain("Einheiten per Video auf Verordnung (Videotherapie). Kassenleistung mit Zuzahlung. gesetzliche Zuzahlung.");
  });

  it("die Ansicht gibt beides an die Vorlesehilfe weiter", () => {
    const quelle = readFileSync("components/PatientProposalView.tsx", "utf8");
    expect(quelle).toContain("hinweise: zz ? [t.zuzahlungTitel, ...zzHinweise] : []");
    expect(quelle).toContain("summeAnders: zzZeile ?");
  });
});

describe("Kostenübersicht (PDF im Patientenlink)", () => {
  const blatt = (p: PatientFactors, now: Date, wahl: Record<string, string> | null = null, fach = "physio", anlass = "ruecken") =>
    kostenuebersicht({ praxis: "Praxis Beispiel", items: vorschlag(fach, anlass, p), patient: p, praxisWahl: {}, patientWahl: wahl, dental: false, therapie: true, fach, now });

  it.each(THERAPIE)("%s (%s): beide Fälle", (fach, anlass, _key, alt, neu) => {
    const dez = blatt(patient({ zuzahlungJahr: 2026 }), JANUAR, null, fach, anlass);
    expect(dez.summe).toBe(`ca. ${alt} €`);
    expect(dez.summeSpaeter).toBe(`Erste Behandlung ab 1.1.2027: ca. ${neu} €`);
    expect(dez.positionen[0].optionen[0]).toMatchObject({ eigen: `ca. ${alt} €`, eigenSpaeter: `bei erster Behandlung ab 1.1.2027 ca. ${neu} €` });
    expect(dez.zuzahlung).toBe(`Gesetzliche Zuzahlung zum Jahreswechsel: ${zuzahlungRegel("heilmittel")} Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.`);
    const jan = blatt(patient({ zuzahlungJahr: 2027 }), JANUAR, null, fach, anlass);
    expect(jan.summe).toBe(`ca. ${neu} €`);
    expect([jan.summeSpaeter, jan.positionen[0].optionen[0].eigenSpaeter]).toEqual(["", ""]);
    expect(jan.zuzahlung).toContain("Die Beträge hier gelten für eine erste Behandlung ab 1.1.2027.");
  });

  it("rechnet beide Summen zur gesendeten Wahl des Patienten", () => {
    const k = blatt(patient({ zuzahlungJahr: 2026 }), DEZEMBER, { a_ruecken: "mt_rezept" });
    // Manuelle Therapie: 10 % von 200 € plus 10 €; ab 1.1.2027 10 % von 220 € (neuer Vertragspreis) plus 15 €
    expect([k.summe, k.summeSpaeter]).toEqual(["ca. 30 €", "Erste Behandlung ab 1.1.2027: ca. 37 €"]);
  });

  it("Leistung ohne Preis: Summe „zuzüglich gesetzlicher Zuzahlung“", () => {
    const k = blatt(patient({ zuzahlungJahr: 2026 }), DEZEMBER, null, "podo", "nagelspange");
    expect(k.summe).toMatch(/^ca\. \d+ € zuzüglich gesetzlicher Zuzahlung$/);
  });

  it("Privatversicherte: keine Zeile dazu", () => {
    const k = blatt(patient({ insurance: "PKV" }), DEZEMBER);
    expect([k.zuzahlung, k.summeSpaeter]).toEqual(["", ""]);
    expect(k.positionen.flatMap((x) => x.optionen).every((o) => o.eigenSpaeter === "")).toBe(true);
  });
});

describe("Bestätigung (Portal, Tablet, Unterschriftsblatt)", () => {
  const kontext = (createdAt: Date, x: Partial<PatientFactors> = {}, fach = "physio", anlass = "ruecken", choices: Record<string, string> = {}) =>
    agreementContext({ id: "x", status: "OFFEN", createdAt, input: eingabe(fach, anlass, patient(x)) as never, choices, patientChoices: null, practice: { name: "Praxis Beispiel", proposalPrices: null } });

  it("Vorschlag aus dem Dezember, im Januar bestätigt: weiter 28 €, mit dem Betrag ab 1.1.2027", () => {
    for (const heute of [DEZEMBER, JANUAR]) {
      vi.setSystemTime(heute);
      const k = kontext(DEZEMBER)!;
      expect(k.eigen).toBe(28);
      expect(k.text).toContain("die Praxis mir voraussichtlich 28 € berechnet. Diese Beträge gelten bei erster Behandlung bis 31.12.2026. Bei erster Behandlung ab 1.1.2027 berechnet mir die Praxis voraussichtlich 33 €.");
    }
  });

  it("für 2027 gerechnet: nur dieser Betrag, mit dem Fall", () => {
    vi.setSystemTime(JANUAR);
    for (const k of [kontext(JANUAR)!, kontext(DEZEMBER, { zuzahlungJahr: 2027 })!]) {
      expect(k.eigen).toBeCloseTo(33.3, 5); // 10 % von 183 € plus 15 €
      expect(k.text).toContain("voraussichtlich 33 € berechnet. Diese Beträge gelten bei erster Behandlung ab 1.1.2027.");
      expect(k.text).not.toContain("28 €");
    }
  });

  it("hängt die Wahl nicht von der Zuzahlung ab, steht nichts davon da", () => {
    for (const k of [kontext(DEZEMBER, { insurance: "PKV" })!, kontext(DEZEMBER, { age: 12 })!]) expect(k.text).not.toMatch(/erster Behandlung/);
  });

  it("Leistung ohne Preis: „zuzüglich der gesetzlichen Zuzahlung“", () => {
    expect(kontext(DEZEMBER, {}, "podo", "nagelspange")!.text).toMatch(/voraussichtlich \d+ € zuzüglich der gesetzlichen Zuzahlung berechnet/);
  });
});

describe("Praxis: Auswahl „Wann ist die erste Behandlung?“", () => {
  const zeile = (fach: string, anlass: string, p: PatientFactors, heute = new Date()) => {
    const items = vorschlag(fach, anlass, p);
    const lage = zuzahlungLage(items, {}, p, heute, true)!;
    return renderToStaticMarkup(createElement(ZuzahlungZeile, { lage, person: "Patient", fach, ohneBetrag: summeOhneZuzahlung(items, {}, p), gesperrt: false, onJahr: () => {} }));
  };

  it.each(THERAPIE)("%s (%s): beide Fälle mit Summe, der Fall des Vorschlags ist gewählt", (fach, anlass, _key, alt, neu) => {
    for (const jahr of [2026, 2027] as const) {
      const html = zeile(fach, anlass, patient({ zuzahlungJahr: jahr }));
      expect(klar(html)).toContain("Wann ist die erste Behandlung?");
      expect(klar(html)).toMatch(new RegExp(`bis 31\\.12\\.2026 Patient zahlt selbst ${alt} € .*ab 1\\.1\\.2027 Patient zahlt selbst ${neu} €`));
      const felder = [...html.matchAll(/<input type="radio"[^>]*>/g)].map((m) => m[0]);
      expect(felder.length).toBe(2);
      expect(felder.filter((f) => f.includes("checked")).map((f) => f.match(/value="(\d+)"/)?.[1])).toEqual([String(jahr)]);
      // Regel und Vertrag des Fachs stehen unter „Mehr dazu“
      expect(klar(html)).toContain(zuzahlungRegelPraxis("heilmittel"));
      expect(html).toContain(`href="${ZUZAHLUNG_QUELLEN[fach as "physio" | "ergo" | "logo" | "podo"].url}"`);
    }
  });

  it("nennt die neuen Vertragspreise der Physiotherapie unter „Mehr dazu“, in den anderen Fächern nicht", () => {
    for (const jahr of [2026, 2027] as const) {
      const physio = klar(zeile("physio", "ruecken", patient({ zuzahlungJahr: jahr })));
      expect(physio).toContain(`${NEUE_PREISE_SATZ} Haben Sie in den Einstellungen einen eigenen Preis eingetragen, gilt er in beiden Fällen.`);
      expect(physio).toContain(ZUZAHLUNG_QUELLEN.physio2027.name);
      for (const [fach, anlass] of THERAPIE.filter(([f]) => f !== "physio"))
        expect(klar(zeile(fach, anlass, patient({ zuzahlungJahr: jahr }))), fach).not.toContain("Vertragspreise");
    }
  });

  it("sagt vor dem 1.1.2027 „steigt“, danach „ist gestiegen“", () => {
    expect(klar(zeile("physio", "ruecken", patient({ zuzahlungJahr: 2026 })))).toContain("Die gesetzliche Zuzahlung steigt am 1.1.2027.");
    vi.setSystemTime(JANUAR);
    expect(klar(zeile("physio", "ruecken", patient({ zuzahlungJahr: 2026 })))).toContain("Die gesetzliche Zuzahlung ist am 1.1.2027 gestiegen.");
  });

  it("der Editor speichert die Auswahl im Vorschlag und zeigt sie auch im Gespräch", () => {
    const editor = readFileSync("components/ProposalEditor.tsx", "utf8");
    expect(editor).toContain("onJahr={(zuzahlungJahr) => setFactors((f) => ({ ...f, zuzahlungJahr }))}");
    expect(editor).toContain('data-testid="gespraech-zuzahlung"');
  });

  it("die Karte einer Leistung zeigt den Betrag ab 1.1.2027, ohne Preis das Wort statt 0 €", () => {
    const p = patient({ zuzahlungJahr: 2026 });
    const items = vorschlag("physio", "ruecken", p);
    const karte = (o: ProposalOption, factors: PatientFactors) =>
      renderToStaticMarkup(createElement(OptionKarte, { o, name: "n", kasse: true, gewaehlt: true, onWahl: () => {}, gesperrt: false, factors, aufpreis: null, person: "Patient", gespraech: false, jahr: 2026, zeigeVergleich: false }));
    const kg = option(items, "kg_rezept");
    expect(kasten(karte(kg, p), "zuzahlung-spaeter")).toEqual(["Eigenanteil bei erster Behandlung ab 1.1.2027 33 €"]);
    expect(karte(kg, patient({ zuzahlungJahr: 2027 }))).not.toContain("zuzahlung-spaeter");
    expect(klar(karte(kg, patient({ zuzahlungJahr: 2027 })))).toContain("Patient zahlt selbst 33 €");
    const video = option(items, "ph_video");
    const zusatz = renderToStaticMarkup(createElement(ZusatzZeile, { o: video, an: true, onChange: () => {}, gesperrt: false, factors: p, aufpreis: null, gespraech: false }));
    expect(klar(zusatz)).toMatch(/gesetzliche Zuzahlung$/);
    expect(zusatz).toContain("zusätzlich, gesetzliche Zuzahlung");
    expect(klar(zusatz)).not.toMatch(/\b0 €/);
  });
});

describe("Ergo-Schiene in den Ansichten: ohne Zuzahlung", () => {
  const schiene = specialty("ergo")!.anlaesse.flatMap((a) => a.options).find((o) => o.id === "ergo_schiene")!;

  it("der Satz „ohne gesetzliche Zuzahlung“ ist in jede Sprache übersetzt", () => {
    for (const lang of PATIENT_LANGS.filter((l) => l !== "de")) {
      expect(hasTranslation(schiene.benefits[0], lang), lang).toBe(true);
      expect(tr(schiene.benefits[0], lang), lang).not.toBe(tr("Kassenleistung mit gesetzlicher Zuzahlung", lang));
    }
  });

  it("der Patientenlink nennt sie ohne Zuzahlung, ob mit oder ohne Preis der Praxis", () => {
    const text = klar(patientenlink({ fach: "ergo", anlass: "ergo_behandlung", p: patient({ zuzahlungJahr: 2026 }) }));
    expect(text).toContain("Dann ist sie Kassenleistung, und Sie zahlen für die Schiene keine gesetzliche Zuzahlung.");
    const items = buildProposal({ ...eingabe("ergo", "ergo_behandlung", patient()), med: { prices: { ergo_schiene: 80 }, custom: [] } } as ProposalInput, DEFAULT_PRICES);
    const o = option(items, "ergo_schiene");
    const factors = patient({ zuzahlungJahr: 2026 });
    const zeile = renderToStaticMarkup(createElement(ZusatzZeile, { o, an: false, onChange: () => {}, gesperrt: false, factors, aufpreis: null, gespraech: false }));
    expect(money(o, factors).eigen).toBe(0);
    expect(klar(zeile)).toMatch(/Kassenleistung ohne gesetzliche Zuzahlung/);
    expect(klar(zeile)).toMatch(/\b0 €$/);
    expect(zeile).not.toContain("zuzahlung-spaeter");
  });
});
