import { describe, expect, it } from "vitest";
import { aufpreisSatz, type Aufpreis } from "@/lib/aufpreisSatz";
import {
  aufpreisGegenBasis,
  aufpreisText,
  auswahlHinweis,
  buildLetter,
  buildProposal,
  chosenOption,
  DEFAULT_PRICES,
  istFreiwillig,
  kasseZuerst,
  money,
  summarize,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
  type ProposalOption,
} from "@/lib/proposals";
import { istZahnVorschlag } from "@/lib/specialties";

// Aufpreis gegenüber der Kassen- bzw. Basisleistung (Plan 1.3): eine Regel für Zahn, Medizin und Therapie.
// Neutrale Preisangabe (§ 630c Abs. 3 BGB); eine IGeL ist nie „Kassenleistung plus Aufpreis“.

const gkv: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };
const pkv: PatientFactors = { ...gkv, insurance: "PKV" };

const items = (input: Omit<ProposalInput, "patient">, p: PatientFactors) => buildProposal({ ...input, patient: p }, DEFAULT_PRICES);

/** Aufpreis jeder Option eines Vorschlags, nach Options-ID. */
function aufpreise(input: Omit<ProposalInput, "patient">, p: PatientFactors): Record<string, Aufpreis | null> {
  const alle = items(input, p);
  const zahn = istZahnVorschlag(input.fach);
  const out: Record<string, Aufpreis | null> = {};
  for (const it of alle) for (const o of it.options) out[o.id] = aufpreisGegenBasis(it, o, p, { zahn, alle });
  return out;
}

const zahn = (teeth: ProposalInput["teeth"], globals: ProposalInput["globals"] = {}) => ({ teeth, globals });
const fach = (f: string, anlass: string) => ({ teeth: {}, globals: {}, fach: f, anlaesse: [anlass] });

describe("aufpreisGegenBasis: Zahn", () => {
  it("Füllungen: Aufpreis gegen die Kassenfüllung (16 karies_gross, 25 karies_klein)", () => {
    const a = aufpreise(zahn({ "16": "karies_gross" }), gkv);
    expect(a.fk).toBeNull();
    expect(a.komp).toEqual({ art: "mehr", betrag: 155, bezug: "kassenfuellung" });
    expect(a.inlay).toEqual({ art: "mehr", betrag: 805, bezug: "kassenfuellung" });
    expect(aufpreise(zahn({ "25": "karies_klein" }), gkv).komp).toEqual({ art: "mehr", betrag: 105, bezug: "kassenfuellung" });
  });

  it("PKV: Unterschied zur Basisleistung, ohne Kassenwort", () => {
    const a = aufpreise(zahn({ "16": "karies_gross" }), pkv);
    expect(a.fk).toBeNull();
    expect(a.komp).toEqual({ art: "mehr", betrag: 155, bezug: "basisleistung" });
    expect(aufpreisText(a.komp!)).toBe("Aufpreis: ca. 155 € mehr als die Basisleistung.");
  });

  it("Zahnersatz: gleichartige Krone gegen die Regelversorgung (GKV) bzw. Basisversorgung (PKV)", () => {
    for (const [p, bezug] of [[gkv, "regelversorgung"], [pkv, "basisversorgung"]] as const) {
      const alle = items(zahn({ "46": "zerstoert" }), p);
      const it = alle[0];
      const kr = it.options.find((o) => o.id === "kr")!;
      const krvk = it.options.find((o) => o.id === "krvk")!;
      const d = Math.round((money(krvk, p).eigen - money(kr, p).eigen) * 100) / 100;
      expect(d).toBeGreaterThan(100);
      expect(aufpreisGegenBasis(it, krvk, p, { zahn: true, alle })).toEqual({ art: "mehr", betrag: d, bezug });
      expect(aufpreisGegenBasis(it, kr, p, { zahn: true, alle })).toBeNull();
    }
  });

  it("Pfeilerzahn „in der Brücke enthalten“: keine Zeile", () => {
    for (const p of [gkv, pkv]) {
      const alle = items(zahn({ "36": "fehlt", "37": "zerstoert" }), p);
      const mitAnker = alle.filter((it) => it.options.some((o) => o.id === "anker"));
      expect(mitAnker.length).toBeGreaterThan(0);
      for (const it of mitAnker) expect(aufpreisGegenBasis(it, it.options.find((o) => o.id === "anker")!, p, { zahn: true, alle })).toBeNull();
    }
  });

  // Bleaching: „Tarifabhängig können Zahnzusatzversicherungen einen Teil der Kosten übernehmen.“ (Verbraucherzentrale), deshalb
  // PKV mit dem Tarif-Satz statt „Versicherungen erstatten das nicht.“
  it("Bleaching: ganz selbst gezahlt, PKV mit Hinweis auf den Tarif", () => {
    expect(aufpreise(zahn({}, { bleaching: true }), gkv).bl).toEqual({ art: "ohneKasse", betrag: 390, zuzahlungHinweis: false });
    expect(aufpreise(zahn({}, { bleaching: true }), pkv).bl).toEqual({ art: "tarif", betrag: 390, zusatz: false, ohneErstattung: false });
  });

  it("PZR neben der Zahnsteinentfernung: Privatleistung, nie „mehr“, auch bei Parodontitis", () => {
    expect(aufpreise(zahn({}, { zahnstein: true }), gkv).pzr).toEqual({ art: "ohneKasse", betrag: 110, zuzahlungHinweis: false });
    expect(aufpreise(zahn({}, { zahnstein: true, psi: true }), gkv).pzr).toEqual({ art: "ohneKasse", betrag: 110, zuzahlungHinweis: false });
    expect(aufpreise(zahn({}, { zahnstein: true, psi: true }), pkv).pzr).toEqual({ art: "tarif", betrag: 110, zusatz: false, ohneErstattung: false });
  });

  // Paket 2: jede Option statt Ausschlüsse (Plan 2.2 bis 2.5)
  it("Inlays aus Keramik und Gold, auch bei kleinem Defekt (16 karies_gross, 25 karies_klein)", () => {
    const g = aufpreise(zahn({ "16": "karies_gross" }), gkv);
    expect(g.goldinlay).toEqual({ art: "mehr", betrag: 865, bezug: "kassenfuellung" });
    const k = aufpreise(zahn({ "25": "karies_klein" }), gkv);
    expect(k.inlay).toEqual({ art: "mehr", betrag: 635, bezug: "kassenfuellung" });
    expect(k.goldinlay).toEqual({ art: "mehr", betrag: 705, bezug: "kassenfuellung" });
    expect(aufpreise(zahn({ "25": "karies_klein" }), pkv).goldinlay).toEqual({ art: "mehr", betrag: 705, bezug: "basisleistung" });
  });

  it("Krone an 46: Gold als Regel-Variante (Aufpreis = Legierung), Metallkeramik und Vollkeramik gegen die Regelversorgung", () => {
    const a = aufpreise(zahn({ "46": "zerstoert" }), gkv);
    expect(a.krgold).toEqual({ art: "mehr", betrag: 350, bezug: "regelversorgung" });
    expect(a.krvmk).toEqual({ art: "mehr", betrag: 451.61, bezug: "regelversorgung" });
    expect(a.krvk).toEqual({ art: "mehr", betrag: 651.61, bezug: "regelversorgung" });
    expect(aufpreisText(a.krgold!)).toBe("Aufpreis: ca. 350 € mehr als die Regelversorgung.");
    // Härtefall: Die Kasse trägt die Regelversorgung, nie die Legierung
    expect(aufpreise(zahn({ "46": "zerstoert" }), { ...gkv, haertefall: true }).krgold).toEqual({ art: "mehr", betrag: 350, bezug: "regelversorgung" });
    const p = aufpreise(zahn({ "46": "zerstoert" }), pkv);
    expect(p.krgold).toEqual({ art: "mehr", betrag: 350, bezug: "basisversorgung" });
    expect(p.krvmk).toEqual({ art: "mehr", betrag: 170, bezug: "basisversorgung" });
    expect(aufpreise(zahn({ "47": "teilkrone" }), gkv).tkgold).toEqual({ art: "mehr", betrag: 280, bezug: "regelversorgung" });
  });

  it("Wurzelbehandlung privat am Backenzahn und Fissurenversiegelung für Erwachsene: ganz selbst gezahlt", () => {
    expect(aufpreise(zahn({ "36": "wurzel" }), gkv).wkprivat).toEqual({ art: "ohneKasse", betrag: 650, zuzahlungHinweis: false });
    expect(aufpreise(zahn({ "36": "fissur" }), gkv).fv).toEqual({ art: "ohneKasse", betrag: 32, zuzahlungHinweis: false });
    expect(aufpreise(zahn({ "36": "fissur" }), pkv).fv).toEqual({ art: "tarif", betrag: 32, zusatz: false, ohneErstattung: false });
  });

  it("Metallkeramik-Brücke: Aufpreis gegen die Regelversorgung", () => {
    const a = aufpreise(zahn({ "36": "fehlt" }), gkv);
    expect(a.brvmk).toEqual({ art: "mehr", betrag: Math.round((2100 - 921.6) * 100) / 100, bezug: "regelversorgung" });
  });
});

describe("aufpreisGegenBasis: Medizin und Therapie", () => {
  it("Glaukom: IGeL neben der Kassenleistung ist „ohne Kassenanteil“, nie „mehr“", () => {
    const a = aufpreise(fach("augen", "glaukom"), gkv);
    expect(a.glaukom_kasse).toBeNull();
    expect(a.glaukom_igel).toEqual({ art: "ohneKasse", betrag: 40, zuzahlungHinweis: false });
    expect(a.glaukom_oct).toEqual({ art: "zusaetzlich", betrag: 60, mitKasse: true });
  });

  it("Hautkrebs: Zusatz zur Kassenleistung; unter 35 ohne Kassenleistung daneben", () => {
    expect(aufpreise(fach("haut", "hautkrebs"), gkv).auflicht).toEqual({ art: "zusaetzlich", betrag: 35, mitKasse: true });
    expect(aufpreise(fach("haut", "hautkrebs"), { ...gkv, age: 30 }).auflicht).toEqual({ art: "zusaetzlich", betrag: 35, mitKasse: false });
  });

  it("Podologie: Fußpflege ohne Verordnung mit Hinweis auf die Zuzahlung", () => {
    expect(aufpreise(fach("podo", "fuss"), gkv).fusspflege).toEqual({ art: "ohneKasse", betrag: 35, zuzahlungHinweis: true });
  });

  it("Hörgerät mit Aufzahlung: Kasse trägt einen Anteil, Aufpreis gegen die Kassenleistung", () => {
    expect(aufpreise(fach("hoerakustik", "hoergeraet"), gkv).hg_plus).toEqual({ art: "mehr", betrag: 900, bezug: "kassenleistung" });
  });

  it("Kostenlos (Hörtest im Fachgeschäft): keine Zeile", () => {
    expect(aufpreise(fach("hoerakustik", "hoertest_hk"), gkv).hk_test).toBeNull();
  });

  it("PKV Medizin: IGeL mit Hinweis auf den Tarif, Zusatz mit Präfix; Wahlleistung gegen eine Basis mit Preis wie beim Zahn", () => {
    const a = aufpreise(fach("augen", "glaukom"), pkv);
    expect(a.glaukom_kasse).toBeNull();
    expect(a.glaukom_igel).toEqual({ art: "tarif", betrag: 40, zusatz: false, ohneErstattung: false });
    expect(a.glaukom_oct).toEqual({ art: "tarif", betrag: 60, zusatz: true, ohneErstattung: false });
    // Vorher Tarif-Satz mit 1.650 €; jetzt der Unterschied zur Basisleistung (eine Regel für Zahn und Medizin)
    expect(aufpreise(fach("hoerakustik", "hoergeraet"), pkv).hg_plus).toEqual({ art: "mehr", betrag: 900, bezug: "basisleistung" });
    const k = aufpreise(fach("augen", "katarakt"), pkv);
    expect(k.kat_standard).toBeNull();
    expect(k.kat_torisch).toEqual({ art: "mehr", betrag: 700, bezug: "basisleistung" });
    expect(k.kat_multifokal).toEqual({ art: "mehr", betrag: 1400, bezug: "basisleistung" });
    // Basis ohne Preis (Standardrollator auf Rezept): kein Vergleich, Tarif-Satz
    expect(aufpreise(fach("sanitaetshaus", "mobilitaet"), pkv).sh_rollator_leicht?.art).toBe("tarif");
  });

  it("keine IGeL- oder Privatoption hat je „mehr“ (alle Fächer, GKV und PKV)", async () => {
    const { ALLE_SPECIALTIES } = await import("@/lib/specialties");
    for (const s of ALLE_SPECIALTIES) {
      for (const p of [gkv, pkv, { ...gkv, age: 19 }, { ...gkv, age: 70 }]) {
        const alle = items({ teeth: {}, globals: {}, fach: s.id, anlaesse: s.anlaesse.map((a) => a.id) }, p);
        for (const it of alle) {
          for (const o of it.options) {
            const a = aufpreisGegenBasis(it, o, p, { zahn: false, alle });
            if (o.type === "igel" || o.type === "privat") expect(a?.art, `${s.id}/${o.id}`).not.toBe("mehr");
          }
        }
      }
    }
  });
});

describe("aufpreisGegenBasis: Sonderfälle", () => {
  const opt = (o: Partial<ProposalOption> & Pick<ProposalOption, "id" | "type" | "total">): ProposalOption => ({ name: o.id, benefits: [], ...o });
  const punkt = (options: ProposalOption[]): ProposalItem => ({ key: "x", where: "", title: "", options, recommended: null, notes: [], excluded: [] });

  it("fester Satz statt Betrag", () => {
    const o = opt({ id: "a", type: "igel", total: 300, aufpreisFest: "Was Sie selbst zahlen, nennt Ihre Praxis." });
    expect(aufpreisGegenBasis(punkt([o]), o, gkv, { zahn: false })).toEqual({ art: "fest", text: "Was Sie selbst zahlen, nennt Ihre Praxis." });
  });

  it("Aufpreis-Typ ohne Kassenleistung im Punkt: ganz selbst", () => {
    const o = opt({ id: "rollator_plus", type: "mehrkosten", total: 120 });
    expect(aufpreisGegenBasis(punkt([o]), o, gkv, { zahn: false })).toEqual({ art: "ohneKasse", betrag: 120, zuzahlungHinweis: false });
  });

  it("Goldlegierung an der Regel-Variante: im Härtefall zahlt die Kasse nur die Regelversorgung", () => {
    const kr = opt({ id: "kr", type: "regel", total: 500, befunde: ["1.1"] });
    const gold = opt({ id: "krgold", type: "regel", total: 850, befunde: ["1.1"], legierung: 350 });
    const hf = { ...gkv, haertefall: true };
    expect(money(kr, hf).eigen).toBe(0);
    expect(money(gold, hf).eigen).toBe(350);
    expect(aufpreisGegenBasis(punkt([kr, gold]), gold, hf, { zahn: true })).toEqual({ art: "mehr", betrag: 350, bezug: "regelversorgung" });
    // Ohne Härtefall: derselbe Festzuschuss, also genau der Zuschlag mehr
    expect(aufpreisGegenBasis(punkt([kr, gold]), gold, gkv, { zahn: true })).toEqual({ art: "mehr", betrag: 350, bezug: "regelversorgung" });
  });
});

describe("Wortlaut (Plan 1.4 und 1.6)", () => {
  const t = (a: Aufpreis) => aufpreisSatz(a, (n) => `ca. ${n} €`);
  it("jede Art genau so", () => {
    expect(t({ art: "mehr", betrag: 155, bezug: "kassenfuellung" })).toBe("Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    expect(t({ art: "mehr", betrag: 1, bezug: "kassenleistung" })).toBe("Aufpreis: ca. 1 € mehr als die Kassenleistung.");
    expect(t({ art: "mehr", betrag: 1, bezug: "regelversorgung" })).toBe("Aufpreis: ca. 1 € mehr als die Regelversorgung.");
    expect(t({ art: "mehr", betrag: 1, bezug: "basisleistung" })).toBe("Aufpreis: ca. 1 € mehr als die Basisleistung.");
    expect(t({ art: "mehr", betrag: 1, bezug: "basisversorgung" })).toBe("Aufpreis: ca. 1 € mehr als die Basisversorgung.");
    expect(t({ art: "zusaetzlich", betrag: 35, mitKasse: true })).toBe("Zusätzlich zur Kassenleistung: Sie zahlen ca. 35 € selbst.");
    expect(t({ art: "zusaetzlich", betrag: 35, mitKasse: false })).toBe("Zusätzlich: Sie zahlen ca. 35 € selbst.");
    expect(t({ art: "ohneKasse", betrag: 40, zuzahlungHinweis: false })).toBe("Ohne Kassenanteil: Sie zahlen ca. 40 € ganz selbst.");
    expect(t({ art: "ohneKasse", betrag: 35, zuzahlungHinweis: true })).toBe(
      "Ohne Kassenanteil: Sie zahlen ca. 35 € ganz selbst. Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind."
    );
    expect(t({ art: "tarif", betrag: 40, zusatz: false, ohneErstattung: false })).toBe("Sie zahlen ca. 40 €. Ob Ihre Versicherung etwas erstattet, hängt von Ihrem Tarif ab.");
    expect(t({ art: "tarif", betrag: 60, zusatz: true, ohneErstattung: false })).toBe("Zusätzlich: Sie zahlen ca. 60 €. Ob Ihre Versicherung etwas erstattet, hängt von Ihrem Tarif ab.");
    expect(t({ art: "tarif", betrag: 390, zusatz: false, ohneErstattung: true })).toBe("Sie zahlen ca. 390 € selbst. Versicherungen erstatten das nicht.");
    expect(t({ art: "tarif", betrag: 390, zusatz: true, ohneErstattung: true })).toBe("Zusätzlich: Sie zahlen ca. 390 € selbst. Versicherungen erstatten das nicht.");
    expect(t({ art: "fest", text: "Fester Satz." })).toBe("Fester Satz.");
  });

  it("aufpreisText formatiert den Betrag in Euro", () => {
    expect(aufpreisText({ art: "ohneKasse", betrag: 1800, zuzahlungHinweis: false })).toBe("Ohne Kassenanteil: Sie zahlen ca. 1.800 € ganz selbst.");
  });

  it("Hinweis unter der Auswahl", () => {
    expect(auswahlHinweis({ pkv: false, kasse: true })).toBe("Danach sehen Sie alle Möglichkeiten mit Preis. Was die Kasse zahlt, steht immer zuerst.");
    expect(auswahlHinweis({ pkv: true, kasse: true })).toBe("Danach sehen Sie alle Möglichkeiten mit Preis. Die Basisleistung steht immer zuerst.");
    expect(auswahlHinweis({ pkv: false, kasse: false })).toBe("Danach sehen Sie alle Möglichkeiten mit Preis.");
  });

  it("keine werbenden Wörter", () => {
    const saetze = [
      ...(["kassenfuellung", "kassenleistung", "regelversorgung", "basisleistung", "basisversorgung"] as const).map((bezug) => t({ art: "mehr", betrag: 1, bezug })),
      t({ art: "zusaetzlich", betrag: 1, mitKasse: true }),
      t({ art: "ohneKasse", betrag: 1, zuzahlungHinweis: true }),
      t({ art: "tarif", betrag: 1, zusatz: true, ohneErstattung: false }),
      auswahlHinweis({ pkv: false, kasse: true }),
    ];
    for (const s of saetze) expect(s).not.toMatch(/besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i);
  });
});

describe("Vorauswahl ohne Kassenleistung", () => {
  it("die erste Kassenleistung steht an Position 0 und ist vorgewählt, sonst bleibt die Reihenfolge", () => {
    const opt = (id: string, type: ProposalOption["type"]): ProposalOption => ({ id, type, name: id, total: 10, benefits: [] });
    const it = kasseZuerst({ key: "x", where: "", title: "", options: [opt("a", "igel"), opt("b", "igel"), opt("k", "kasse"), opt("c", "igel")], recommended: "a", notes: [], excluded: [] });
    expect(it.options.map((o) => o.id)).toEqual(["k", "a", "b", "c"]);
    expect(it.recommended).toBe("k");
    const ohne = kasseZuerst({ key: "y", where: "", title: "", options: [opt("a", "igel"), opt("b", "igel")], recommended: "a", notes: [], excluded: [] });
    expect(ohne.options.map((o) => o.id)).toEqual(["a", "b"]);
    expect(ohne.recommended).toBeNull();
  });

  it("ohne Kassenleistung ist nichts gewählt und der Punkt ist freiwillig (Ästhetik, Bleaching)", () => {
    const [aesthetik] = items(fach("haut", "aesthetik"), gkv);
    expect(aesthetik.options.length).toBeGreaterThan(1);
    expect(chosenOption(aesthetik, {})).toBeNull();
    expect(istFreiwillig(aesthetik)).toBe(true);
    expect(chosenOption(aesthetik, { [aesthetik.key]: "peeling" })?.id).toBe("peeling");
    const [glaukom] = items(fach("augen", "glaukom"), gkv);
    expect(istFreiwillig(glaukom)).toBe(false);
    expect(chosenOption(glaukom, {})?.id).toBe("glaukom_kasse");
  });

  it("Bleaching zählt ohne Wahl nicht in die Summe, steht aber im Schreiben", () => {
    for (const p of [gkv, pkv]) {
      const alle = items(zahn({}, { bleaching: true }), p);
      expect(summarize(alle, {}, p).eigen).toBe(0);
      expect(summarize(alle, { gbleaching: "bl" }, p).eigen).toBe(390);
      const brief = buildLetter({ items: alle, choices: {}, patient: p, patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15") });
      expect(brief).toContain("a) Bleaching");
      expect(brief).toContain("Noch nicht entschieden.");
      expect(brief).toContain("Freiwillige Leistungen, die noch nicht gewählt sind, zählen in dieser Summe nicht mit.");
      expect(brief).toContain(p.insurance === "GKV" ? "      Ohne Kassenanteil: Sie zahlen ca. 390 € ganz selbst." : "      Sie zahlen ca. 390 €. Ob Ihre Versicherung etwas erstattet, hängt von Ihrem Tarif ab.");
    }
  });

  it("gewähltes Bleaching heißt im Schreiben besprochene Wahl", () => {
    const alle = items(zahn({}, { bleaching: true }), gkv);
    const brief = buildLetter({ items: alle, choices: { gbleaching: "bl" }, patient: gkv, patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15") });
    expect(brief).toContain("Besprochene Wahl: Bleaching");
    expect(brief).not.toContain("Freiwillige Leistungen, die noch nicht gewählt sind");
    expect(brief).toContain("Summe Ihres Eigenanteils bei der besprochenen Wahl: ca. 390 €");
  });

  it("„nicht gewünscht“ nimmt einen freiwilligen Punkt aus dem Schreiben", () => {
    const alle = items(zahn({}, { bleaching: true }), gkv);
    const brief = buildLetter({ items: alle, choices: { gbleaching: "-" }, patient: gkv, patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15") });
    expect(brief).not.toContain("Bleaching");
  });
});

describe("buildLetter: Aufpreis-Zeile unter jeder Option", () => {
  it("Zahn 16 karies_gross", () => {
    const alle = items(zahn({ "16": "karies_gross" }), gkv);
    const brief = buildLetter({ items: alle, choices: {}, patient: gkv, patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15") });
    const z = brief.split("\n");
    const komp = z.findIndex((l) => /^ {3}b\) Mehrschicht-Komposit/.test(l));
    expect(z[komp + 1]).toBe("      Aufpreis: ca. 155 € mehr als die Kassenfüllung.");
    expect(brief).toContain("      Aufpreis: ca. 805 € mehr als die Kassenfüllung.");
    // Die Kassenfüllung selbst hat keine Zeile
    const fk = z.findIndex((l) => /^ {3}a\) /.test(l));
    expect(z[fk + 1]).toMatch(/^ {3}b\) /);
  });

  it("Medizin: IGeL und nicht gewählte Zusatzleistung", () => {
    const alle = items(fach("augen", "glaukom"), gkv);
    const brief = buildLetter({ items: alle, choices: {}, patient: gkv, patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15"), fach: "augen" });
    expect(brief).toContain("      Ohne Kassenanteil: Sie zahlen ca. 40 € ganz selbst.");
    expect(brief).toContain("      Zusätzlich zur Kassenleistung: Sie zahlen ca. 60 € selbst.");
    expect(brief).not.toMatch(/mehr als die Kassenleistung/);
  });

  it("Therapie: Fußpflege mit Zuzahlungs-Satz", () => {
    const alle = items(fach("podo", "fuss"), gkv);
    const brief = buildLetter({ items: alle, choices: {}, patient: gkv, patientName: "Test", practiceName: "Praxis", date: new Date("2026-12-15"), fach: "podo" });
    expect(brief).toContain("Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind.");
  });
});
