import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { NACHWEIS_GRENZE, NACHWEIS_TEXT, NACHWEIS_VERLAUF } from "@/components/start/NachweisBlatt";

// Startseite zeigt den „Nachweis für die Karteikarte“, den es in der App zu jedem Vorschlag gibt
// (app/(app)/proposals/[id]/page.tsx, data-testid="nachweis"). Ehrlich: keine Beträge, kein Rechts- oder Honorarversprechen.
const start = readFileSync("app/page.tsx", "utf8");
const app = readFileSync("app/(app)/proposals/[id]/page.tsx", "utf8");
const route = readFileSync("app/api/proposals/[id]/nachweis/route.ts", "utf8");

describe("Startseite: Nachweis für die Karteikarte", () => {
  it("steht auf der Startseite", () => {
    expect(start).toContain("<NachweisBlatt />");
  });
  it("die Funktion gibt es wirklich in der App", () => {
    expect(app).toContain('data-testid="nachweis"');
    expect(app).toContain("Nachweis für die Karteikarte");
  });
  it("die Zeilen im Verlauf heißen wie im echten Blatt", () => {
    for (const [, was] of NACHWEIS_VERLAUF) expect(route).toContain(was);
  });
  it("sagt ehrlich, was das Blatt nicht ersetzt", () => {
    expect(NACHWEIS_GRENZE).toContain("ersetzt nicht das Gespräch und nicht die schriftliche Vereinbarung");
  });
  it("kein Versprechen zu Recht, Honorar oder Zahlung, keine Beträge", () => {
    const alles = [NACHWEIS_TEXT, NACHWEIS_GRENZE, ...NACHWEIS_VERLAUF.flat()].join(" ");
    expect(alles).not.toMatch(/rechtssicher|Honorar|verweigern|garantiert|€|%|§/i);
  });
});
