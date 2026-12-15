import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HANDGRIFF_SCHRITTE, handgriffe, type HandgriffGruppe } from "@/lib/handgriffe";
import { KURZ_GESAGT } from "@/lib/vertrauen";
import { SPECIALTIES } from "@/lib/specialties";
import { DENTAL_SHOWCASE } from "@/lib/dentalShowcase";

// Regeln für „Mit Sorrida“ und „Ohne Sorrida“ (Startseite Teil 2, Fachseite Teil 4): fünf Schritte in fester Reihenfolge,
// kurz, ohne Zahlen zur Zeitersparnis und ohne absolute Wörter, die die Daten nicht belegen. Gilt für die Startseite
// (ohne Gruppe) und für jede Fachgruppe.

const GRUPPEN: (HandgriffGruppe | undefined)[] = [undefined, "zahn", "arzt", "therapie", "andere"];
const woerter = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const saetze = (s: string) => s.split(/(?<=[.!?])\s+/).filter((x) => x.trim()).length;
// „alles“ in „nicht alles zahlt“ bleibt erlaubt; verboten sind die Formen von „jede“, „immer“, „alle“, „nie“.
const ABSOLUT = /\b(jede[rsmn]?|immer|alle|allen|aller|nie)\b/i;
// In den Handgriffen zusätzlich: gar keine Ziffern und keine Automatik („automatisch“, „Klick“).
const STRENG = /\d|%|Minute|Stunde|\b(automatisch|Klick)\b/i;
const ZEIT = /\d[^.]*?(%|Minute|Stunde)/;

describe("Handgriffe je Fachgruppe", () => {
  for (const g of GRUPPEN) {
    const name = g ?? "Startseite";
    it(`${name}: fünf Zeilen in der Reihenfolge der Schritte`, () => {
      expect(handgriffe(g).map((h) => h.schritt)).toEqual([...HANDGRIFF_SCHRITTE]);
    });

    it(`${name}: „Ohne Sorrida“ höchstens zehn Wörter, „Mit Sorrida“ höchstens zwei Sätze`, () => {
      for (const h of handgriffe(g)) {
        expect(woerter(h.ohne), `${name} ${h.schritt}: ${h.ohne}`).toBeLessThanOrEqual(10);
        expect(saetze(h.mit), `${name} ${h.schritt}: ${h.mit}`).toBeLessThanOrEqual(2);
        expect(h.mit).toMatch(/\.$/);
        expect(h.ohne).toMatch(/\.$/);
      }
    });

    it(`${name}: keine Zahlen zur Zeit, keine absoluten Wörter`, () => {
      for (const h of handgriffe(g)) {
        for (const t of [h.mit, h.ohne]) {
          expect(t, `${name} ${h.schritt}`).not.toMatch(STRENG);
          expect(t, `${name} ${h.schritt}`).not.toMatch(ABSOLUT);
        }
      }
    });
  }

  it("die Startseite nennt ein Beispiel, die Fachseiten nicht", () => {
    expect(handgriffe()[0].mit).toContain("zum Beispiel");
    for (const g of ["zahn", "arzt", "therapie", "andere"] as const) expect(handgriffe(g)[0].mit, g).not.toContain("zum Beispiel");
  });

  it("die Startseite nutzt den Baustein, ohne das Wort „Entlastung“; die Fachseite über components/Entlastung.tsx", () => {
    const seite = readFileSync("app/page.tsx", "utf8");
    expect(seite).toContain("<Handgriffe />");
    expect(seite).not.toContain("Entlastung");
    expect(readFileSync("components/website/Handgriffe.tsx", "utf8")).not.toMatch(/\sid="/);
    expect(readFileSync("components/Entlastung.tsx", "utf8")).toContain("<Handgriffe gruppe={gruppe} />");
  });

  it("„andere“ ist die Fassung der Startseite ohne Beispiel", () => {
    expect(handgriffe("andere").slice(1)).toEqual(handgriffe().slice(1));
  });

  it("Kurz gesagt (Daten, Recht, Praxissoftware) ohne absolute Wörter und ohne Zahlen zur Zeit", () => {
    for (const p of KURZ_GESAGT) {
      expect(`${p.titel} ${p.text}`, p.titel).not.toMatch(ABSOLUT);
      expect(`${p.titel} ${p.text}`, p.titel).not.toMatch(ZEIT);
    }
  });
});

describe("Datenprüfung zu „wo bekannt“", () => {
  it("einige, aber nicht alle Selbstzahler-Optionen sagen, wann die Kasse doch zahlt (kasseWenn)", () => {
    const optionen = [DENTAL_SHOWCASE, ...SPECIALTIES].flatMap((s) => s.anlaesse.flatMap((a) => a.options)).filter((o) => o.type !== "kasse");
    const mit = optionen.filter((o) => !!o.kasseWenn).length;
    expect(mit).toBeGreaterThan(0);
    expect(mit).toBeLessThan(optionen.length);
  });
});
