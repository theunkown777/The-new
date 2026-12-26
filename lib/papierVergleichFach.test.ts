import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { papierTexte, personWoerter } from "@/components/start/PapierVergleich";

// Fachseiten: „Papier heute, mit Sorrida“ mit dem Personenwort des Fachs (lib/fachWoerter.ts).
const seite = readFileSync("app/fachgebiete/[id]/page.tsx", "utf8");

describe("Fachseite: Papier heute, mit Sorrida", () => {
  it("steht auf der Fachseite, mit dem Personenwort des Fachs", () => {
    expect(seite).toContain("<PapierVergleich person={personFuer(s.id).sg} />");
  });
  it("Frauenheilkunde spricht von der Patientin", () => {
    const t = papierTexte("Patientin");
    expect(t.heute.join(" ")).toContain("Die Patientin ruft an");
    expect(t.mit.join(" ")).toContain("in ihrer Sprache");
    expect(t.heute.join(" ")).not.toMatch(/\bder Patient\b/);
  });
  it("ohne Angabe bleibt es beim Patienten", () => {
    expect(personWoerter().Der).toBe("Der Patient");
    expect(papierTexte("Patient").mit.join(" ")).toContain("in seiner Sprache");
  });
  it("in keiner Fassung Zahlen oder verbotene Wörter", () => {
    for (const sg of [undefined, "Patientin", "Kunde", "Klient", "Frau"]) {
      const alles = [...papierTexte(sg).heute, ...papierTexte(sg).mit].join(" ");
      expect(alles).not.toMatch(/[0-9]|%|Minute|spart|Umsatz|ein Klick|automatisch/i);
    }
  });
});
