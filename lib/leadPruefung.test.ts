import { describe, expect, it } from "vitest";
import "./zodDeutsch";
import { leadSchema } from "./leads";
import { LEAD_FELDER, LEAD_ZU_LANG, leadFehler } from "./leadPruefung";

// Die Prüfung im Browser muss genau das melden, was der Server ablehnt, mit demselben Text.
const ok = { practiceName: "Praxis am Markt", contactName: "Anna Krüger", dentists: "1", contact: "040 123456" };

const BEISPIELE = [
  "",
  " ",
  "a",
  "ab",
  " ab ",
  "abcd",
  "abcde",
  "0251 12",
  "0251",
  "+49 251 123456",
  "(0251) 12 34-56",
  "0251/123",
  "bitte anrufen",
  "praxis@example",
  "praxis@example.de",
  "x".repeat(120),
  "x".repeat(121),
  `${"1".repeat(119)}@`,
  `${"1".repeat(121)}`,
];

/** Erste Meldung des Servers für dieses Feld, oder undefined. */
function server(feld: "practiceName" | "contactName" | "contact", wert: string): string | undefined {
  const r = leadSchema.safeParse({ ...ok, [feld]: wert });
  return r.success ? undefined : r.error.issues.find((i) => i.path[0] === feld)?.message;
}

describe("leadFehler wie leadSchema", () => {
  for (const feld of ["practiceName", "contactName", "contact"] as const) {
    for (const wert of BEISPIELE) {
      it(`${feld}: ${JSON.stringify(wert.length > 20 ? `${wert.slice(0, 8)}… (${wert.length})` : wert)}`, () => {
        const browser = leadFehler({ ...ok, [feld]: wert, fach: "augen", consent: true }, { fachPflicht: true })[feld];
        expect(browser).toBe(server(feld, wert));
      });
    }
  }

  it("zu lange Angaben: derselbe Wortlaut wie die deutsche Meldung des Servers", () => {
    expect(server("contactName", "x".repeat(121))).toBe(LEAD_ZU_LANG);
  });
});

describe("leadFehler: Fach und Zustimmung", () => {
  it("ein leeres Formular meldet alle Felder auf einmal, die Zustimmung zuletzt", () => {
    const f = leadFehler({ practiceName: "", contactName: "", contact: "" }, { fachPflicht: true });
    expect(Object.keys(f)).toEqual(LEAD_FELDER);
    expect(f).toEqual({
      fach: "Bitte wählen Sie Ihr Fach",
      practiceName: "Bitte den Namen der Praxis angeben",
      contactName: "Bitte Ihren Namen angeben",
      contact: "Bitte Telefonnummer oder E-Mail angeben",
      consent: "Bitte stimmen Sie der Speicherung Ihrer Angaben zu",
    });
  });

  it("das Fach ist nur Pflicht, wenn das Formular es abfragt", () => {
    expect(leadFehler({ ...ok, consent: true }, { fachPflicht: false })).toEqual({});
    expect(leadFehler({ ...ok, consent: true }, { fachPflicht: true })).toEqual({ fach: "Bitte wählen Sie Ihr Fach" });
    expect(leadFehler({ ...ok, fach: "andere", consent: true }, { fachPflicht: true })).toEqual({});
  });

  it("ohne Zustimmung geht nichts hinaus", () => {
    expect(leadFehler({ ...ok, fach: "zahn" }, { fachPflicht: true })).toEqual({ consent: "Bitte stimmen Sie der Speicherung Ihrer Angaben zu" });
  });
});
