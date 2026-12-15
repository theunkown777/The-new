import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HANDGRIFF_SCHRITTE, handgriffe } from "./handgriffe";

// Regeln für „Mit Sorrida / Ohne Sorrida“ (Startseite, Teil „So läuft es, und was Ihr Team abgibt“).
// Paket 3 ergänzt die Fassungen je Fachgruppe; die Regeln gelten dann für jede Gruppe.
const saetze = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);
const woerter = (s: string) => s.trim().split(/\s+/).length;

describe("Handgriffe: was Ihr Team abgibt", () => {
  const zeilen = handgriffe();

  it("fünf Schritte in der festen Reihenfolge", () => {
    expect(zeilen.map((z) => z.schritt)).toEqual([...HANDGRIFF_SCHRITTE]);
  });

  it.each(zeilen)("$schritt: „Mit“ höchstens zwei Sätze, „Ohne“ höchstens zehn Wörter", (z) => {
    expect(saetze(z.mit).length).toBeLessThanOrEqual(2);
    expect(woerter(z.ohne)).toBeLessThanOrEqual(10);
    expect(z.mit).toMatch(/\.$/);
    expect(z.ohne).toMatch(/\.$/);
  });

  it("keine Zahlen zur Zeit, keine absoluten Wörter, keine Automatik", () => {
    for (const z of zeilen) {
      for (const t of [z.mit, z.ohne]) {
        expect(t, t).not.toMatch(/\d|%|Minute|Stunde/);
        expect(t, t).not.toMatch(/\b(jede[rsmn]?|immer|alle|allen|aller|nie|automatisch|Klick)\b/i);
      }
    }
  });

  it("die Startseite nutzt den Baustein, ohne das Wort „Entlastung“", () => {
    const seite = readFileSync("app/page.tsx", "utf8");
    expect(seite).toContain("<Handgriffe />");
    expect(seite).not.toContain("Entlastung");
    expect(readFileSync("components/website/Handgriffe.tsx", "utf8")).not.toMatch(/\sid="/);
  });
});
