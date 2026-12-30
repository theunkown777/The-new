import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PatientProposalView } from "@/components/PatientProposalView";
import { DEFAULT_INSTALLMENTS } from "@/lib/installments";
import { patientBehandlungen, vorleseFolge } from "@/lib/patientBehandlungen";
import { PATIENT_LANGS, UI, uiFuer, type PatientLang } from "@/lib/patientI18n";
import { buildLetter, buildProposal, DEFAULT_PRICES, istBasis, type PatientFactors, type ProposalInput, type ProposalItem } from "@/lib/proposals";
import { SPECIALTIES } from "@/lib/specialties";
import { vorleseTeile } from "@/lib/vorlesen";

// Patientenansicht: Ein Kasten je Behandlung, die Zusätze stehen darunter. Vorher hatte jeder Zusatz einen eigenen Kasten
// mit demselben Titel (Physiotherapie, Rückenschmerzen: sieben gleiche Überschriften für eine Behandlung).

const patient = (x: Partial<PatientFactors> = {}): PatientFactors => ({ age: 45, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026, zuzahlungJahr: 2027, ...x });
const PATIENTEN = [patient(), patient({ age: 6 }), patient({ age: 72 }), patient({ insurance: "PKV", erstattungProzent: 50 })];
const vorschlag = (fach: string, anlaesse: string[], p = patient()) =>
  buildProposal({ teeth: {}, globals: {}, patient: p, fach, anlaesse } as ProposalInput, DEFAULT_PRICES).filter((i) => i.options.length > 0);
const ZAHN = buildProposal(
  { teeth: { "14": "fehlt", "25": "karies_gross" }, globals: { bruxismus: true, zahnstein: true }, patient: patient() } as unknown as ProposalInput,
  DEFAULT_PRICES,
).filter((i) => i.options.length > 0);

/** Alle Vorschläge aller sichtbaren Fächer: jeder Anlass einzeln und alle zusammen. */
const ALLE: { wo: string; items: ProposalItem[] }[] = [
  { wo: "zahn", items: ZAHN },
  ...SPECIALTIES.flatMap((s) =>
    PATIENTEN.flatMap((p) =>
      [...s.anlaesse.map((a) => [a.id]), s.anlaesse.map((a) => a.id)].map((ids) => ({ wo: `${s.id} ${ids.length > 1 ? "alle" : ids[0]} ${p.insurance} ${p.age}`, items: vorschlag(s.id, ids, p) })),
    ),
  ),
];
const paare = (items: ProposalItem[]) => items.flatMap((i) => i.options.map((o) => `${i.key}|${o.id}`));

describe("Behandlungen mit ihren Zusätzen", () => {
  it("verliert und verdoppelt in keinem Fach eine Möglichkeit", () => {
    expect(ALLE.length).toBeGreaterThan(300);
    let mitZusatz = 0;
    for (const { wo, items } of ALLE) {
      const b = patientBehandlungen(items);
      const danach = b.flatMap((x) => [x.haupt, ...x.zusaetze]);
      expect(paare(danach).sort(), wo).toEqual(paare(items).sort());
      expect(new Set(danach).size, wo).toBe(items.length);
      mitZusatz += b.filter((x) => x.zusaetze.length > 0).length;
    }
    expect(mitZusatz).toBeGreaterThan(100);
  });

  it("lässt die Behandlungen in ihrer Reihenfolge und stellt je Behandlung die Kassenleistungen nach vorn", () => {
    for (const { wo, items } of ALLE) {
      const b = patientBehandlungen(items);
      expect(b.map((x) => x.haupt), wo).toEqual(items.filter((i) => !i.zusatz));
      for (const { haupt, zusaetze } of b) {
        expect(zusaetze.every((z) => z.zusatz && z.hauptKey === haupt.key), wo).toBe(true);
        const kasse = zusaetze.map((z) => z.options.some(istBasis));
        expect(kasse, wo).toEqual([...kasse].sort((x, y) => Number(y) - Number(x)));
        for (const art of [true, false]) {
          const folge = (l: ProposalItem[]) => l.filter((z) => z.hauptKey === haupt.key && z.options.some(istBasis) === art).map((z) => z.key);
          expect(folge(zusaetze), wo).toEqual(folge(items));
        }
      }
    }
  });

  it("ein Zusatz ohne seine Hauptposition bleibt eine eigene Behandlung an seiner Stelle", () => {
    const items = vorschlag("physio", ["ruecken"]);
    const [haupt, erster, zweiter] = items;
    const { hauptKey: _weg, ...alt } = zweiter;
    const b = patientBehandlungen([erster, haupt, alt]);
    expect(b.map((x) => x.haupt.key)).toEqual([haupt.key, zweiter.key]);
    expect(b[0].zusaetze).toEqual([erster]);
    expect(patientBehandlungen([erster]).map((x) => x.haupt.key)).toEqual([erster.key]);
    expect(patientBehandlungen([])).toEqual([]);
  });
});

const ansicht = (items: ProposalItem[], x: { lang?: PatientLang; readOnly?: boolean; choices?: Record<string, string>; empfehlung?: Record<string, string>; fach?: string } = {}) =>
  renderToStaticMarkup(
    createElement(PatientProposalView, {
      token: "t", practiceName: "Praxis Beispiel", firstName: "Zofia", items, patient: patient(), initialChoices: x.choices ?? {}, empfehlung: x.empfehlung ?? {}, alreadyResponded: null,
      showJahresvergleich: false, tageBisStichtag: 2, expiresAt: "2027-01-15T10:00:00Z", installments: DEFAULT_INSTALLMENTS, lang: x.lang ?? "de", dental: false, fach: x.fach ?? "physio", readOnly: x.readOnly,
    }),
  );
const zahl = (html: string, muster: RegExp) => [...html.matchAll(muster)].length;

describe("Patientenansicht mit Zusätzen", () => {
  const items = vorschlag("physio", ["ruecken"]);
  const zusaetze = items.filter((i) => i.zusatz);
  const punkte = items.filter((i) => !i.zusatz).flatMap((i) => i.options);

  it("zeigt eine Behandlung einmal, mit allen Zusätzen unter einer Überschrift", () => {
    expect(zusaetze.length).toBeGreaterThan(3);
    const html = ansicht(items);
    expect(zahl(html, /<section[^>]*id="pos-/g)).toBe(1);
    expect(zahl(html, new RegExp(`>${items[0].title}</h2>`, "g"))).toBe(1);
    expect(zahl(html, /<h3[^>]*>Auf Wunsch zusätzlich<\/h3>/g)).toBe(1);
    for (const o of items.flatMap((i) => i.options)) expect(html).toContain(`value="${o.id}"`);
    expect(html).toMatch(new RegExp(`data-testid="schritt-geplant">1 Position<span[^>]*>Auf Wunsch zusätzlich: ${zusaetze.length}</span>`));
  });

  it("nennt die Zusätze mit denselben Worten wie der Brief an den Patienten und das Menü der Praxis", () => {
    const brief = buildLetter({ items, choices: {}, patient: patient(), patientName: "Zofia", practiceName: "Praxis Beispiel", date: new Date("2027-01-05T10:00:00Z"), fach: "physio" });
    expect(brief.split(`${UI.de.extras}: `).length - 1).toBe(zusaetze.length);
    expect(readFileSync("components/vorschlag/Punkt.tsx", "utf8")).toContain(`"${UI.de.extras}, kostet extra"`);
  });

  it("Zusätze sind Kästchen, Möglichkeiten einer Behandlung sind Punkte, nichts ist vorausgewählt", () => {
    const html = ansicht(items);
    expect(zahl(html, /<input type="checkbox"[^>]*name="a_ruecken__/g)).toBe(zusaetze.length);
    expect(zahl(html, /<input type="radio"[^>]*name="a_ruecken"/g)).toBe(punkte.length);
    expect(html).not.toMatch(/ checked=""/);
    const gewaehlt = ansicht(items, { choices: { [zusaetze[0].key]: zusaetze[0].options[0].id } });
    expect(zahl(gewaehlt, / checked=""/g)).toBe(1);
  });

  it("sagt einmal je Behandlung, dass Zusätze freiwillig sind, auch wenn schon einer gewählt ist", () => {
    for (const choices of [{}, { [zusaetze[0].key]: zusaetze[0].options[0].id }]) expect(zahl(ansicht(items, { choices }), new RegExp(UI.de.optional, "g"))).toBe(1);
    // Eine freiwillige Behandlung sagt auch nach der Wahl noch, wie man sie wieder abwählt.
    const sport = vorschlag("kardio", ["sportkardio"]).length ? vorschlag("kardio", ["sportkardio"]) : ALLE.find((x) => x.wo.startsWith("kardio") && x.items.some((i) => !i.zusatz && !i.options.some(istBasis)))!.items;
    const frei = sport.find((i) => !i.zusatz && !i.options.some(istBasis))!;
    const erster = ansicht([frei], { fach: "kardio" });
    const danach = ansicht([frei], { fach: "kardio", choices: { [frei.key]: frei.options[0].id } });
    for (const html of [erster, danach]) expect(html).toContain(UI.de.optional);
  });

  it("die Lese-Ansicht zeigt dieselben Möglichkeiten ohne Kästchen und ohne Aufforderung", () => {
    const html = ansicht(items, { readOnly: true });
    expect(html).toContain(">Auf Wunsch zusätzlich</h3>");
    expect(html).not.toContain(UI.de.optional);
    expect(zahl(html, /<input[^>]*disabled=""[^>]*class="sr-only"/g)).toBe(items.flatMap((i) => i.options).length);
    expect(html).not.toContain("accent-salbei-600");
  });

  it("die Überschrift steht in jeder Sprache und in Einfacher Sprache", () => {
    const titel = PATIENT_LANGS.map((l) => UI[l].extras);
    expect(new Set(titel).size).toBe(PATIENT_LANGS.length);
    for (const lang of PATIENT_LANGS) {
      const html = ansicht(items, { lang });
      expect(html, lang).toContain(`>${UI[lang].extras}</h3>`);
      if (lang !== "de") expect(html, lang).not.toContain("Auf Wunsch zusätzlich");
    }
    expect(uiFuer("de", true, "physio").extras).toBe("Das können Sie dazu wählen");
  });

  it("nennt den Ort eines Zusatzes, wenn er ein anderer ist als der seiner Behandlung", () => {
    const [haupt, zusatz] = items;
    const html = (where: string) => ansicht([haupt, { ...zusatz, where }]);
    expect(html("Oberkiefer")).toContain("Oberkiefer");
    expect(zahl(html(haupt.where), new RegExp(`>${haupt.where}<`, "g"))).toBe(1);
  });
});

describe("Vorlesen in der Reihenfolge der Ansicht", () => {
  const lies = (items: ProposalItem[], lang: PatientLang, zusatz?: Record<string, string>) =>
    vorleseTeile({ ueberschrift: "", items, patient: patient(), choices: {}, summe: null, lang, t: UI[lang], zusatz });

  it("liest den Titel der Behandlung einmal, dann einmal die Überschrift der Zusätze, mit der Stimme der Sprache", () => {
    const items = vorschlag("physio", ["ruecken"]);
    for (const lang of PATIENT_LANGS) {
      const extras = UI[lang].extras;
      const teile = lies(vorleseFolge(patientBehandlungen(items), extras), lang, { [extras]: extras });
      expect(teile.filter((x) => x.text === `${extras}.`), lang).toEqual([{ text: `${extras}.`, lang }]);
      const titel = lies([{ ...items[0], options: [items[0].options[0]] }], lang)[0].text;
      expect(teile.filter((x) => x.text === titel).length, lang).toBe(1);
    }
  });

  it("liest in jedem Fach dieselben Sätze wie vorher, nur in der Reihenfolge der Ansicht und ohne wiederholte Titel", () => {
    for (const { wo, items } of ALLE) {
      const titel = new Set(items.map((i) => i.title));
      const ohneTitel = (l: ProposalItem[]) => lies(l.map((i) => ({ ...i, title: "" })), "de").map((x) => x.text).sort();
      const neu = vorleseFolge(patientBehandlungen(items), "Auf Wunsch zusätzlich");
      expect(ohneTitel(neu), wo).toEqual(ohneTitel(items));
      expect(neu.filter((i) => titel.has(i.title)).length, wo).toBe(patientBehandlungen(items).length);
    }
  });
});
