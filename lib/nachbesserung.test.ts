import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AVV_ECHTE_DATEN_SATZ, ECHTE_DATEN_SATZ, EMPFANG_SATZ, WER_SATZ } from "@/components/PraxisFaq";
import { WEBSITE_WISSEN } from "@/lib/hilfeWissen/website";
import { DEMO_START, DEMO_WEITER_EMPFANG, demoWeiter } from "@/lib/demoWeiter";
import { LAECHELN_SCHLUSS } from "@/lib/laecheln";

// Nachbesserungen nach der Prüfung: Häufige Fragen und Frag Sorrida sagen dasselbe, kein Versprechen über den Stand hinaus.

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const eintrag = (id: string) => WEBSITE_WISSEN.find((e) => e.id === id)!;

describe("Echte Daten erst mit dem Nachweis nach § 393 SGB V", () => {
  it("das C5-Testat gehört zum Nachweis, nicht zum Pilot mit Testdaten", () => {
    expect(ECHTE_DATEN_SATZ.indexOf("Sicherheitstestat (C5)")).toBeLessThan(ECHTE_DATEN_SATZ.indexOf("Bis dahin läuft der Pilot"));
    expect(ECHTE_DATEN_SATZ).not.toMatch(/Dafür verlangt/);
    expect(eintrag("web-echte-daten").antwort).toBe(ECHTE_DATEN_SATZ);
    expect(lies("components/PraxisFaq.tsx")).toContain('"Können wir schon mit echten Patientendaten arbeiten?",\n      ECHTE_DATEN_SATZ,');
  });

  it("AVV: die Unterschrift allein reicht nicht für echte Daten", () => {
    expect(AVV_ECHTE_DATEN_SATZ).toContain("erst mit unterschriebenem AVV und dem Nachweis nach § 393 SGB V");
    expect(eintrag("web-avv").antwort.endsWith(AVV_ECHTE_DATEN_SATZ)).toBe(true);
    for (const t of [lies("components/PraxisFaq.tsx"), eintrag("web-avv").antwort]) expect(t).not.toContain("Vor der Unterschrift verarbeitet");
  });
});

describe("Empfang und Betreiber", () => {
  it("Handgriffe werden weniger, sie fallen nicht ganz weg", () => {
    expect(EMPFANG_SATZ).toContain("Dafür werden Handgriffe weniger:");
    expect(EMPFANG_SATZ).not.toMatch(/fallen [^.]*weg/);
  });

  it("eine Person entwickelt und betreibt Sorrida; kein „wir“-Team", () => {
    expect(WER_SATZ).toContain("von einer Person entwickelt und betrieben");
    expect(eintrag("web-wer").antwort.startsWith(WER_SATZ)).toBe(true);
    for (const t of [lies("components/PraxisFaq.tsx"), eintrag("web-wer").antwort, lies("components/PilotProgram.tsx")]) {
      expect(t).not.toMatch(/Wir entwickeln|direkt mit uns/);
    }
  });
});

describe("Zusatzmodule stehen auch auf der Startseite dabei", () => {
  const seite = lies("app/page.tsx");
  it("Termine und Zahlungen mit Hinweis, Einrichtung kostenlos", () => {
    expect(seite).toContain("und buchen selbst (Zusatzmodul, im Pilot noch aus).");
    expect(seite).toContain("Zahlungen und Termine sind Zusatzmodule, im Pilot noch aus.");
    expect(seite).not.toContain("Einrichtung inklusive");
    expect(lies("app/fachgebiete/[id]/page.tsx")).toContain("dazu Zahlungen und Analyse (Zusatzmodule, im Pilot noch aus)");
  });
});

describe("Demo öffnet am Empfang", () => {
  it("nur feste Ziele, sonst die Übersicht", () => {
    expect(demoWeiter("/empfang")).toBe("/empfang");
    for (const w of [null, undefined, "", "//fremd.de", "https://fremd.de", "/settings"]) expect(demoWeiter(w)).toBe(DEMO_START);
    expect(lies("app/page.tsx")).toContain("`/demo?weiter=${DEMO_WEITER_EMPFANG}`");
    expect(DEMO_WEITER_EMPFANG).toBe("/empfang");
    expect(lies("app/demo/page.tsx")).toContain("window.location.assign(ziel);");
  });
});

describe("Zeitrechner und Pilot-Karte", () => {
  it("Lächeln-Link passt zur Überschrift des Zeitrechners", () => {
    expect(LAECHELN_SCHLUSS.link.text).toBe("Wie viel Zeit das Ihr Team heute kostet");
  });

  it("Pilot-Karte: Sprung zum Formular am Handy, Fokus nach dem Senden", () => {
    const k = lies("components/PilotProgram.tsx");
    expect(k).toMatch(/<a href="#pilot-formular" className="[^"]*lg:hidden"/);
    expect(k).toContain('id="pilot-formular"');
    expect(k.indexOf('href="#pilot-formular"')).toBeLessThan(k.indexOf('data-testid="pilot-punkte"'));
    expect(k).toMatch(/ref=\{dankeRef\} tabIndex=\{-1\}/);
    expect(k).toContain('querySelector<HTMLElement>("#p-kontakt")?.focus()');
  });

  it("Entwurf-Hinweis: Angebot statt zweitem „Prüfen“", () => {
    const f = lies("app/fachgebiete/[id]/page.tsx");
    expect(f).not.toContain("Prüfen Sie die Regeln Ihres Fachs");
    expect(f).toContain("gehen wir die Regeln Ihres Fachs gemeinsam mit Ihnen durch.");
  });
});
