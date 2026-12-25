import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MIT_SORRIDA, PAPIER_HEUTE } from "@/components/start/PapierVergleich";

// Startseite: „Papier heute, mit Sorrida“ (Idee I-010). Ehrlich: keine Zahlen, keine Zeitersparnis, kein Umsatz,
// gleich viele Schritte links und rechts.
const start = readFileSync("app/page.tsx", "utf8");

describe("Startseite: Papier heute, mit Sorrida", () => {
  it("steht im Ablauf vor „Was Ihre Patienten davon haben“", () => {
    expect(start.indexOf("<PapierVergleich />")).toBeGreaterThan(-1);
    expect(start.indexOf("<PapierVergleich />")).toBeLessThan(start.indexOf('id="fuer-patienten"'));
  });
  it("gleich viele Schritte auf beiden Seiten", () => {
    expect(PAPIER_HEUTE.length).toBe(MIT_SORRIDA.length);
    expect(PAPIER_HEUTE.length).toBeGreaterThanOrEqual(3);
  });
  it("keine Zahlen, keine Zeitersparnis, kein Umsatz, keine verbotenen Wörter", () => {
    const alles = [...PAPIER_HEUTE, ...MIT_SORRIDA].join(" ");
    expect(alles).not.toMatch(/[0-9]|%|Hälfte|Minute|Stunde|spart|sparen|Umsatz|ein Klick|automatisch|garantiert|rechtssicher/i);
    expect(alles).not.toMatch(/\b(besser|empfohlen|sinnvoll|nötig|meist|optimal|beste)\b/i);
  });
});
