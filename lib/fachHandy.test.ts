import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// Fachseite: eigenes Handy-Bild des Fachs (Idee I-002). Kasse zuerst und gewählt, Aufpreis-Satz aus derselben Quelle wie
// die Karten der Seite, nichts selbst gerechnet.
const seite = readFileSync("app/fachgebiete/[id]/page.tsx", "utf8");
const handy = readFileSync("components/start/FachHandy.tsx", "utf8");

describe("Fachseite: Handy-Bild des Fachs", () => {
  it("steht im Abschnitt „So sieht es Ihr Patient“", () => {
    const beispiel = seite.indexOf('id="beispiel"');
    const bild = seite.indexOf("<FachHandy");
    const naechster = seite.indexOf('id="automatisch"');
    expect(beispiel).toBeGreaterThan(-1);
    expect(bild).toBeGreaterThan(beispiel);
    expect(naechster === -1 || bild < naechster).toBe(true);
  });
  it("Kassenleistung zuerst und gewählt, mit Salbei-Ring", () => {
    expect(handy).toContain("kasse && { ...kasse, gewaehlt: true }, wahl && { ...wahl, gewaehlt: false }");
    expect(handy).toContain("ring-salbei-500");
  });
  it("Aufpreis-Satz kommt aus websiteAufpreise bzw. dem Zahn-Beispiel, keine eigene Rechnung", () => {
    expect(seite).toContain("websiteAufpreise(s.id, handyAnlass.id)");
    expect(seite).toContain("DENTAL_SHOWCASE_AUFPREIS[handyAnlass.id]");
    expect(handy).not.toMatch(/Math\.|toFixed|\* ?100|€/);
  });
  it("nur Schmuck für Screenreader, der Text daneben sagt es", () => {
    expect(handy).toMatch(/<div className="relative" aria-hidden="true">/);
  });
});
