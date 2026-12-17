import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { aufpreisGegenBasis, buildProposal, DEFAULT_PRICES, type PatientFactors } from "@/lib/proposals";
import { istKasseImPunkt } from "@/lib/vorschlagStand";

// Patientenansicht (components/PatientProposalView.tsx): Die Kassenleistung der Behandlung trägt denselben
// Salbei-Punkt wie im Menü der Praxis, und die gewählte Karte ist Salbei, nicht Bordeaux.
const ansicht = readFileSync("components/PatientProposalView.tsx", "utf8");

describe("Patientenansicht: Kasse in Salbei", () => {
  it("die Markierung nimmt dieselbe Regel wie das Menü der Praxis und gilt nur für gesetzlich Versicherte", () => {
    expect(ansicht).toContain("const kasseHier = gkv && istKasseImPunkt(item, o, aufpreis);");
    expect(ansicht).toContain('data-testid={kasseHier ? "art-kasse" : undefined}');
    expect(ansicht).toContain("bg-salbei-500");
  });
  it("die gewählte Karte hat für jede Möglichkeit denselben Salbei-Ring", () => {
    expect(ansicht).toContain('selected ? "border-salbei-600 bg-salbei-50 ring-1 ring-salbei-600"');
    expect(ansicht).not.toContain("ring-brand-600");
  });
  it("die Art der Leistung kommt weiter aus typeLabelOf (Wortlaut unverändert)", () => {
    expect(ansicht).toContain("typeLabelOf(o, patient.insurance)");
  });
  it("in jeder Behandlung steht die markierte Kassenleistung zuerst (Hautarzt, gesetzlich)", () => {
    const p: PatientFactors = { age: 52, insurance: "GKV", bonusYears: 0, haertefall: false, erstattungProzent: 0, zuschussJahr: 2026 };
    const items = buildProposal({ teeth: {}, globals: {}, patient: p, fach: "haut", anlaesse: ["hautkrebs"] }, DEFAULT_PRICES);
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      const kasse = item.options.map((o) => istKasseImPunkt(item, o, aufpreisGegenBasis(item, o, p, { zahn: false })));
      const erste = kasse.indexOf(false);
      if (erste >= 0) expect(kasse.slice(erste).every((k) => !k)).toBe(true);
    }
  });
});
