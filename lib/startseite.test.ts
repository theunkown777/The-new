// Startseite „Das Blatt“: Auftakt und sechs Teile in fester Reihenfolge (docs/GESTALTUNG.md, Abschnitt Startseite).
// Seit Verbesserung 7. Der Rundgang (lib/rundgang.ts) und „Auf dieser Seite“ folgen derselben Reihenfolge.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RUNDGANG_WEBSITE } from "@/lib/rundgang";

const seite = readFileSync("app/page.tsx", "utf8");
const REIHENFOLGE = ["blatt", "ablauf", "fach", "daten", "preise", "start"];

describe("Startseite: sechs Teile", () => {
  it("die Teile stehen in der Reihenfolge blatt, ablauf, fach, daten, preise, start, nummeriert 1 bis 6", () => {
    const teile = [...seite.matchAll(/<Teil id="([a-z]+)" nr=\{(\d+)\}/g)].map((m) => [m[1], Number(m[2])]);
    expect(teile).toEqual(REIHENFOLGE.map((id, i) => [id, i + 1]));
  });

  it("der Auftakt steht vor dem ersten Teil", () => {
    expect(seite.indexOf('id="auftakt"')).toBeGreaterThan(-1);
    expect(seite.indexOf('id="auftakt"')).toBeLessThan(seite.indexOf('<Teil id="blatt"'));
  });

  it("„Auf dieser Seite“ nennt dieselben sechs Teile in derselben Reihenfolge", () => {
    const block = seite.slice(seite.indexOf("const INHALT"), seite.indexOf("];", seite.indexOf("const INHALT")));
    expect([...block.matchAll(/\["#([a-z]+)"/g)].map((m) => m[1])).toEqual(REIHENFOLGE);
  });

  it("der Rundgang der Website folgt der Reihenfolge der Teile", () => {
    expect(RUNDGANG_WEBSITE.map((s) => s.anker[0])).toEqual(REIHENFOLGE);
  });
});
