import { describe, expect, it } from "vitest";
import { vereinbarungNoetig, vereinbarungStand, vermerkZeit } from "@/lib/vereinbarung";

describe("vereinbarungNoetig: mehr als die Kassen- oder Basisleistung gewählt", () => {
  it("Zahnmedizin: Plan über der Kassenleistung", () => {
    expect(vereinbarungNoetig({ status: "BESPROCHEN", baseTotalCent: 92160, planTotalCent: 245000 })).toBe(true);
    expect(vereinbarungNoetig({ status: "ANGENOMMEN", baseTotalCent: 92160, planTotalCent: 92160 })).toBe(false);
  });
  it("Ärzte: Basis 0, Plan ist der Selbstzahleranteil", () => {
    expect(vereinbarungNoetig({ status: "ENTWURF", baseTotalCent: 0, planTotalCent: 4000 })).toBe(true);
    expect(vereinbarungNoetig({ status: "ENTWURF", baseTotalCent: 0, planTotalCent: 0 })).toBe(false);
  });
  it("abgelehnte Vorschläge brauchen keine Vereinbarung", () => {
    expect(vereinbarungNoetig({ status: "ABGELEHNT", baseTotalCent: 0, planTotalCent: 4000 })).toBe(false);
  });
});

describe("vereinbarungStand", () => {
  const basis = { status: "BESPROCHEN", baseTotalCent: 0, planTotalCent: 4000 };
  it("ohne Bestätigung und ohne Papier: beides offen", () => {
    expect(vereinbarungStand(basis)).toEqual({ digital: null, papier: null, noetig: true });
  });
  it("digitale Bestätigung mit Weg und Prüfung; Papier getrennt davon", () => {
    const am = new Date("2026-12-01T09:00:00Z");
    const s = vereinbarungStand({ ...basis, agreedAt: am, agreedName: "Erika Muster", agreedWeg: "TABLET", agreedGeprueftAt: null });
    expect(s.digital).toEqual({ am, name: "Erika Muster", weg: "TABLET", geprueftAm: null });
    expect(s.papier).toBeNull();
    // Ältere Einträge ohne Weg: null (Patientenseite)
    expect(vereinbarungStand({ ...basis, agreedAt: am, agreedWeg: null }).digital?.weg).toBeNull();
    expect(vereinbarungStand({ ...basis, agreedAt: am, agreedWeg: "SONST" }).digital?.weg).toBeNull();
  });
  it("Papier-Vermerk mit Name", () => {
    const am = new Date("2026-12-02T10:15:00Z");
    expect(vereinbarungStand({ ...basis, vereinbarungPapierAt: am, vereinbarungPapierVon: "Anna Team" }).papier).toEqual({ am, von: "Anna Team" });
  });
});

describe("vermerkZeit", () => {
  it("TT.MM.JJJJ, HH:MM in deutscher Zeit", () => {
    expect(vermerkZeit(new Date("2026-12-02T10:15:00Z"))).toBe("02.12.2026, 11:15");
    expect(vermerkZeit("2026-07-01T22:05:00Z")).toBe("02.07.2026, 00:05");
  });
});
