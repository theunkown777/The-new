import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ZEICHENFLAECHE_AN } from "@/lib/agreement";
import { PORTAL_UI } from "@/lib/portalI18n";
import { EINGANG_ARTEN } from "@/lib/eingang";

// F1: Patienten bestätigen ihre Wahl digital; unterschrieben wird nur auf Papier. Die digitale Bestätigung darf
// nirgends wie eine Unterschrift klingen.
const VERBOTEN = /digital unterschrieben|Einverständnis unterschreiben|Lesen und unterschreiben|mit dem Finger|Unterschrieben am|Vereinbarung unterschrieben"/;

const alle = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? alle(p) : /\.(tsx?|jsx?)$/.test(n) ? [p] : [];
  });

const DATEIEN = [
  "components/SignAgreement.tsx",
  ...alle("app/uebergabe"),
  "app/portal/[token]/vereinbarung/[id]/page.tsx",
  "app/(app)/proposals/[id]/page.tsx",
  "components/vorschlag/ErgebnisGespraech.tsx",
  "app/(app)/patients/page.tsx",
  "lib/eingang.ts",
  "lib/journey.ts",
  "lib/nachfassen.ts",
  "lib/gdtErgebnis.ts",
  "lib/antwortBausteine.ts",
];

describe("Wahl bestätigen statt unterschreiben", () => {
  it("kein Unterschriften-Wort für die digitale Bestätigung", () => {
    expect(DATEIEN.length).toBeGreaterThan(10);
    for (const d of DATEIEN) expect(readFileSync(d, "utf8"), d).not.toMatch(VERBOTEN);
    expect(PORTAL_UI.de.sign).not.toMatch(VERBOTEN);
    expect(PORTAL_UI.de.signed).not.toMatch(VERBOTEN);
    expect(PORTAL_UI.de.sign).toBe("Wahl bestätigen");
    expect(PORTAL_UI.de.signed).toBe("Kosteninformation digital bestätigt");
    expect(EINGANG_ARTEN.VEREINBARUNG.titel).toBe("Kosteninformation digital bestätigt");
  });

  it("der Hinweis auf die Vereinbarung auf Papier steht vor dem Knopf „Wahl bestätigen“", () => {
    const q = readFileSync("components/SignAgreement.tsx", "utf8");
    const hinweis = q.indexOf('id="hinweis-papier"');
    const satz = q.indexOf("Das ist noch nicht die schriftliche Vereinbarung. Die schriftliche Vereinbarung unterschreiben Sie vor der Behandlung in der Praxis auf Papier.");
    const knopf = q.indexOf('"Wahl bestätigen"');
    expect(hinweis).toBeGreaterThan(-1);
    expect(satz).toBeGreaterThan(hinweis);
    expect(knopf).toBeGreaterThan(satz);
    expect(q).toContain('aria-describedby="hinweis-papier"');
    expect(q).toContain("Ich habe die Kosteninformation gelesen und bestätige meine Wahl.");
  });

  it("die Zeichenfläche ist aus; die APIs speichern dann kein Bild", () => {
    expect(ZEICHENFLAECHE_AN).toBe(false);
    for (const d of ["app/api/portal/[token]/vereinbarung/[id]/route.ts", "app/api/empfang/patient/vereinbarung/[id]/route.ts"]) {
      const q = readFileSync(d, "utf8");
      expect(q, d).toContain("agreedSignature: ZEICHENFLAECHE_AN ? (parsed.data.signature ?? null) : null");
    }
    expect(readFileSync("app/api/portal/[token]/vereinbarung/[id]/route.ts", "utf8")).toContain('agreedWeg: "PORTAL"');
    expect(readFileSync("app/api/empfang/patient/vereinbarung/[id]/route.ts", "utf8")).toContain('agreedWeg: "TABLET"');
  });

  it("das Blatt zum Drucken gibt es auch ohne digitale Bestätigung, nur nicht bei abgelehnten Vorschlägen", () => {
    const q = readFileSync("app/api/proposals/[id]/einverstaendnis/route.ts", "utf8");
    expect(q).not.toContain("agreedAt: { not: null }");
    expect(q).toContain('status: { not: "ABGELEHNT" }');
  });
});

describe("Keine Vorgabe von 80 % bei PKV (F2)", () => {
  it("Editor und Demo setzen den Erstattungssatz nicht mehr von selbst", () => {
    for (const d of ["components/ProposalEditor.tsx", "components/vorschlag/SchrittPatient.tsx", "lib/demo.ts", "lib/demoBulk.ts"]) expect(readFileSync(d, "utf8"), d).not.toMatch(/"PKV" \? 80/);
  });
});
