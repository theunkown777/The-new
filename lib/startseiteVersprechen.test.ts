// Startseite: keine Zeitersparnis und nicht „weniger Arbeit“ versprechen, solange nichts gemessen ist (dieselbe Regel wie
// für die Fachseiten, lib/fachseitenVersprechen.test.ts). Gefunden am 31.12.2026 im Lächeln-Zitat.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { LAECHELN_SCHLUSS, LAECHELN_SEITEN } from "@/lib/laecheln";

const VERSPRECHEN = /\bspart\b|\bsparen\b|einspar|Zeitersparnis|Zeitgewinn|weniger (Arbeit|Schreibarbeit|Aufwand|Zeit|Anrufe|Rückfragen)|mehr Umsatz/i;
const ohneKommentare = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const lies = (datei: string) => ohneKommentare(readFileSync(join(process.cwd(), datei), "utf8"));

describe("Startseite verspricht keine Ersparnis", () => {
  it("in keinem Baustein unter components/start und nicht in app/page.tsx", () => {
    const dateien = ["app/page.tsx", ...readdirSync(join(process.cwd(), "components/start")).filter((n) => n.endsWith(".tsx")).map((n) => `components/start/${n}`)];
    expect(dateien.length).toBeGreaterThan(5);
    for (const d of dateien) expect(lies(d), d).not.toMatch(VERSPRECHEN);
  });

  it("das Lächeln-Zitat sagt, was die Praxis bekommt", () => {
    for (const s of [...Object.values(LAECHELN_SEITEN).map((x) => x.text), LAECHELN_SCHLUSS.text]) expect(s).not.toMatch(VERSPRECHEN);
    expect(LAECHELN_SEITEN.praxis.text).toMatch(/Kosteninformation/);
    expect(lies("components/start/LaechelnZitat.tsx")).toContain("Die Praxis hat ihren Nachweis");
  });

  it("die Prüfung erkennt die alten Sätze", () => {
    expect("Weniger Schreibarbeit nach dem Gespräch.").toMatch(VERSPRECHEN);
    expect("Die Praxis hat weniger Arbeit, der Patient versteht, was er bekommt.").toMatch(VERSPRECHEN);
  });
});
