// Texte rund um den 1.1.2027 stimmen vor und nach dem Stichtag: keine Sätze wie „noch in diesem Jahr“ oder „bis
// Jahresende“, die ab dem 1. Januar falsch sind. Gefunden am 31.12.2026 im Ratgeber „Festzuschuss 2027“.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const RATGEBER_SEITEN = readdirSync(join(process.cwd(), "app/ratgeber"), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => `app/ratgeber/${e.name}/page.tsx`);

describe("Ratgeber: Sätze zum Jahreswechsel gelten auch nach dem 1.1.2027", () => {
  it("kein Artikel spricht von „diesem Jahr“, vom Jahresende oder rät, noch 2026 etwas zu erledigen", () => {
    expect(RATGEBER_SEITEN.length).toBeGreaterThanOrEqual(18);
    for (const datei of RATGEBER_SEITEN) {
      expect(lies(datei), datei).not.toMatch(/noch in diesem Jahr|bis (zum )?Jahresende|erst zum Jahresende|noch 2026 (bewillig|einreich)|im neuen Jahr/);
    }
  });

  it("die Eurobeträge 2027 heißen nicht mehr „noch nicht veröffentlicht“ (beschlossen am 17.12.2026)", () => {
    expect(lies("app/ratgeber/festzuschuss-2027/page.tsx")).toContain("am 17. Dezember 2026 beschlossen");
  });

  it("der Satz für den Empfang nennt keine eigene Zahl, sondern verweist auf den Betrag des Patienten und die Tabelle", () => {
    const seite = lies("app/ratgeber/festzuschuss-2027/page.tsx");
    const satz = seite.slice(seite.indexOf("So erklären Sie es Patienten"), seite.indexOf("<h2>Quellen</h2>"));
    expect(satz).toContain("etwa [Betrag] mehr als vorher");
    expect(satz).toContain("Spalte „Mehr“");
    // Vorher standen hier „etwa 175 Euro“, die Tabelle darüber rechnet für dieselbe Brücke 92 €.
    expect(satz).not.toMatch(/\d+ (Euro|€)/);
  });
});
