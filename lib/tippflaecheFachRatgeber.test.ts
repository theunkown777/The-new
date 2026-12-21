import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Tippfläche auf den Fachseiten (docs/GESTALTUNG.md: am Handy mindestens 36 px). Gemessen am 21.12.2026:
// der Link „Alle Ratgeber“ unter „Ratgeber für Ihr Team“ war 20 px hoch.
const fachseite = readFileSync("app/fachgebiete/[id]/page.tsx", "utf8");

describe("Tippfläche „Alle Ratgeber“ auf den Fachseiten", () => {
  it("ist mindestens 36 px hoch", () => {
    expect(fachseite).toMatch(/href="\/ratgeber" className="[^"]*min-h-\[36px\][^"]*"/);
  });
});
