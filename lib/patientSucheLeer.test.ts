import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AUSWAHL_GRENZE, LEER_VORSCHAU, leereAuswahl } from "./patientAuswahl";

const personen = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, firstName: "Vorname", lastName: `Name${String(i).padStart(3, "0")}` }));

describe("Leeres Suchfeld im neuen Vorschlag (Schritt 1 „Für wen?“)", () => {
  it("zeigt bei kurzer Akte alle Einträge, wie bisher", () => {
    const r = leereAuswahl(personen(AUSWAHL_GRENZE));
    expect(r.liste).toHaveLength(AUSWAHL_GRENZE);
    expect(r.weitere).toBe(0);
  });

  it("zeigt bei langer Akte die ersten Einträge in der Reihenfolge der Seite und zählt den Rest", () => {
    const alle = personen(80);
    const r = leereAuswahl(alle);
    expect(r.liste.map((p) => p.id)).toEqual(alle.slice(0, LEER_VORSCHAU).map((p) => p.id));
    expect(r.weitere).toBe(80 - LEER_VORSCHAU);
    expect(LEER_VORSCHAU).toBeLessThan(AUSWAHL_GRENZE);
  });

  it("zeigt bei leerer Akte nichts", () => {
    expect(leereAuswahl([])).toEqual({ liste: [], weitere: 0 });
  });

  it("die Suche nutzt die Liste für das leere Feld und sagt, wie man weiterkommt", () => {
    const quelle = readFileSync("components/PatientSuche.tsx", "utf8");
    expect(quelle).toContain("leereAuswahl(patients)");
    expect(quelle).toContain("in der Akte: Name oder Geburtsdatum tippen.");
    expect(quelle).toContain("Treffer: bitte genauer tippen.");
  });
});
