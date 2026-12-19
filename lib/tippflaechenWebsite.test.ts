import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Tippflächen auf der Website (docs/GESTALTUNG.md: mindestens 24 px, am Handy 36 px): Links, die allein in einer
// Zeile stehen, bekommen eine Mindesthöhe. Gemessen am 19.12.2026: „Fach wechseln“ 16 px, „Interaktive Vorschau
// öffnen“ 20 px, „← Alle Ratgeber“ 20 px hoch.
const fachseite = readFileSync("app/fachgebiete/[id]/page.tsx", "utf8");
const artikel = readFileSync("components/ArticlePage.tsx", "utf8");

describe("Tippflächen der Website", () => {
  it("„Fach wechseln“ und „Interaktive Vorschau öffnen“ sind am Handy mindestens 36 px hoch", () => {
    expect(fachseite).toMatch(/href="\/#fach" className="[^"]*min-h-\[36px\][^"]*"/);
    expect(fachseite).toMatch(/href=\{`\/vorschau\?fach=\$\{s\.id\}`\} className="[^"]*min-h-\[36px\][^"]*"/);
  });
  it("„← Alle Ratgeber“ ist mindestens 36 px hoch", () => {
    expect(artikel).toMatch(/href="\/ratgeber" className="[^"]*min-h-\[36px\][^"]*"/);
  });
});
