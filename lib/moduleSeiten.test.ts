// Seiten der Zusatzmodule (F4): Jede page.tsx eines Zusatzmoduls prüft ganz oben ihr Modul und leitet sonst
// zur Übersicht; die Übersicht erklärt dann freundlich, dass der Bereich ausgeblendet ist.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROUTEN, istZusatzmodul } from "@/lib/module";

const SEITEN = ROUTEN.filter((r) => r.datei.startsWith("(app)/") && r.datei.endsWith("page.tsx") && istZusatzmodul(r.modul) && !r.ausnahme);

describe("Seiten der Zusatzmodule", () => {
  it("es gibt solche Seiten (Termine, Zahlungen, Analyse …)", () => {
    expect(SEITEN.map((s) => s.datei)).toEqual(expect.arrayContaining(["(app)/termine/page.tsx", "(app)/zahlungen/page.tsx", "(app)/analyse/page.tsx"]));
  });
  it.each(SEITEN.map((s) => [s.datei, s.modul] as const))("%s prüft await nurMitModul(\"%s\")", (datei, modul) => {
    const t = readFileSync(join("app", datei), "utf8");
    expect(t).toContain(`await nurMitModul("${modul}")`);
    expect(t).toContain('from "@/lib/moduleServer"');
  });
  it("die Übersicht zeigt den Hinweis zum ausgeblendeten Bereich", () => {
    const t = readFileSync("app/(app)/dashboard/page.tsx", "utf8");
    expect(t).toContain("ausgeblendet-hinweis");
    expect(t).toContain("istZusatzmodul(");
    expect(t).toContain("ist in Ihrer Praxis zurzeit ausgeblendet");
  });
});
