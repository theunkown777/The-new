import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildLetter,
  buildProposal,
  DEFAULT_PRICES,
  eigenImAnderenFall,
  eigenSpaeter,
  mitZuzahlungJahr,
  money,
  nurZuzahlung,
  summarize,
  summeOhneZuzahlung,
  zuzahlungHinweisText,
  zuzahlungLage,
  zuzahlungSummeText,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
  type ProposalOption,
} from "@/lib/proposals";
import { computeProposal, proposalInputSchema, vorschlagLesen } from "@/lib/proposalSchema";
import { buildNextSteps } from "@/lib/nextSteps";
import { ALLE_SPECIALTIES, specialty, type MedOption } from "@/lib/specialties";
import {
  ZUZAHLUNG_ANTWORT,
  ZUZAHLUNG_FRAGE,
  ZUZAHLUNG_QUELLEN,
  ZUZAHLUNG_TITEL,
  heilmittelPauschale,
  heilmittelZuzahlung,
  hilfsmittelZuzahlung,
  zuzahlungAnders,
  zuzahlungArten,
  zuzahlungBei,
  zuzahlungBeideFaelle,
  zuzahlungBetrag,
  zuzahlungGilt,
  zuzahlungJahrAm,
  zuzahlungKurz,
  zuzahlungQuellen,
  zuzahlungRegel,
  zuzahlungRegelPraxis,
  zuzahlungText,
  type ZuzahlungArt,
} from "@/lib/zuzahlung";

// Gesetzliche Zuzahlung am Jahreswechsel 2026/2027. Quellen zu jeder Regel: lib/zuzahlung.ts (ZUZAHLUNG_QUELLEN).
// Kein Test hängt am Tag, an dem er läuft: Wo das heutige Datum eine Rolle spielt, ist es gestellt.

const DEZEMBER = new Date("2026-12-29T10:00:00Z");
const JANUAR = new Date("2027-01-05T10:00:00Z");
const ARTEN: ZuzahlungArt[] = ["heilmittel", "hilfsmittel", "arzneimittel"];

const patient = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 45, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, ...x });
const eingabe = (fach: string, anlass: string, p: PatientFactors = patient(), prices?: Record<string, number>): ProposalInput =>
  ({ teeth: {}, globals: {}, patient: p, fach, anlaesse: [anlass], ...(prices ? { med: { prices, custom: [] } } : {}) }) as ProposalInput;
const vorschlag = (fach: string, anlass: string, p?: PatientFactors, prices?: Record<string, number>): ProposalItem[] =>
  buildProposal(eingabe(fach, anlass, p, prices), DEFAULT_PRICES).filter((i) => i.options.length > 0);
const option = (items: ProposalItem[], id: string): ProposalOption => items.flatMap((i) => i.options).find((o) => o.id === id)!;
const heuteIst = (d: Date) => vi.setSystemTime(d);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  heuteIst(DEZEMBER);
});
afterEach(() => {
  vi.useRealTimers();
});

/** Je Therapie-Fach die erste Leistung auf Verordnung: [Fach, Anlass, Option, Eigenanteil bis 31.12.2026, ab 1.1.2027] */
const THERAPIE: [string, string, string, number, number][] = [
  ["physio", "ruecken", "kg_rezept", 28, 33],
  ["ergo", "ergo_behandlung", "ergo_rezept", 69, 74],
  ["logo", "sprache", "logo_rezept", 67, 72],
  ["podo", "fuss", "podo_rezept", 34, 39],
];

describe("Beträge nach § 61 SGB V", () => {
  it("Heilmittel: 10 % der Kosten plus 10 €, bei erster Behandlung ab 1.1.2027 plus 15 €", () => {
    expect(heilmittelPauschale(2026)).toBe(10);
    expect(heilmittelPauschale(2027)).toBe(15);
    expect(heilmittelZuzahlung(180, 2026)).toBe(28);
    expect(heilmittelZuzahlung(180, 2027)).toBe(33);
  });

  it("der 1.1.2027 beginnt um Mitternacht deutscher Zeit", () => {
    expect(zuzahlungJahrAm(new Date("2026-12-31T23:59:00+01:00"))).toBe(2026);
    expect(zuzahlungJahrAm(new Date("2027-01-01T00:00:00+01:00"))).toBe(2027);
    // In Weltzeit ist das noch der 31.12.2026, 23 Uhr
    expect(heilmittelPauschale(new Date("2026-12-31T23:00:00Z"))).toBe(15);
  });

  it("Hilfs- und Arzneimittel: 10 % in den Grenzen des Falls, nie mehr als der Preis", () => {
    for (const [preis, alt, neu] of [[3, 3, 3], [40, 5, 7.5], [80, 8, 8], [120, 10, 12], [750, 10, 15]]) {
      expect(hilfsmittelZuzahlung(preis, 2026), `${preis} €, 2026`).toBe(alt);
      expect(hilfsmittelZuzahlung(preis, 2027), `${preis} €, 2027`).toBe(neu);
      for (const art of ["hilfsmittel", "arzneimittel"] as const) expect([zuzahlungBetrag(art, preis, 2026), zuzahlungBetrag(art, preis, 2027)]).toEqual([alt, neu]);
    }
  });

  it("Zusatz auf derselben Verordnung: 10 % ohne festen Betrag, vor und nach dem 1.1.2027 gleich", () => {
    expect(zuzahlungBetrag("heilmittelZusatz", 90, 2026)).toBe(9);
    expect(zuzahlungBetrag("heilmittelZusatz", 90, 2027)).toBe(9);
    expect(zuzahlungBetrag(undefined, 90, 2027)).toBe(0);
  });
});

describe("Sätze zu beiden Fällen", () => {
  it("nennen den Tag, der zählt: erste Behandlung, Tag der Abgabe, Tag der Einlösung", () => {
    expect(zuzahlungRegel("heilmittel")).toBe(
      "Bei einer Behandlung auf Verordnung zählt der Tag der ersten Behandlung. Ist sie bis 31.12.2026, sind es 10 % der Kosten plus 10 € je Verordnung. Ist sie ab 1.1.2027, sind es 10 % der Kosten plus 15 € je Verordnung.",
    );
    expect(zuzahlungRegel("hilfsmittel")).toMatch(/zählt der Tag, an dem Sie es bekommen\..*bis 31\.12\.2026, sind es 10 % des Preises, mindestens 5 €, höchstens 10 €\..*ab 1\.1\.2027, sind es 10 % des Preises, mindestens 7,50 €, höchstens 15 €\.$/);
    expect(zuzahlungRegel("arzneimittel")).toMatch(/zählt der Tag, an dem Sie das Rezept einlösen\./);
    expect(zuzahlungRegelPraxis("heilmittel")).toBe(
      "Bei Heilmitteln zählt der Tag der ersten Behandlung, nicht das Datum der Verordnung. Bis 31.12.2026: 10 % der Kosten plus 10 € je Verordnung. Ab 1.1.2027: 10 % der Kosten plus 15 € je Verordnung.",
    );
    expect(zuzahlungGilt({ art: "heilmittel", jahr: 2026 })).toBe("Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.");
    expect(zuzahlungGilt({ art: "heilmittel", jahr: 2027 })).toBe("Die Beträge hier gelten für eine erste Behandlung ab 1.1.2027.");
    expect(zuzahlungAnders({ art: "heilmittel", jahr: 2027 })).toBe("Erste Behandlung ab 1.1.2027:");
    expect(zuzahlungBei("hilfsmittel", 2027)).toBe("bei Abgabe des Hilfsmittels ab 1.1.2027");
  });

  it("Kurzform für Praxis und Website: beide Fälle, solange es beide geben kann", () => {
    expect(zuzahlungKurz("heilmittel", DEZEMBER)).toBe("10 % der Kosten plus 10 € je Verordnung, bei erster Behandlung ab 1.1.2027 plus 15 €");
    expect(zuzahlungKurz("heilmittel", JANUAR)).toBe("10 % der Kosten plus 15 € je Verordnung, bei erster Behandlung bis 31.12.2026 plus 10 €");
    expect(zuzahlungKurz("heilmittel", new Date("2027-07-01T10:00:00Z"))).toBe("10 % der Kosten plus 15 € je Verordnung");
    expect(zuzahlungKurz("hilfsmittel", DEZEMBER)).toBe("10 % des Preises, mindestens 5 €, höchstens 10 €; bei Abgabe des Hilfsmittels ab 1.1.2027 mindestens 7,50 €, höchstens 15 €");
    expect(zuzahlungKurz("hilfsmittel", JANUAR)).toBe("10 % des Preises, mindestens 7,50 €, höchstens 15 €");
  });

  it("beide Fälle: für 2026 gerechnet immer, für 2027 nur, solange der alte Fall noch vorkommt", () => {
    for (const art of ARTEN) expect(zuzahlungBeideFaelle(art, 2026, new Date("2028-01-01T10:00:00Z")), art).toBe(true);
    // Eine Verordnung mit erster Behandlung am 31.12.2026 kann noch sechs Monate laufen (Vertrag Physiotherapie § 7 Abs. 3a)
    expect(zuzahlungBeideFaelle("heilmittel", 2027, new Date("2027-06-30T12:00:00Z"))).toBe(true);
    expect(zuzahlungBeideFaelle("heilmittel", 2027, new Date("2027-07-01T12:00:00Z"))).toBe(false);
    for (const art of ["hilfsmittel", "arzneimittel"] as const) {
      expect(zuzahlungBeideFaelle(art, 2027, DEZEMBER), art).toBe(true);
      expect(zuzahlungBeideFaelle(art, 2027, JANUAR), art).toBe(false);
    }
  });

  it("bleiben sachlich und stehen nur einmal da: keine Wertung, keine Empfehlung", () => {
    const saetze = [
      ZUZAHLUNG_TITEL,
      ...Object.values(ZUZAHLUNG_FRAGE),
      ...Object.values(ZUZAHLUNG_ANTWORT),
      ...ARTEN.flatMap((a) => [zuzahlungRegel(a), zuzahlungRegelPraxis(a), zuzahlungText(a, 2026), zuzahlungText(a, 2027), zuzahlungKurz(a, DEZEMBER), zuzahlungKurz(a, JANUAR)]),
      ...[...ARTEN, "gemischt" as const].flatMap((art) => ([2026, 2027] as const).flatMap((jahr) => [zuzahlungGilt({ art, jahr }), zuzahlungAnders({ art, jahr }), zuzahlungBei(art, jahr)])),
    ].join(" ");
    expect(saetze).not.toMatch(/besser|höherwertig|empfohlen|empfehl|sinnvoll|nötig|meist|einfache|geringe|lohnt|sparen/i);
    // Das Datum der Verordnung ist nie der Maßstab
    expect(saetze).not.toMatch(/Verordnung (vom|ab|bis) /);
  });

  it("jede Regel hat eine öffentliche Quelle", () => {
    const alle = Object.values(ZUZAHLUNG_QUELLEN);
    for (const q of alle) {
      expect(q.url, q.name).toMatch(/^https:\/\/(www\.)?(recht\.bund|aok|gkv-spitzenverband|apotheker)\.de\//);
      expect(q.name.length).toBeGreaterThan(20);
    }
    expect(new Set(alle.map((q) => q.url)).size).toBe(alle.length);
    // Im Fach steht der eigene Vertrag, ohne Therapie-Fach (z. B. Neurologie) stehen alle vier
    for (const fach of ["physio", "ergo", "logo", "podo"] as const) expect(zuzahlungQuellen("heilmittel", fach)[0]).toBe(ZUZAHLUNG_QUELLEN[fach]);
    expect(zuzahlungQuellen("heilmittel", "neuro").map((q) => q.name)).toEqual(expect.arrayContaining((["physio", "ergo", "logo", "podo"] as const).map((f) => ZUZAHLUNG_QUELLEN[f].name)));
    for (const art of ["hilfsmittel", "arzneimittel"] as const) expect(zuzahlungQuellen(art, "hno")).toEqual([ZUZAHLUNG_QUELLEN[art], ZUZAHLUNG_QUELLEN.gesetz]);
  });
});

describe("Therapie-Fächer: Eigenanteil in beiden Fällen", () => {
  it.each(THERAPIE)("%s, %s: %s kostet bei erster Behandlung bis 31.12.2026 %i €, ab 1.1.2027 %i €", (fach, anlass, id, alt, neu) => {
    const items = vorschlag(fach, anlass);
    const o = option(items, id);
    for (const heute of [DEZEMBER, JANUAR]) {
      heuteIst(heute);
      // Der Fall des Vorschlags entscheidet, nicht der Tag, an dem jemand hinschaut (auf ganze Euro, wie die App es zeigt)
      expect(Math.round(money(o, patient({ zuzahlungJahr: 2026 })).eigen)).toBe(alt);
      expect(Math.round(money(o, patient({ zuzahlungJahr: 2027 })).eigen)).toBe(neu);
      // Der Preis bleibt oder folgt demselben Fall (Physiotherapie, lib/vertragspreise.ts), die Kasse zahlt den Rest
      for (const zuzahlungJahr of [2026, 2027] as const) {
        const m = money(o, patient({ zuzahlungJahr }));
        expect(m.total).toBe(o.totalJe?.[zuzahlungJahr] ?? o.total);
        expect(m.kasse + m.eigen).toBeCloseTo(m.total, 5);
      }
      // Kinder zahlen in beiden Fällen nichts zu
      expect(money(o, patient({ age: 12, zuzahlungJahr: 2026 })).eigen).toBe(0);
      expect(money(o, patient({ age: 12, zuzahlungJahr: 2027 })).eigen).toBe(0);
    }
  });

  it.each(THERAPIE)("%s, %s: %s, beide Fälle stehen in Rechnung, Schreiben und nächsten Schritten", (fach, anlass, id, alt, neu) => {
    const items = vorschlag(fach, anlass);
    const zeile = (brief: string) => brief.split("\n").find((z) => z.includes(`${option(items, id).name} (Kassenleistung mit Zuzahlung)`));
    const lage = zuzahlungLage(items, {}, patient({ zuzahlungJahr: 2026 }), DEZEMBER)!;
    expect(lage).toMatchObject({ arten: ["heilmittel"], fall: { art: "heilmittel", jahr: 2026 }, anders: { art: "heilmittel", jahr: 2027 }, mitBetrag: true });
    expect([lage.summe[2026], lage.summe[2027]].map((n) => Math.round(n))).toEqual([alt, neu]);
    expect(zuzahlungHinweisText(lage)).toBe(`${zuzahlungRegel("heilmittel")} Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.`);
    expect(zuzahlungSummeText(lage)).toBe(`Erste Behandlung ab 1.1.2027: ca. ${neu} €`);

    const brief = (jahr: 2026 | 2027, date: Date) => buildLetter({ items, choices: {}, patient: patient({ zuzahlungJahr: jahr }), patientName: "Frau Test", practiceName: "Praxis Test", date, fach });
    const b26 = brief(2026, DEZEMBER);
    expect(zeile(b26)).toMatch(new RegExp(`Ihr Eigenanteil ca\\. ${alt} € \\(bei erster Behandlung ab 1\\.1\\.2027: ca\\. ${neu} €\\)$`));
    expect(b26).toContain(`\nErste Behandlung ab 1.1.2027: ca. ${neu} €\n`);
    expect(b26).toContain(`Zum 1. Januar 2027 steigt die gesetzliche Zuzahlung. ${zuzahlungRegel("heilmittel")} Die Beträge hier gelten für eine erste Behandlung bis 31.12.2026.`);
    const b27 = brief(2027, JANUAR);
    expect(zeile(b27)).toMatch(new RegExp(`Ihr Eigenanteil ca\\. ${neu} €$`));
    expect(b27).not.toContain("Erste Behandlung ab 1.1.2027: ca.");
    expect(b27).toContain(`Zum 1. Januar 2027 ist die gesetzliche Zuzahlung gestiegen. ${zuzahlungRegel("heilmittel")} Die Beträge hier gelten für eine erste Behandlung ab 1.1.2027.`);

    const schritt = (jahr: 2026 | 2027, today: Date) =>
      buildNextSteps({ items, choices: {}, patient: patient({ zuzahlungJahr: jahr }), reportFinal: true, hasProposal: true, today, fach }).find((s) => s.id === "zuzahlung")?.detail;
    expect(schritt(2026, DEZEMBER)).toBe("10 % der Kosten plus 10 € je Verordnung, bei erster Behandlung ab 1.1.2027 plus 15 €");
    // Vorschlag aus dem Dezember, im Januar geöffnet: weiter 10 €
    expect(schritt(2026, JANUAR)).toBe("10 % der Kosten plus 10 € je Verordnung, bei erster Behandlung ab 1.1.2027 plus 15 €");
    expect(schritt(2027, JANUAR)).toBe("10 % der Kosten plus 15 € je Verordnung, bei erster Behandlung bis 31.12.2026 plus 10 €");
  });

  it("jede Leistung auf Verordnung mit Preis: genau 5 € Unterschied; jeder Zusatz: keiner; dazu 10 % eines neuen Preises", () => {
    let geprueft = 0;
    for (const fach of ["physio", "ergo", "logo", "podo"]) {
      for (const a of specialty(fach)!.anlaesse) {
        for (const o of vorschlag(fach, a.id).flatMap((i) => i.options)) {
          if (!o.zuzahlung) continue;
          const [alt, neu] = ([2026, 2027] as const).map((zuzahlungJahr) => money(o, patient({ zuzahlungJahr })).eigen);
          // Neue Vertragspreise gibt es nur in der Physiotherapie; in den anderen Fächern ändert sich allein der feste Betrag
          const teurer = o.totalJe ? o.totalJe[2027] - o.totalJe[2026] : 0;
          if (fach !== "physio") expect(teurer, `${fach}/${o.id}`).toBe(0);
          const fest = o.zuzahlung === "heilmittelZusatz" || o.total === 0 ? 0 : 5;
          expect(neu - alt, `${fach}/${o.id}`).toBeCloseTo(fest + teurer * 0.1, 5);
          geprueft++;
        }
      }
    }
    expect(geprueft).toBeGreaterThan(20);
  });

  it("Privatversicherte und Kinder: keine Regel, kein zweiter Betrag", () => {
    for (const p of [patient({ insurance: "PKV" }), patient({ age: 12 })]) {
      const items = vorschlag("physio", "ruecken", p);
      expect(zuzahlungLage(items, {}, p, DEZEMBER)).toBeNull();
      for (const o of items.flatMap((i) => i.options)) {
        expect(eigenImAnderenFall(o, p, DEZEMBER), o.id).toBeNull();
        expect(eigenSpaeter(o, p), o.id).toBeNull();
        expect(nurZuzahlung(o, p), o.id).toBe(false);
      }
    }
    // Alter unbekannt: gerechnet wie für Erwachsene
    expect(zuzahlungLage(vorschlag("physio", "ruecken"), {}, patient({ age: null }), DEZEMBER)).not.toBeNull();
  });

  it("ab Juli 2027 bleibt nur ein Satz mit den neuen Beträgen, die Auswahl der Praxis kann bleiben", () => {
    const items = vorschlag("physio", "ruecken");
    const juli = new Date("2027-07-05T10:00:00Z");
    expect(zuzahlungLage(items, {}, patient({ zuzahlungJahr: 2027 }), juli)).toBeNull();
    expect(zuzahlungLage(items, {}, patient({ zuzahlungJahr: 2027 }), juli, true)).toMatchObject({ arten: ["heilmittel"], fall: { jahr: 2027 } });
    const brief = buildLetter({ items, choices: {}, patient: patient({ zuzahlungJahr: 2027 }), patientName: "Frau Test", practiceName: "Praxis Test", date: juli, fach: "physio" });
    expect(brief).toContain("Für Leistungen auf Verordnung gilt bei Volljährigen die gesetzliche Zuzahlung: 10 % der Kosten plus 15 € je Verordnung.");
    expect(brief).not.toMatch(/31\.12\.2026/);
  });
});

describe("Hilfsmittel und Arzneimittel", () => {
  it("Hörgerät: es zählt der Tag der Abgabe", () => {
    const items = vorschlag("hoerakustik", "hoergeraet");
    const lage = zuzahlungLage(items, {}, patient({ zuzahlungJahr: 2026 }), DEZEMBER)!;
    expect(lage).toMatchObject({ arten: ["hilfsmittel"], mitBetrag: true, summe: { 2026: 10, 2027: 15 } });
    expect(zuzahlungHinweisText(lage)).toContain("Die Beträge hier gelten, wenn Sie das Hilfsmittel bis 31.12.2026 bekommen.");
    expect(zuzahlungSummeText(lage)).toBe("Hilfsmittel ab 1.1.2027 bekommen: ca. 15 €");
    // Mit Aufzahlung: nur die Zuzahlung ändert sich
    const plus = option(items, "hg_plus");
    expect(money(plus, patient({ zuzahlungJahr: 2026 })).eigen).toBe(910);
    expect(money(plus, patient({ zuzahlungJahr: 2027 })).eigen).toBe(915);
    expect(eigenSpaeter(plus, patient({ zuzahlungJahr: 2026 }))).toEqual({ bei: "bei Abgabe des Hilfsmittels ab 1.1.2027", eigen: 915 });
  });

  it("Kassenrezept in der Apotheke: es zählt der Tag, an dem das Rezept eingelöst wird", () => {
    const items = vorschlag("apotheke", "rezept");
    const lage = zuzahlungLage(items, {}, patient({ zuzahlungJahr: 2026 }), DEZEMBER)!;
    expect(lage).toMatchObject({ arten: ["arzneimittel"], mitBetrag: true, summe: { 2026: 5, 2027: 7.5 } });
    expect(zuzahlungHinweisText(lage)).toMatch(/an dem Sie das Rezept einlösen/);
  });

  it("Arzneimittel auf Rezept sind als solche markiert, kein Hilfsmittel darunter", () => {
    const mit = (art: string) => ALLE_SPECIALTIES.flatMap((s) => s.anlaesse.flatMap((a) => a.options.filter((o) => o.zuzahlung === art).map((o) => o.id)));
    expect(new Set(mit("arzneimittel"))).toEqual(new Set(["or_osteo_calcium_vitd", "rauchstopp_medikament", "rx_kasse", "uro_hwi_ab", "au_traenenersatz", "hno_slit"]));
    for (const id of mit("hilfsmittel")) expect(id).not.toMatch(/medikament|rx_|calcium|antibio|slit|traenenersatz/);
  });

  it("mehrere Arten zusammen (Urologie): je Art eine Regel", () => {
    const items = vorschlag("uro", "inkontinenz");
    const arten = zuzahlungArten(items.flatMap((i) => i.options.map((o) => o.zuzahlung)));
    expect(arten).toEqual(["heilmittel", "hilfsmittel"]);
    const lage = zuzahlungLage(items, {}, patient({ zuzahlungJahr: 2026 }), DEZEMBER)!;
    expect(lage.fall).toEqual({ art: "gemischt", jahr: 2026 });
    for (const a of arten) expect(zuzahlungHinweisText(lage)).toContain(zuzahlungRegel(a));
  });
});

describe("Leistung ohne hinterlegten Preis: die Zuzahlung steht in Worten da, nicht als 0 €", () => {
  it("in Schreiben und Summe", () => {
    const items = vorschlag("podo", "nagelspange");
    const o = items.flatMap((i) => i.options).find((x) => nurZuzahlung(x, patient()))!;
    expect(o).toMatchObject({ type: "kasse", total: 0 });
    const key = items.find((i) => i.options.includes(o))!.key;
    expect(summeOhneZuzahlung(items, { [key]: o.id }, patient())).toBe(true);
    const brief = buildLetter({ items, choices: { [key]: o.id }, patient: patient({ zuzahlungJahr: 2026 }), patientName: "Frau Test", practiceName: "Praxis Test", date: DEZEMBER, fach: "podo" });
    expect(brief).toContain(`${o.name} (Kassenleistung mit Zuzahlung): Ihr Eigenanteil ist die gesetzliche Zuzahlung`);
    expect(brief).toMatch(/^Summe Ihres Eigenanteils .*: ca\. \d+ € zuzüglich gesetzlicher Zuzahlung$/m);
    // Kinder zahlen wirklich nichts
    expect(nurZuzahlung(o, patient({ age: 12 }))).toBe(false);
  });
});

describe("Vorschläge aus dem Dezember ändern sich im Januar nicht still", () => {
  const input = eingabe("physio", "ruecken");
  const items = vorschlag("physio", "ruecken");
  const eigen = (p: { input: unknown; createdAt: Date }) => {
    const r = vorschlagLesen(p);
    if (!r.success) throw new Error("nicht lesbar");
    return summarize(items, {}, r.data.patient).eigen;
  };

  it("ohne gespeicherten Fall gilt der Tag, an dem der Vorschlag erstellt wurde", () => {
    for (const heute of [DEZEMBER, JANUAR, new Date("2027-05-01T10:00:00Z")]) {
      heuteIst(heute);
      expect(eigen({ input, createdAt: DEZEMBER })).toBe(28); // 10 % von 180 € plus 10 €
      expect(eigen({ input, createdAt: JANUAR })).toBeCloseTo(33.3, 5); // 10 % von 183 € plus 15 €
    }
  });

  it("der gewählte Fall bleibt, egal wann der Vorschlag entstand", () => {
    heuteIst(JANUAR);
    expect(eigen({ input: { ...input, patient: patient({ zuzahlungJahr: 2027 }) }, createdAt: DEZEMBER })).toBeCloseTo(33.3, 5);
    expect(eigen({ input: { ...input, patient: patient({ zuzahlungJahr: 2026 }) }, createdAt: JANUAR })).toBe(28);
  });

  it("die Eingabe nimmt nur 2026 und 2027 an und kommt ohne das Feld aus", () => {
    const mit = (zuzahlungJahr: unknown) => proposalInputSchema.safeParse({ ...input, patient: { ...patient(), zuzahlungJahr } }).success;
    expect([mit(2026), mit(2027), mit(undefined)]).toEqual([true, true, true]);
    expect([mit(2025), mit(2028), mit("2027")]).toEqual([false, false, false]);
    expect(vorschlagLesen({ input: { kaputt: true }, createdAt: DEZEMBER }).success).toBe(false);
  });

  it("computeProposal: Summe und Schreiben passen zum Datum oder zum gewählten Fall", () => {
    const rechne = (date: Date, zuzahlungJahr?: 2026 | 2027) =>
      computeProposal({ input: { ...input, patient: patient({ zuzahlungJahr }) }, choices: {}, prices: DEFAULT_PRICES, patientName: "Frau Test", practiceName: "Praxis", date });
    // Gerechnet wird im Januar, geschrieben ist der Vorschlag im Dezember
    heuteIst(JANUAR);
    expect(rechne(DEZEMBER).eigenanteilCent).toBe(2800);
    expect(rechne(DEZEMBER).letterText).toContain("Ihr Eigenanteil ca. 28 € (bei erster Behandlung ab 1.1.2027: ca. 33 €)");
    expect(rechne(JANUAR).eigenanteilCent).toBe(3330);
    expect(rechne(DEZEMBER, 2027).eigenanteilCent).toBe(3330);
    expect(rechne(DEZEMBER, 2027).letterText).toContain("Die Beträge hier gelten für eine erste Behandlung ab 1.1.2027.");
  });

  it("mitZuzahlungJahr füllt nur auf, was fehlt", () => {
    expect(mitZuzahlungJahr(patient(), DEZEMBER).zuzahlungJahr).toBe(2026);
    expect(mitZuzahlungJahr(patient(), JANUAR).zuzahlungJahr).toBe(2027);
    expect(mitZuzahlungJahr(patient({ zuzahlungJahr: 2026 }), JANUAR).zuzahlungJahr).toBe(2026);
  });
});

// Vertrag Ergotherapie nach § 125 Abs. 1 SGB V, § 8 Abs. 1: „Eine Zuzahlung für die ergotherapeutische Schiene sowie für die
// Übermittlung des Therapieberichts wird nicht erhoben.“ (Adresse: ZUZAHLUNG_QUELLEN.ergo)
describe("Ergotherapie: Schiene und Therapiebericht ohne Zuzahlung", () => {
  const schiene = specialty("ergo")!.anlaesse.flatMap((a) => a.options).find((o) => o.id === "ergo_schiene") as MedOption;

  it("die Schiene ist Kassenleistung ohne Zuzahlung, in Angabe und Texten", () => {
    expect(schiene.type).toBe("kasse");
    expect(schiene.zuzahlung).toBeUndefined();
    expect(schiene.benefits[0]).toBe("Kassenleistung ohne gesetzliche Zuzahlung");
    expect(schiene.ohneBetrag).toContain("Sie zahlen für die Schiene keine gesetzliche Zuzahlung.");
    expect(JSON.stringify(schiene)).not.toMatch(/mit gesetzlicher Zuzahlung|10 Prozent|10 %/);
  });

  it("mit einem Preis der Praxis bleibt der Eigenanteil 0 €, in beiden Fällen", () => {
    const items = vorschlag("ergo", "ergo_behandlung", patient(), { ergo_schiene: 80 });
    const o = option(items, "ergo_schiene");
    expect(o).toMatchObject({ total: 80, type: "kasse" });
    expect(o.zuzahlung).toBeUndefined();
    for (const zuzahlungJahr of [2026, 2027] as const) expect(money(o, patient({ zuzahlungJahr }))).toMatchObject({ kasse: 80, eigen: 0 });
    // Mit angekreuzter Schiene zahlt der Patient nur die Zuzahlung der Behandlung
    const key = items.find((i) => i.options.includes(o))!.key;
    expect(summarize(items, { [key]: o.id }, patient({ zuzahlungJahr: 2026 })).eigen).toBeCloseTo(69.3, 5);
    expect(summarize(items, { [key]: o.id }, patient({ zuzahlungJahr: 2027 })).eigen).toBeCloseTo(74.3, 5);
    expect(nurZuzahlung({ ...o, total: 0 }, patient())).toBe(false);
  });

  it("keine Leistung, die einen Bericht oder eine Schiene der Ergotherapie meint, trägt eine Zuzahlung", () => {
    for (const s of ALLE_SPECIALTIES.filter((x) => ["physio", "ergo", "logo", "podo"].includes(x.id)))
      for (const o of s.anlaesse.flatMap((a) => a.options)) if (/bericht|ergotherapeutische schiene/i.test(o.name)) expect(o.zuzahlung, `${s.id}/${o.id}`).toBeUndefined();
  });
});
