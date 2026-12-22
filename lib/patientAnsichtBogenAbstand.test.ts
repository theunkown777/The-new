import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Der Salbei-Bogen im Kopf der Patientenansicht soll mit Luft unter der Sprachwahl stehen. Im Kopf gilt space-y-2;
// das überschreibt ein mt-3 am Bogen selbst (gemessen am 21.12.2026: 8 statt 12 px Abstand). Darum eine eigene Hülle mit pt-4.
const ansicht = readFileSync("components/PatientProposalView.tsx", "utf8");

describe("Patientenansicht: Abstand des Salbei-Bogens", () => {
  it("der Bogen steht in einer Hülle mit pt-4", () => {
    expect(ansicht).toMatch(/<div className="pt-4">\s*<svg[^>]*data-testid="kopf-bogen"/);
  });
  it("kein wirkungsloses mt am Bogen selbst", () => {
    expect(ansicht).not.toMatch(/<svg[^>]*className="mt-\d[^"]*"[^>]*data-testid="kopf-bogen"/);
  });
});
