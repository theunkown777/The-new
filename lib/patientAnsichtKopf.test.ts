import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Kopf der Patientenansicht (components/PatientProposalView.tsx) im Ton der Startseite: Salbei-Bogen und Begrüßung
// in der Serifenschrift, aber nur für Sprachen in lateinischer Schrift (die Schrift ist nur dafür geladen).
const ansicht = readFileSync("components/PatientProposalView.tsx", "utf8");
const layout = readFileSync("app/layout.tsx", "utf8");

describe("Patientenansicht: Kopf im Ton der Startseite", () => {
  it("Salbei-Bogen über der Begrüßung, nur Schmuck", () => {
    expect(ansicht).toContain('data-testid="kopf-bogen"');
    expect(ansicht).toMatch(/<svg[^>]*aria-hidden="true"[^>]*data-testid="kopf-bogen"/);
    expect(ansicht).toContain("stroke-salbei-500");
  });
  it("Serifenschrift nur für de, en, tr und pl", () => {
    expect(ansicht).toContain('const SERIFE_SPRACHEN = new Set<string>(["de", "en", "tr", "pl"]);');
    expect(ansicht).toContain('SERIFE_SPRACHEN.has(lang) ? "font-display');
  });
  it("die Schrift ist nur für lateinische Zeichen geladen (sonst wäre die Liste zu erweitern)", () => {
    expect(layout).toMatch(/subsets: \["latin", "latin-ext"\]/);
  });
  it("der Text der Überschrift bleibt derselbe", () => {
    expect(ansicht).toContain("{ueberschrift}");
    expect(ansicht).toContain('data-testid="ueberschrift"');
  });
});
