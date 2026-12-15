import { describe, expect, it } from "vitest";
import { agreementContext } from "@/lib/agreementContext";

// Bestätigung im Portal, am Empfangs-Tablet und auf dem Unterschriftsblatt: hinter der Wahl steht in Klammern,
// was sie gegenüber der Kassen- bzw. Basisleistung kostet (dieselbe Regel wie in Ansicht und Schreiben).
const gkv = { age: 46, insurance: "GKV" as const, bonusYears: 10 as const, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 as const };
const kontext = (input: object, choices: Record<string, string>) =>
  agreementContext({
    id: "x",
    status: "OFFEN",
    createdAt: new Date("2026-12-15T10:00:00Z"),
    input: input as never,
    choices,
    patientChoices: null,
    practice: { name: "Praxis Beispiel", proposalPrices: null },
  });

describe("agreementContext: Aufpreis hinter der Wahl", () => {
  it("Zahn: „Zahn 16: Mehrschicht-Komposit, adhäsiv (Aufpreis: ca. 155 € mehr als die Kassenfüllung).��", () => {
    const k = kontext({ teeth: { "16": "karies_gross" }, globals: {}, patient: gkv }, { t16: "komp" });
    expect(k?.text).toContain("Ich wähle: Zahn 16: Mehrschicht-Komposit, adhäsiv (Aufpreis: ca. 155 € mehr als die Kassenfüllung).");
  });

  it("die Kassenleistung selbst bekommt keine Klammer", () => {
    const k = kontext({ teeth: { "16": "karies_gross" }, globals: {}, patient: gkv }, {});
    expect(k?.text).toContain("Ich wähle: Zahn 16: Kassenfüllung (selbstadhäsiv).");
    expect(k?.text).not.toContain("Aufpreis");
  });

  it("Podologie: Fußpflege ganz selbst, mit dem Hinweis auf die Zuzahlung mit Verordnung", () => {
    const k = kontext({ teeth: {}, globals: {}, fach: "podo", anlaesse: ["fuss"], patient: gkv }, { a_fuss: "fusspflege" });
    expect(k?.text).toContain(
      "(Ohne Kassenanteil: Sie zahlen ca. 35 € ganz selbst. Mit Verordnung zahlen Sie nur die gesetzliche Zuzahlung, wenn die Voraussetzungen erfüllt sind)",
    );
  });
});
