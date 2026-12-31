// Entscheidung des Inhabers „Ja, alle Fächer“ (16.12.2026): Optionsnamen mit Fachwort bekommen im Vorschlags-Editor
// einen verständlichen Namen (lib/klareNamen.ts), das Fachwort steht klein darunter. `name` bleibt unverändert, die
// Patientenansicht zeigt weiter `name`.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { KLARE_NAMEN, klarerName, nameFuerScreenreader } from "@/lib/klareNamen";
import { buildProposal, DEFAULT_PRICES, type PatientFactors, type ProposalInput, type ProposalItem, type ProposalOption } from "@/lib/proposals";
import { ALLE_SPECIALTIES } from "@/lib/specialties";
import { FINDINGS, GLOBAL_FINDINGS, UPPER_TEETH, type FindingCode, type GlobalCode } from "@/lib/dentalFindings";
import { Punkt } from "@/components/vorschlag/Punkt";
import { PatientProposalView } from "@/components/PatientProposalView";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";

const basis: PatientFactors = { age: 46, insurance: "GKV", bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };
const patienten: PatientFactors[] = [null, 10, 16, 20, 30, 46, 70].flatMap((age) => (["GKV", "PKV"] as const).map((insurance) => ({ ...basis, age, insurance })));
const woerter = { person: "Patient", mitPerson: "mit dem Patienten", fuerPerson: "für den Patienten" };

const vorschlag = (input: Omit<ProposalInput, "patient">, p: PatientFactors) => buildProposal({ ...input, patient: p } as ProposalInput, DEFAULT_PRICES);

/** Zahn-Eingaben: jeder Befund an Front-, Eck-, Seiten- und Backenzahn, Lücken mit 3 und 4 Gliedern, Kiefer ohne Zähne. */
function zahnEingaben(): Omit<ProposalInput, "patient">[] {
  const out: Omit<ProposalInput, "patient">[] = [];
  const globals = Object.fromEntries(Object.keys(GLOBAL_FINDINGS).map((g) => [g, true])) as Record<GlobalCode, boolean>;
  for (const f of Object.keys(FINDINGS) as FindingCode[]) for (const z of [11, 13, 15, 16, 36]) out.push({ teeth: { [z]: f }, globals: {} });
  out.push({ teeth: {}, globals });
  for (const teeth of [
    { 36: "fehlt" }, { 36: "fehlt", 35: "fehlt" }, { 11: "fehlt" }, { 11: "fehlt", 21: "fehlt" }, { 12: "fehlt", 13: "zerstoert", 11: "stift" },
    { 36: "fehlt", 37: "fehlt" }, { 35: "fehlt", 36: "fehlt", 37: "fehlt" }, { 45: "fehlt", 46: "fehlt", 47: "fehlt", 44: "fehlt" },
    Object.fromEntries(UPPER_TEETH.map((z) => [z, "fehlt"])),
    Object.fromEntries(UPPER_TEETH.filter((z) => z !== 13 && z !== 23).map((z) => [z, "fehlt"])),
  ] as Record<string, FindingCode>[]) out.push({ teeth, globals: {} });
  return out;
}
const medEingaben = (): Omit<ProposalInput, "patient">[] =>
  ALLE_SPECIALTIES.map((s) => ({ teeth: {}, globals: {}, fach: s.id, anlaesse: s.anlaesse.map((a) => a.id) }));

/** Alle Optionen aller Fächer, gesetzlich und privat, in mehreren Altersstufen. */
function alleVorschlaege(): { items: ProposalItem[]; p: PatientFactors; zahn: boolean }[] {
  const out: { items: ProposalItem[]; p: PatientFactors; zahn: boolean }[] = [];
  for (const p of patienten) {
    for (const e of zahnEingaben()) out.push({ items: vorschlag(e, p), p, zahn: true });
    for (const e of medEingaben()) out.push({ items: vorschlag(e, p), p, zahn: false });
  }
  return out;
}
const VORSCHLAEGE = alleVorschlaege();
const OPTIONEN: { o: ProposalOption; p: PatientFactors }[] = VORSCHLAEGE.flatMap(({ items, p }) => items.flatMap((it) => it.options.map((o) => ({ o, p }))));

/** Wörter ohne Klammern und ohne die Kennzeichnung der Kasse am Ende (die bleiben wie im Namen). */
const kernWoerter = (klar: string) =>
  klar.replace(/\([^)]*\)/g, " ").replace(/, (Regelversorgung|Standardausführung)$/, "").replace(/, mit Stift$| und Stift$| mit Stift$/, "").split(/[\s,]+/).filter(Boolean);
const VERBOTEN = /besser|höherwertig|empfohlen|sinnvoll|nötig|meist|einfache|geringe/i;

describe("verständliche Namen: Wortlaut", () => {
  it("jeder verständliche Name ist kurz, ohne Wertung und anders als der Name", () => {
    const gesehen = new Set<string>();
    for (const { o } of OPTIONEN) {
      if (!o.klar || gesehen.has(o.klar)) continue;
      gesehen.add(o.klar);
      expect(kernWoerter(o.klar).length, o.klar).toBeLessThanOrEqual(6);
      expect(o.klar, o.klar).not.toMatch(VERBOTEN);
      expect(o.klar.toLocaleLowerCase("de-DE"), o.klar).not.toBe(o.name.toLocaleLowerCase("de-DE"));
      expect(o.klar, o.klar).not.toMatch(/^\s|\s$|\s{2}/);
    }
    expect(gesehen.size).toBeGreaterThan(80);
    for (const k of Object.values(KLARE_NAMEN)) {
      expect(kernWoerter(k).length, k).toBeLessThanOrEqual(6);
      expect(k, k).not.toMatch(VERBOTEN);
    }
  });

  it("jeder Eintrag gehört zu einer Option, die es im Katalog gibt (kein toter Eintrag)", () => {
    const namen = new Set(OPTIONEN.map(({ o }) => o.name));
    const fehlen = Object.keys(KLARE_NAMEN).filter((n) => !namen.has(n));
    expect(fehlen).toEqual([]);
  });

  it("Mengen in Klammern und die Kennzeichnung der Kasse bleiben wie im Namen", () => {
    for (const { o } of OPTIONEN) {
      if (!o.klar) continue;
      for (const einheit of o.name.match(/\((je [^)]+|\d+ (Einheiten|Termine|Behandlungen))\)/g) ?? []) expect(o.klar, o.name).toContain(einheit);
      for (const kennz of o.name.match(/, (Regelversorgung|Standardausführung)$/g) ?? []) expect(o.klar.endsWith(kennz), o.name).toBe(true);
      const glieder = o.name.match(/(\d+) Glieder/);
      if (glieder) expect(o.klar, o.name).toContain(`${glieder[1]} Glieder`);
    }
  });

  it("alle Angaben in Klammern bleiben wie im Namen (z. B. „(Beleggeburt)“)", () => {
    for (const { o } of OPTIONEN) {
      if (!o.klar) continue;
      for (const klammer of o.name.match(/\([^)]*\)/g) ?? []) {
        // „(selbstadhäsiv)“ und „(verblendet)“ sind das Fachwort selbst; Glieder prüft der Test oben.
        if (/selbstadhäsiv|verblendet|Glieder|Modellguss|DiGA|Noiser|Laktose|orale Impfung|Vitamin D/.test(klammer)) continue;
        expect(o.klar, o.name).toContain(klammer);
      }
    }
  });

  it("der verständliche Name wiederholt keinen Stichpunkt der Karte", () => {
    // Wörter ab 4 Buchstaben ohne Endung (-en, -er, -e, -n, -s) und ohne kleine Füllwörter; „gleich“: jedes Wort des
    // verständlichen Namens steht auch im Stichpunkt.
    const FUELL = new Set(["nach", "über", "durch", "ohne", "eine", "einen"]);
    const woerter = (t: string) => new Set(t.toLocaleLowerCase("de-DE").replace(/\([^)]*\)/g, " ").split(/[^a-zäöüß]+/).filter((w) => w.length > 3 && !FUELL.has(w)).map((w) => w.replace(/(en|er|e|n|s)$/, "")));
    const gleich = (klar: string, stichpunkt: string) => {
      const k = [...woerter(klar)];
      const st = woerter(stichpunkt);
      return k.length > 0 && k.every((w) => st.has(w));
    };
    expect(gleich("Versiegelung der Kauflächen-Rillen", "Versiegelung der Rillen auf der Kaufläche")).toBe(true);
    expect(gleich("Behandlung durch leitende Ärztinnen und Ärzte", "Behandlung durch die leitenden Ärztinnen und Ärzte")).toBe(true);
    expect(gleich("Kunstnagel (je Nagel)", "Kunstnagel nach Nagelverlust")).toBe(true);
    const treffer = new Set<string>();
    for (const { o } of OPTIONEN) {
      if (!o.klar) continue;
      for (const b of o.benefits) if (gleich(o.klar, b)) treffer.add(`${o.klar} / ${b}`);
    }
    expect([...treffer]).toEqual([]);
  });

  it("ohne verständlichen Namen, wo der Stichpunkt das Fachwort schon erklärt oder die Bedeutung nicht sicher ist", () => {
    for (const name of [
      "Fissurenversiegelung", "Wahlärztliche Behandlung (geschätzt für den Aufenthalt)", "Sportphysiotherapie (je Sitzung)", "Zusätzlich OCT des Sehnervs",
      "OCT zur Behandlung bei feuchter AMD oder diabetischem Makulaödem", "OCT der Netzhaut zur Früherkennung einer feuchten AMD",
      "Lidkorrektur bei Einschränkung des Gesichtsfelds", "HPV-Test vor dem 35. Lebensjahr", "HPV-Impfung als Erwachsene (je Dosis)",
      "HPV-Impfung nach STIKO (9 bis 14 Jahre, Nachholimpfung bis 17)", "Hyaluronsäure-Injektion ins Knie (je Spritze)",
      "Augenlasern mit Lentikelextraktion (je Auge)", "Hirnleistungstraining ohne Verordnung (10 Einheiten)", "Hirnleistungstraining auf Verordnung (10 Einheiten)",
      "Sensomotorisch-perzeptive Behandlung auf Verordnung (10 Einheiten)", "Nagelprothetik (je Nagel)",
    ]) expect(klarerName({ id: "x", name }), name).toBeUndefined();
    for (const k of Object.values(KLARE_NAMEN)) expect(k, k).not.toMatch(/ganzheitlich/i);
  });

  it("Privatversicherte lesen kein Kassenwort im verständlichen Namen", () => {
    for (const { o, p } of OPTIONEN) if (p.insurance === "PKV" && o.klar) expect(o.klar, o.name).not.toMatch(/Kass/);
  });

  it("Beispiele aus allen Fächern", () => {
    expect(klarerName({ id: "fk", name: "Kassenfüllung (selbstadhäsiv)" })).toBe("Kassenfüllung, selbsthaftend");
    expect(klarerName({ id: "inlay", name: "Keramik-Inlay" })).toBe("Einlagefüllung aus Keramik");
    expect(klarerName({ id: "krvmk", name: "Vollverblendete Metallkeramik-Krone mit Stiftaufbau" })).toBe("Metallkrone, rundum mit Keramik, mit Stift");
    expect(klarerName({ id: "krgold", name: "Verblendete Krone auf Goldlegierung mit Stiftaufbau, Regelversorgung" })).toBe("Goldkrone mit Keramikschicht und Stift, Regelversorgung");
    expect(klarerName({ id: "kr", name: "Krone mit Stiftaufbau, Standardausführung" })).toBe("Krone mit Stift, Standardausführung");
    expect(klarerName({ id: "brvmk", name: "Metallkeramik-Brücke (4 Glieder, verblendet)" })).toBe("Metallbrücke mit Keramikschicht (4 Glieder)");
    expect(klarerName({ id: "impl", name: "3 Implantate mit Kronen" })).toBe("3 künstliche Zahnwurzeln mit Kronen");
    expect(klarerName({ id: "osteopathie", name: "Osteopathie (je Sitzung)" })).toBe("Behandlung mit den Händen (je Sitzung)");
    expect(klarerName({ id: "mehrschicht", name: "Mehrschicht-Komposit, adhäsiv" })).toBe("Kunststofffüllung in Schichten, mit Haftvermittler");
    expect(klarerName({ id: "he_rufb", name: "Rufbereitschaftspauschale (Beleggeburt)" })).toBe("Erreichbarkeit der Hebamme zur Geburt (Beleggeburt)");
    expect(klarerName({ id: "mammo_screening", name: "Mammographie-Screening" })).toBe("Röntgen der Brust zur Früherkennung");
    // Schon verständlich: kein verständlicher Name.
    for (const name of ["Krone, Regelversorgung", "Goldkrone, Regelversorgung", "Brücke, Regelversorgung", "Metallkeramik-Brücke", "Professionelle Zahnreinigung", "Wurzelbehandlung, Kassenleistung", "Krankengymnastik auf Verordnung (6 Einheiten)"]) {
      expect(klarerName({ id: "x", name }), name).toBeUndefined();
    }
    // Eigene Leistungen der Praxis: Name der Praxis, kein Name von Sorrida.
    expect(klarerName({ id: "eigen_1", name: "Osteopathie (je Sitzung)" })).toBeUndefined();
    // Privat: kein Kassenwort.
    expect(klarerName({ id: "richtlinie", name: "Richtlinienpsychotherapie nach Sprechstunde" }, true)).toBeUndefined();
  });

  it("der Feldwert name bleibt unverändert (Schlüssel für Übersetzung, Schreiben, Einwilligung)", () => {
    const items = vorschlag({ teeth: { "16": "karies_gross" }, globals: { bleaching: true } }, basis);
    const namen = items.flatMap((it) => it.options.map((o) => o.name));
    expect(namen).toEqual(expect.arrayContaining(["Kassenfüllung (selbstadhäsiv)", "Keramik-Inlay", "Gold-Inlay", "Mehrschicht-Komposit, adhäsiv", "Bleaching"]));
  });
});

describe("verständliche Namen: Anzeige im Vorschlags-Editor", () => {
  const dekodiert = (html: string) => html.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");

  it("groß der verständliche Name, klein „Fachbegriff:“ und der bisherige Name; das Auswahlfeld nennt beide", () => {
    let geprueft = 0;
    for (const { items, p, zahn } of VORSCHLAEGE.filter((v) => v.p.age === 46 || v.p.age === 10)) {
      for (const item of items.filter((i) => !i.zusatz || !items.some((h) => h.key === i.hauptKey))) {
        const zusaetze = items.filter((z) => z.zusatz && z.hauptKey === item.key);
        const html = dekodiert(renderToStaticMarkup(createElement(Punkt, {
          item, zusaetze, alle: items, choices: {}, onWahl: () => {}, gesperrt: false, factors: p, zahn, gespraech: false, jahr: 2026, zeigeVergleich: false, woerter,
        })));
        for (const o of [item, ...zusaetze].flatMap((it) => it.options)) {
          if (!o.klar) {
            expect(html, o.name).toContain(`aria-label="${o.name}, `);
            continue;
          }
          // Zugänglicher Name: erst verständlich, dann das Fachwort; der alte Name kommt darin vor (Suche in e2e und Tests).
          expect(html, o.name).toContain(`aria-label="${o.klar}, Fachbegriff: ${o.name}, `);
          expect(nameFuerScreenreader(o)).toContain(o.name);
          expect(html, o.name).toContain(`>${o.klar}</span>`);
          // Name gleich dem Titel des Punkts: Das Fachwort steht schon im Kopf.
          const imKopf = html.includes(`>${o.name}</h3>`);
          if (!imKopf) expect(html, o.name).toMatch(new RegExp(`text-slate-600"[^>]*>Fachbegriff: (<!-- -->)?${o.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</span>`));
          geprueft++;
        }
      }
    }
    expect(geprueft).toBeGreaterThan(100);
  });

  it("die Patientenansicht zeigt weiter den bisherigen Namen und keinen verständlichen Namen", () => {
    const items = vorschlag({ teeth: { "16": "karies_gross" }, globals: { bleaching: true } }, basis);
    const ansicht = dekodiert(renderToStaticMarkup(createElement(PatientProposalView, {
      token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items: items.filter((i) => i.options.length > 0), patient: basis, initialChoices: {}, empfehlung: {},
      alreadyResponded: null, showJahresvergleich: false, tageBisStichtag: 16, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: "de", dental: true,
    })));
    expect(ansicht).toContain("Keramik-Inlay");
    for (const klar of ["Einlagefüllung aus Keramik", "Zahnaufhellung", "Kassenfüllung, selbsthaftend", "Fachbegriff:"]) expect(ansicht, klar).not.toContain(klar);
  });
});
