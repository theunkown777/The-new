import { describe, expect, it } from "vitest";
import { kasseGewaehlt, kasseGewaehltText, proposalStats, type StatInput } from "@/lib/proposalStats";

const d = new Date("2026-10-01");
const p = (status: string, link = false, viewed = false, responded = false): StatInput => ({
  status,
  shareCreatedAt: link ? d : null,
  patientViewedAt: viewed ? d : null,
  patientRespondedAt: responded ? d : null,
  baseTotalCent: 10000,
  planTotalCent: 30000,
});

describe("proposalStats", () => {
  it("zählt Trichter und Quote", () => {
    const s = proposalStats([p("ANGENOMMEN", true, true, true), p("ABGELEHNT", true, true), p("ENTWURF", true), p("ANGENOMMEN")]);
    expect(s.funnel).toEqual({ sent: 3, viewed: 2, responded: 1, accepted: 1 });
    expect(s.withLink.rate).toBe(50);
    expect(s.withoutLink.rate).toBe(100);
    expect(s.all.rate).toBe(67);
    expect(s.acceptedDeltaCent).toBe(40000);
  });

  it("vergleicht erst ab fünf entschiedenen je Gruppe", () => {
    const few = proposalStats([p("ANGENOMMEN", true), p("ABGELEHNT")]);
    expect(few.linkEffectPoints).toBeNull();
    const many = proposalStats([
      ...Array.from({ length: 4 }, () => p("ANGENOMMEN", true)),
      p("ABGELEHNT", true),
      ...Array.from({ length: 2 }, () => p("ANGENOMMEN")),
      ...Array.from({ length: 3 }, () => p("ABGELEHNT")),
    ]);
    expect(many.withLink.rate).toBe(80);
    expect(many.withoutLink.rate).toBe(40);
    expect(many.linkEffectPoints).toBe(40);
  });

  it("leer ohne Fehler", () => {
    expect(proposalStats([]).all.rate).toBeNull();
  });
});

describe("kasseGewaehlt (statt Umsatzkennzahl)", () => {
  const v = (status: string, baseTotalCent: number, planTotalCent: number) => ({ status, baseTotalCent, planTotalCent });

  it("Zahn: Plan gleich Kasse zählt als Kassenleistung, ein Upgrade nicht", () => {
    const k = kasseGewaehlt([v("ANGENOMMEN", 50000, 50000), v("ANGENOMMEN", 50000, 120000), v("ANGENOMMEN", 30000, 30000)]);
    expect(k).toEqual({ kasse: 2, von: 3 });
    expect(kasseGewaehltText(k)).toBe("2 von 3");
  });

  it("Ärzte: ohne IGeL (0/0) ist Kassenleistung, mit IGeL nicht", () => {
    expect(kasseGewaehlt([v("ANGENOMMEN", 0, 0), v("ANGENOMMEN", 0, 6000)])).toEqual({ kasse: 1, von: 2 });
  });

  it("abgelehnte und offene Vorschläge zählen nicht mit", () => {
    const k = kasseGewaehlt([v("ABGELEHNT", 0, 0), v("ENTWURF", 100, 100), v("BESPROCHEN", 100, 500), v("ANGENOMMEN", 100, 500)]);
    expect(k).toEqual({ kasse: 0, von: 1 });
  });

  it("ohne angenommene Vorschläge steht ein Strich", () => {
    expect(kasseGewaehlt([])).toEqual({ kasse: 0, von: 0 });
    expect(kasseGewaehltText({ kasse: 0, von: 0 })).toBe("–");
  });

  it("die Liste rechnet weiter acceptedDeltaCent, zeigt es aber nicht an", () => {
    const s = proposalStats([p("ANGENOMMEN")]);
    expect(s.acceptedDeltaCent).toBe(20000);
  });
});
