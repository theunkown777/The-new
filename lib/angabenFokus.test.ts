import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Anamnese-Bogen, „Angaben von diesem Gerät übernehmen“ (components/AnamneseGeraet.tsx): Nach dem Übernehmen und nach dem
// Zurücknehmen steht der Fokus auf dem Ergebnis. Nur so liest ein Vorleseprogramm es vor, und mit der Tastatur geht es
// dort weiter. Im Browser prüft das e2e/meine-angaben.js („B: Fokus auf dem Ergebnis“).
const quelle = readFileSync("components/AnamneseGeraet.tsx", "utf8");

describe("Fokus nach dem Übernehmen der Angaben", () => {
  it("hängt am Ergebnis selbst: Der Effekt läuft erst, wenn es auf der Seite steht", () => {
    expect(quelle).toMatch(/useEffect\(\(\) => \{\s*if \(ergebnis\.length > 0\) ergebnisRef\.current\?\.focus\(\);\s*\}, \[ergebnis\]\);/);
  });
  it("wartet nicht auf das nächste Bild: Das kam nach dem Entschlüsseln oft vor dem Ergebnis", () => {
    expect(quelle).not.toMatch(/requestAnimationFrame\(\(\) => ergebnisRef/);
  });
  it("beide Stellen, an denen das Ergebnis steht, nehmen den Fokus an", () => {
    expect(quelle.match(/<div ref=\{ergebnisRef\} tabIndex=\{-1\} role="status"/g)).toHaveLength(2);
  });
});
