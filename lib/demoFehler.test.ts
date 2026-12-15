import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEMO_FEHLER, DEMO_PROTOKOLL, DEMO_ZU_VIELE } from "./demoFehler";
import { AUTH_UNAVAILABLE_MESSAGE } from "./authAvailable";
import { browserMeldungBereinigen, fehlerAufbereiten } from "./fehlerlog";

// Besucher des Gastzugangs sehen keine Technik (Namen von Einstellungen, Statusseite, Datenbankcodes).
// Die Ursache gehört ins Fehlerprotokoll.
describe("Fehlertexte des Gastzugangs", () => {
  it("Seite, Route und Anmeldehinweis nennen keine Technik", () => {
    for (const datei of ["app/demo/page.tsx", "app/api/demo/route.ts", "lib/authAvailable.ts"]) {
      expect(readFileSync(datei, "utf8"), datei).not.toMatch(/NEXTAUTH|\/api\/status|Datenbankfehler/);
    }
    expect(AUTH_UNAVAILABLE_MESSAGE).toBe("Die Anmeldung ist gerade gestört. Bitte versuchen Sie es in einer Minute noch einmal oder schreiben Sie uns.");
  });

  it("die Texte haben den festen Wortlaut", () => {
    expect(DEMO_FEHLER).toBe("Das hat gerade nicht geklappt. Bitte versuchen Sie es in einer Minute noch einmal oder schreiben Sie uns.");
    expect(DEMO_ZU_VIELE).toBe("Von diesem Internetanschluss wurden gerade viele Demo-Praxen angelegt. Bitte versuchen Sie es in einer Stunde noch einmal.");
    // Die Seite macht aus „schreiben Sie uns“ einen E-Mail-Link: Der Satz muss so enden.
    expect(DEMO_FEHLER.endsWith(" schreiben Sie uns.")).toBe(true);
  });

  it("die Route antwortet mit den festen Texten und schreibt die Ursache ins Fehlerprotokoll", () => {
    const route = readFileSync("app/api/demo/route.ts", "utf8");
    expect(route).toContain("{ error: DEMO_ZU_VIELE }, { status: 429 }");
    expect(route.match(/\{ error: DEMO_FEHLER \}, \{ status: 500 \}/g)).toHaveLength(2);
    expect(route).toMatch(/fehlerSchreiben\(\{ quelle: "server", ort: "\/api\/demo"[^)]*\}, null, new Date\(\), true\)\.catch\(\(\) => false\)/);
  });

  it("die Seite übernimmt Texte des Servers nur bei 400 und 429 und meldet sonst ins Protokoll", () => {
    const seite = readFileSync("app/demo/page.tsx", "utf8");
    expect(seite).toContain("(res.status === 400 || res.status === 429) && typeof data.error === \"string\"");
    for (const k of ["anmeldedienst", "verbindung", "anmeldung", "sitzung"]) expect(seite).toContain(`allgemein(DEMO_PROTOKOLL.${k})`);
    expect(seite).toContain("allgemein(DEMO_PROTOKOLL.antwort(res.status))");
    expect(seite).toContain("fehlerMelden(new Error(meldung))");
    expect(seite).toContain("mailto:${BETREIBER.email}");
    // Ziel nach dem Start: die Übersicht, außer ?weiter nennt ein erlaubtes Ziel (lib/demoWeiter.ts).
    expect(seite).toContain("window.location.assign(ziel)");
    expect(readFileSync("lib/demoWeiter.ts", "utf8")).toContain('export const DEMO_START = "/dashboard";');
  });

  it("jede Meldung für das Protokoll übersteht die Bereinigung aus dem Browser unverändert", () => {
    const meldungen = [DEMO_PROTOKOLL.anmeldedienst, DEMO_PROTOKOLL.verbindung, DEMO_PROTOKOLL.antwort(500), DEMO_PROTOKOLL.antwort(503), DEMO_PROTOKOLL.anmeldung, DEMO_PROTOKOLL.sitzung];
    for (const m of meldungen) {
      expect(browserMeldungBereinigen(m)).toBe(m);
      expect(fehlerAufbereiten({ quelle: "browser", ort: "/demo", meldung: m }).meldung).toBe(m);
    }
    // Verschiedene Ursachen bleiben im Protokoll unterscheidbar.
    expect(new Set(meldungen).size).toBe(meldungen.length);
  });
});
