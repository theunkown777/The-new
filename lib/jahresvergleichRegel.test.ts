// Zahnersatz, Vergleich 2026/2027: Was der Vorschlag für das andere Bewilligungsjahr nennt, muss derselbe Betrag sein, den ein
// Plan für dieses Jahr zeigt. Seit die Festzuschüsse 2027 eingelesen sind, gehören zur Regelversorgung auch andere
// Durchschnittskosten. Vorher rechnete der Vergleich beide Jahre mit den Kosten des Plans (Brücke, 10 Jahre Bonus: 302 statt 334 €).
import { describe, expect, it } from "vitest";
import { buildProposal, DEFAULT_PRICES, FESTZUSCHUSS_BEFUNDE, money, vergleicheJahre, type PatientFactors, type ProposalInput, type ZuschussJahr } from "./proposals";
import { festzuschussVergleich } from "./rechner";

const zahnlos = Object.fromEntries([17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27].map((n) => [String(n), "fehlt" as const]));
const FAELLE: [string, ProposalInput["teeth"]][] = [
  ["Krone 36", { "36": "zerstoert" }],
  ["Krone mit Verblendung 14", { "14": "zerstoert" }],
  ["Krone mit Stiftaufbau 21", { "21": "stift" }],
  ["Teilkrone 46", { "46": "teilkrone" }],
  ["Brücke 36", { "36": "fehlt" }],
  ["Schneidezahn 11 (mit Klebebrücke)", { "11": "fehlt" }],
  ["zwei Lücken 24 und 26", { "24": "fehlt", "26": "fehlt" }],
  ["Teilprothese 36 und 37", { "36": "fehlt", "37": "fehlt" }],
  ["zahnloser Oberkiefer", zahnlos],
];
const PREISE = { ...DEFAULT_PRICES, klebebruecke: 900 };
const patient = (zuschussJahr: ZuschussJahr, bonusYears: 0 | 5 | 10, haertefall = false): PatientFactors => ({ age: 46, insurance: "GKV", bonusYears, haertefall, erstattungProzent: 0, zuschussJahr });
const plan = (teeth: ProposalInput["teeth"], p: PatientFactors) => buildProposal({ teeth, globals: {}, patient: p }, PREISE);

describe("Zahnersatz: Vergleich und neuer Plan nennen denselben Betrag", () => {
  it("jede Option, jede Bonusstufe, Härtefall, in beide Richtungen", () => {
    let verglichen = 0;
    for (const [name, teeth] of FAELLE) {
      for (const bonus of [0, 5, 10] as const) for (const haertefall of [false, true]) {
        const plaene = { 2026: plan(teeth, patient(2026, bonus, haertefall)), 2027: plan(teeth, patient(2027, bonus, haertefall)) };
        for (const [von, nach] of [[2026, 2027], [2027, 2026]] as const) {
          plaene[von].forEach((item, i) => item.options.forEach((o, j) => {
            const dort = plaene[nach][i].options[j];
            expect(dort.id).toBe(o.id);
            expect(money(o, patient(von, bonus, haertefall), nach).eigen, `${name}, ${o.id}, ${bonus} Jahre, Plan ${von} für ${nach}`).toBeCloseTo(money(dort, patient(nach, bonus, haertefall)).eigen, 2);
            verglichen++;
          }));
        }
      }
    }
    expect(verglichen).toBeGreaterThan(400);
  });

  it("Brücke 36, 10 Jahre Bonus: 230,40 € und 333,58 €, die Vollkeramik-Brücke steigt nur um den kleineren Festzuschuss", () => {
    const p = patient(2026, 10);
    const [item] = plan({ "36": "fehlt" }, p);
    const eigen = (id: string) => ([2026, 2027] as const).map((j) => money(item.options.find((o) => o.id === id)!, p, j).eigen);
    expect(eigen("br")[0]).toBeCloseTo(921.6 - 691.2, 2);
    expect(eigen("br")[1]).toBeCloseTo(953.1 - 619.52, 2);
    expect(eigen("brvk")[1] - eigen("brvk")[0]).toBeCloseTo(691.2 - 619.52, 2);
    const v = vergleicheJahre([item], {}, patient(2027, 10));
    expect([v.netto2026, v.netto2027].map((x) => Math.round(x * 100) / 100)).toEqual([230.4, 333.58]);
  });

  it("Klebebrücke: Preis der Praxis, er ändert sich mit dem Jahr nicht", () => {
    const p = patient(2026, 0);
    const klebe = plan({ "11": "fehlt" }, p)[0].options.find((o) => o.id === "klebe")!;
    expect([money(klebe, p, 2026).total, money(klebe, p, 2027).total]).toEqual([900, 900]);
  });

  it("Goldkrone: Die Legierung kommt in beiden Jahren dazu, die Kasse trägt sie nie", () => {
    const p = patient(2026, 0, true);
    const gold = plan({ "36": "zerstoert" }, p)[0].options.find((o) => o.id === "krgold")!;
    for (const j of [2026, 2027] as const) expect(money(gold, p, j).eigen).toBeCloseTo(DEFAULT_PRICES.legierung_gold_krone, 2);
  });

  it("Rechner ohne eigene Kosten nennt denselben Eigenanteil wie der Vorschlag", () => {
    for (const bonus of [0, 5, 10] as const) {
      const p = patient(2027, bonus);
      const bruecke = plan({ "36": "fehlt" }, p)[0].options[0], krone = plan({ "36": "zerstoert" }, p)[0].options[0];
      expect(festzuschussVergleich("2.1", bonus, false).eigen2027).toBeCloseTo(money(bruecke, p).eigen, 2);
      expect(festzuschussVergleich("1.1", bonus, false).eigen2027).toBeCloseTo(money(krone, p).eigen, 2);
      expect(festzuschussVergleich("2.1", bonus, false).eigen2026).toBeCloseTo(money(bruecke, p, 2026).eigen, 2);
    }
    expect(FESTZUSCHUSS_BEFUNDE["2.1"].euro).toBe(921.6);
  });
});
