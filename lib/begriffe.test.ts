import { describe, expect, it } from "vitest";
import { BEGRIFFE, BEGRIFF_LISTE } from "./begriffe";

const saetze = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);
const woerter = (s: string) => s.trim().split(/\s+/).length;

describe("Begriffe (Randnotizen und /hilfe#begriffe)", () => {
  it("enthält die zwölf Begriffe der Website", () => {
    expect(Object.keys(BEGRIFFE)).toEqual(["gdt", "vdds", "avv", "zwei-faktor", "igel-monitor", "girocode", "selbstzahler", "patienten-link", "testdaten", "393-sgb-v", "630c", "eingang"]);
    expect(BEGRIFF_LISTE).toHaveLength(12);
  });

  it.each(Object.entries(BEGRIFFE))("%s: ein bis zwei Sätze, Punkt am Ende, höchstens 25 Wörter", (_, b) => {
    expect(b.wort.length).toBeGreaterThan(1);
    expect(b.erklaerung).toMatch(/\.$/);
    expect(saetze(b.erklaerung).length).toBeGreaterThanOrEqual(1);
    expect(saetze(b.erklaerung).length).toBeLessThanOrEqual(2);
    expect(woerter(b.erklaerung)).toBeLessThanOrEqual(25);
  });

  it("keine verbotenen Wörter, keine Prozent-Versprechen, keine Abkürzung 2FA", () => {
    for (const b of Object.values(BEGRIFFE)) {
      for (const w of ["anonymisiert", "zertifiziert", "konform", "Mehrumsatz", "mehr Umsatz", "alles automatisch", "Klick", "%", "2FA"]) {
        expect(b.erklaerung, `${b.wort}: ${w}`).not.toContain(w);
      }
    }
  });
});
