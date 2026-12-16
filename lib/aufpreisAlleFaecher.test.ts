// Endprüfung je Fach (Plan Paket 4): In jeder Behandlung jedes Fachs erscheint jede Option, die Kassen- bzw.
// Basisleistung steht zuerst und ist allein vorgewählt, und jede Option mit Eigenanteil hat die neutrale
// Aufpreis-Zeile (lib/proposals.ts aufpreisGegenBasis, eine Regel für Zahn, Medizin und Therapie).
// Dieselbe Prüfung mit Ausgabe je Fach: Arbeitsordner des Auftrags, endpruefung.ts.
import { describe, expect, it } from "vitest";
import type { Aufpreis } from "@/lib/aufpreisSatz";
import { FINDINGS, GLOBAL_FINDINGS, type FindingCode, type GlobalCode } from "@/lib/dentalFindings";
import { passtZuPerson } from "@/lib/fachprofile";
import {
  aufpreisGegenBasis,
  buildProposal,
  chosenOption,
  DEFAULT_PRICES,
  istBasis,
  money,
  summarize,
  type PatientFactors,
  type ProposalInput,
  type ProposalItem,
} from "@/lib/proposals";
import { DENTAL_ID, SPECIALTY_IDS, specialty, type MedOption } from "@/lib/specialties";

const ALTER: (number | null)[] = [10, 17, 19, 30, 46, 60, 80, null];
/** Für die Altersgrenzen zusätzlich die Ränder. */
const RAENDER: (number | null)[] = [9, 10, 14, 17, 18, 19, 20, 21, 22, 29, 30, 34, 35, 44, 45, 46, 49, 50, 59, 60, 75, 76, 80, null];
const GESCHLECHT = ["W", "M"] as const;
const patient = (age: number | null, insurance: "GKV" | "PKV"): PatientFactors => ({ age, insurance, bonusYears: 10, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 });
const PATIENTEN = ALTER.flatMap((a) => [patient(a, "GKV"), patient(a, "PKV")]);

const ZAEHNE = [11, 13, 14, 15, 16, 25, 35, 36, 45, 46, 47, 18];
const BEFUNDE = Object.keys(FINDINGS) as FindingCode[];
const ALLGEMEIN = Object.keys(GLOBAL_FINDINGS) as GlobalCode[];
/** Eigene Leistungen für „andere“: eine Kassen- und eine Selbstzahlerleistung im selben Anlass, eine Selbstzahlerleistung allein. */
const EIGENE = [
  { id: "k1", anlass: "Beratung", name: "Beratung auf Kasse", price: 0, kasse: true },
  { id: "s1", anlass: "Beratung", name: "Beratung ohne Anlass", price: 50 },
  { id: "s2", anlass: "Wunschleistung", name: "Wunschleistung", price: 80 },
];

/** Unabhängig von lib/medicalProposals.ts: ob eine Datenoption bei diesem Alter angeboten werden darf. */
function zulaessig(o: MedOption, age: number | null): boolean {
  if (age == null) return true;
  if (o.zeigenAbAlter != null && age < o.zeigenAbAlter) return false;
  if (o.zeigenBisAlter != null && age > o.zeigenBisAlter) return false;
  if (o.nurKasse && ((o.kasseAbAlter != null && age < o.kasseAbAlter) || (o.kasseBisAlter != null && age > o.kasseBisAlter))) return false;
  return true;
}

/** Ohne belegbaren Beispielbetrag (ohneBetrag, Preis 0): keine Karte, sondern ein Satz am Punkt, bis die Praxis einen Preis einträgt. */
const ohneKarte = (o: MedOption) => !!o.ohneBetrag && o.price < 0.5;

/** Regeln 2 bis 4 für einen Vorschlag; Fehlertexte. */
function regeln(items: ProposalItem[], p: PatientFactors, zahn: boolean, wo: string): { fehler: string[]; arten: Aufpreis["art"][] } {
  const fehler: string[] = [];
  const arten: Aufpreis["art"][] = [];
  for (const it of items) {
    const basis = it.options.find(istBasis);
    // 2. Basis an Position 0; Vorauswahl nur Basis oder nichts
    if (basis && !it.zusatz && it.options[0] !== basis) fehler.push(`${wo} ${it.key}: Basis nicht an Position 0`);
    const rec = it.options.find((o) => o.id === it.recommended);
    if (it.recommended !== null && !(rec && istBasis(rec))) fehler.push(`${wo} ${it.key}: Vorauswahl ${it.recommended} ist keine Basis`);
    const gewaehlt = chosenOption(it, {});
    if (gewaehlt && !istBasis(gewaehlt)) fehler.push(`${wo} ${it.key}: ohne Wahl gilt ${gewaehlt.id}`);
    if (!zahn && it.excluded.length) fehler.push(`${wo} ${it.key}: excluded ${it.excluded.join(" | ")}`);
    for (const o of it.options) {
      const a = aufpreisGegenBasis(it, o, p, { zahn, alle: items });
      if (a) arten.push(a.art);
      // 3. Jede Option mit Eigenanteil außer der Basis (und weiteren Kassenleistungen bei GKV) hat eine Zeile
      const eigen = money(o, p).eigen;
      const ohneZeileErlaubt = o === basis || o.id === "anker" || (p.insurance === "GKV" && o.type === "kasse");
      if (eigen >= 0.5 && !ohneZeileErlaubt && !a) fehler.push(`${wo} ${it.key} ${o.id}: Eigenanteil ${eigen} ohne Aufpreis-Zeile`);
      // 4. Eine IGeL oder Privatleistung ist nie „mehr als die Kassenleistung“
      if ((o.type === "igel" || o.type === "privat") && a?.art === "mehr") fehler.push(`${wo} ${o.id}: IGeL/privat mit „mehr“`);
    }
  }
  return { fehler, arten };
}

const PRUEF_ALTERSGRENZEN: { id: string; anlass: [string, string]; da: (a: number) => boolean; kasse: (a: number) => boolean }[] = [
  // § 24a SGB V: Beratung und Verordnung der Pille bleiben in jedem Alter Kassenleistung, nur das Mittel zahlt die Frau ab 22.
  { id: "gyn_pille", anlass: ["gyn", "verhuetung"], da: () => true, kasse: () => true },
  // Spirale und Stäbchen: bis 21 zahlt die Kasse das Mittel (Kassenleistung ohne Betrag), danach Selbstzahlerleistung.
  { id: "gyn_spirale", anlass: ["gyn", "verhuetung"], da: () => true, kasse: (a) => a <= 21 },
  { id: "gyn_staebchen", anlass: ["gyn", "verhuetung"], da: () => true, kasse: (a) => a <= 21 },
  { id: "gyn_hpv_kasse", anlass: ["gyn", "hpv"], da: (a) => a <= 17, kasse: () => true },
  { id: "gyn_hpv_privat", anlass: ["gyn", "hpv"], da: (a) => a >= 18, kasse: () => false },
  { id: "kfu_gyn", anlass: ["gyn", "krebsvorsorge"], da: (a) => a >= 20, kasse: () => true },
  { id: "ha_impf_gs", anlass: ["hausarzt", "impfen"], da: (a) => a >= 50, kasse: (a) => a >= 60 },
  { id: "mammo_screening", anlass: ["radiologie", "mamma"], da: (a) => a >= 50 && a <= 75, kasse: () => true },
  { id: "checkup35", anlass: ["hausarzt", "checkup"], da: () => true, kasse: (a) => a >= 18 },
  { id: "hks", anlass: ["haut", "hautkrebs"], da: () => true, kasse: (a) => a >= 35 },
  { id: "brust_tast", anlass: ["gyn", "brust"], da: () => true, kasse: (a) => a >= 30 },
  { id: "prostata_tast", anlass: ["uro", "prostata"], da: () => true, kasse: (a) => a >= 45 },
  { id: "koloskopie", anlass: ["gastro", "darm"], da: () => true, kasse: (a) => a >= 50 },
  { id: "ifobt", anlass: ["gastro", "darm"], da: () => true, kasse: (a) => a >= 50 },
];

describe("Endprüfung je Fach: jede Option, Basis zuerst, Aufpreis-Zeile", () => {
  it("prüft genau die 31 Fächer aus SPECIALTY_IDS", () => {
    expect(SPECIALTY_IDS).toHaveLength(31);
    expect(new Set(SPECIALTY_IDS).size).toBe(31);
  });

  it("Zahnmedizin: jede Option je Befund, nur der fehlende Weisheitszahn ohne Möglichkeit", () => {
    const fehler: string[] = [];
    const arten = new Set<string>();
    for (const p of PATIENTEN) {
      const faelle: Omit<ProposalInput, "patient">[] = [
        ...ZAEHNE.flatMap((n) => BEFUNDE.map((f) => ({ teeth: { [String(n)]: f }, globals: {} }))),
        ...ALLGEMEIN.map((g) => ({ teeth: {}, globals: { [g]: true } })),
        { teeth: { "36": "fehlt", "37": "fehlt" }, globals: {} },
        { teeth: { "34": "fehlt", "35": "fehlt", "36": "fehlt", "37": "fehlt" }, globals: {} },
      ];
      for (const f of faelle) {
        const items = buildProposal({ ...f, patient: p }, DEFAULT_PRICES);
        const wo = `zahn ${JSON.stringify(f.teeth)}${JSON.stringify(f.globals)} ${p.insurance} ${p.age}`;
        const r = regeln(items, p, true, wo);
        fehler.push(...r.fehler);
        r.arten.forEach((a) => arten.add(a));
        for (const it of items) if (it.excluded.length && !(/^t[1-4]8$/.test(it.key) && it.options.length === 0)) fehler.push(`${wo} ${it.key}: excluded ${it.excluded.join(" | ")}`);
      }
    }
    expect(fehler).toEqual([]);
    // „zusaetzlich“: Zusatz-Position zur Kassenleistung (klinische Funktionsanalyse neben der Aufbissschiene)
    expect([...arten].sort()).toEqual(["mehr", "ohneKasse", "tarif", "zusaetzlich"]);
  });

  it("andere: eigene Kassenleistung zuerst, eigene Selbstzahlerleistung mit Zeile", () => {
    const fehler: string[] = [];
    for (const p of PATIENTEN) {
      const items = buildProposal({ teeth: {}, globals: {}, patient: p, fach: "andere", anlaesse: EIGENE.map((e) => `eigen_${e.id}`), med: { custom: EIGENE } }, DEFAULT_PRICES);
      fehler.push(...regeln(items, p, false, `andere ${p.insurance} ${p.age}`).fehler);
      expect(items.flatMap((i) => i.options.map((o) => o.id)).sort()).toEqual(["eigen_k1", "eigen_s1", "eigen_s2"]);
    }
    expect(fehler).toEqual([]);
  });

  for (const fach of SPECIALTY_IDS.filter((id) => id !== DENTAL_ID && id !== "andere")) {
    it(`${fach}: jeder Anlass einzeln und alle zusammen`, () => {
      const s = specialty(fach);
      expect(s, fach).not.toBeNull();
      const fehler: string[] = [];
      for (const p of PATIENTEN) {
        // 1. Jede zulässige Datenoption kommt an (jeder Anlass einzeln)
        for (const a of s!.anlaesse) {
          const items = buildProposal({ teeth: {}, globals: {}, patient: p, fach, anlaesse: [a.id] }, DEFAULT_PRICES);
          const wo = `${fach}/${a.id} ${p.insurance} ${p.age}`;
          // Leistungen nur der gesetzlichen Kasse (nurGkv) fehlen bei Privatversicherten.
          const soll = a.options.filter((o) => zulaessig(o, p.age) && !ohneKarte(o) && !(p.insurance === "PKV" && o.nurGkv)).map((o) => o.id).sort();
          const ist = items.flatMap((i) => i.options.map((o) => o.id)).sort();
          if (JSON.stringify(soll) !== JSON.stringify(ist)) fehler.push(`${wo}: Optionen ${ist.join(",")} statt ${soll.join(",")}`);
          for (const o of a.options.filter((x) => !zulaessig(x, p.age) && x.nurKasse)) {
            const satz = p.insurance === "PKV" ? o.ausserhalbSatzPkv ?? o.ausserhalbSatz : o.ausserhalbSatz;
            if (!items[0]?.notes.some((n) => n.kind === "info" && n.text === satz)) fehler.push(`${wo}: Satz außerhalb der Grenze fehlt (${o.id})`);
          }
          for (const o of a.options.filter((x) => zulaessig(x, p.age) && ohneKarte(x))) {
            const satz = p.insurance === "PKV" ? o.ohneBetragPkv ?? o.ohneBetrag : o.ohneBetrag;
            if (!items[0]?.notes.some((n) => n.kind === "info" && n.text === satz)) fehler.push(`${wo}: Satz ohne Betrag fehlt (${o.id})`);
          }
          fehler.push(...regeln(items, p, false, wo).fehler);
        }
        // Alle passenden Anlässe zusammen, je Geschlecht
        for (const g of GESCHLECHT) {
          const anlaesse = s!.anlaesse.filter((a) => passtZuPerson(a, { geschlecht: g, alter: p.age })).map((a) => a.id);
          const items = buildProposal({ teeth: {}, globals: {}, patient: p, fach, anlaesse }, DEFAULT_PRICES);
          fehler.push(...regeln(items, p, false, `${fach} alle ${g} ${p.insurance} ${p.age}`).fehler);
        }
      }
      expect(fehler).toEqual([]);
    });
  }

  it("Altersgrenzen der Kassenleistungen (Ränder)", () => {
    const fehler: string[] = [];
    for (const g of PRUEF_ALTERSGRENZEN) {
      for (const age of RAENDER) {
        const items = buildProposal({ teeth: {}, globals: {}, patient: patient(age, "GKV"), fach: g.anlass[0], anlaesse: [g.anlass[1]] }, DEFAULT_PRICES);
        const o = items.flatMap((i) => i.options).find((x) => x.id === g.id);
        const da = age == null || g.da(age);
        if (!!o !== da) fehler.push(`${g.id} mit ${age}: ${o ? "da" : "fehlt"}, erwartet ${da ? "da" : "fehlt"}`);
        // Alter unbekannt: Typ wie in den Daten (die Grenze steht als Hinweis dabei)
        const roh = specialty(g.anlass[0])!.anlaesse.find((a) => a.id === g.anlass[1])!.options.find((x) => x.id === g.id)!;
        const typ = age == null ? roh.type : g.kasse(age) ? "kasse" : "igel";
        if (o && o.type !== typ) fehler.push(`${g.id} mit ${age}: Typ ${o.type} statt ${typ}`);
      }
    }
    expect(fehler).toEqual([]);
  });

  it("Verhütung mit 19 (GKV): Spirale und Stäbchen ohne Betrag, feste Zeile passt, nichts in der Summe", () => {
    const p = patient(19, "GKV");
    const items = buildProposal({ teeth: {}, globals: {}, patient: p, fach: "gyn", anlaesse: ["verhuetung"] }, DEFAULT_PRICES);
    for (const id of ["gyn_spirale", "gyn_staebchen"]) {
      const it = items.find((i) => i.options.some((o) => o.id === id))!;
      const o = it.options.find((x) => x.id === id)!;
      expect(o, id).toMatchObject({ type: "kasse", total: 0 });
      expect(money(o, p).eigen).toBe(0);
      const a = aufpreisGegenBasis(it, o, p, { zahn: false, alle: items });
      expect(a?.art).toBe("fest");
      expect(a && a.art === "fest" ? a.text : "").not.toMatch(/€/);
      expect(summarize(items, { [it.key]: id }, p).eigen).toBe(0);
    }
  });

  it("Mammographie und Krebsfrüherkennung beim Frauenarzt sind nie Selbstzahlerleistung", () => {
    for (const age of RAENDER) {
      for (const [fach, anlass, id] of [["radiologie", "mamma", "mammo_screening"], ["gyn", "krebsvorsorge", "kfu_gyn"]]) {
        for (const ins of ["GKV", "PKV"] as const) {
          const o = buildProposal({ teeth: {}, globals: {}, patient: patient(age, ins), fach, anlaesse: [anlass] }, DEFAULT_PRICES).flatMap((i) => i.options).find((x) => x.id === id);
          if (o) expect(o.type, `${id} ${age} ${ins}`).toBe("kasse");
        }
      }
    }
  });
});
