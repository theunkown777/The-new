// Pilot mit erfundenen Daten (F3): Band, Sperren und Texte. Liest den Quelltext, ohne Datenbank.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { execFileSync } from "child_process";
import path from "path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { TESTDATEN_BAND_TEXT, TestdatenBand } from "@/components/TestdatenBand";
import { BESTAETIGUNG_VERTRAGSTEXTE, VERTRAGSTEXTE_FASSUNG } from "./registrierung";
import { WEBSITE_WISSEN } from "./hilfeWissen/website";
import { mitTestdatenSperre } from "@/lib/testdatenSperre";

const lies = (datei: string) => readFileSync(path.join(process.cwd(), datei), "utf8");
const SATZ = "Echte Patientendaten erst ab dem Tag, den Sorrida Ihnen schriftlich bestätigt";
const BAND = "Pilot mit erfundenen Daten. Bitte keine echten Patientendaten eingeben.";

describe("Testdaten-Band", () => {
  it("hat den Text wörtlich, Rolle und Kennung", () => {
    expect(TESTDATEN_BAND_TEXT).toBe(BAND);
    const html = renderToStaticMarkup(createElement(TestdatenBand));
    expect(html).toContain(BAND);
    expect(html).toContain('role="note"');
    expect(html).toContain('data-testid="testdaten-band"');
    expect(html).toMatch(/sticky top-0/);
    // Ruhige Zeile auf Papier mit Haarlinie, keine farbige Fläche (components/Hinweiszeile.tsx).
    expect(html).toMatch(/border-b border-linie bg-papier/);
    expect(html).not.toMatch(/bg-brand-/);
  });

  it("steht im Praxis-Layout nach dem Demo-Band, nur ohne Demo", () => {
    const layout = lies("app/(app)/layout.tsx");
    expect(layout).toMatch(/import \{ TestdatenBand \} from "@\/components\/TestdatenBand"/);
    expect(layout).toMatch(/\{currentUser\?\.practice\.nurTestdaten && !demo && <TestdatenBand \/>\}/);
    expect(layout.indexOf("<TestdatenBand />")).toBeGreaterThan(layout.indexOf("<DemoBanner"));
  });

  it("steht auch am Empfangs-Tablet und im Fenster aus der Praxissoftware, nicht in Demo-Praxen", () => {
    expect(lies("app/uebergabe/layout.tsx")).toMatch(/practice\.nurTestdaten && !a\.patient\.practice\.isDemo && <TestdatenBand \/>/);
    expect(lies("lib/empfangServer.ts")).toMatch(/practice: \{ select: \{[^}]*nurTestdaten: true/);
    expect(lies("app/embed/layout.tsx")).toMatch(/praxis\?\.nurTestdaten && !praxis\.isDemo && <TestdatenBand \/>/);
  });
});

describe("Sperren im Pilot", () => {
  it("Liste einlesen: Seite zeigt die Sperre statt des Imports", () => {
    const seite = lies("app/(app)/patients/import/page.tsx");
    expect(seite).toMatch(/nurTestdaten: true/);
    expect(seite).toMatch(/const testdatenSperre = !!practice\?\.nurTestdaten && !practice\.isDemo/);
    expect(seite).toContain('data-testid="import-testdaten-sperre"');
    expect(seite).toContain("Liste einlesen ist im Pilot gesperrt. Bis Sorrida Ihnen den Tag für echte Patientendaten schriftlich bestätigt, arbeiten Sie mit erfundenen Testdaten. Legen Sie dafür einzelne Testpatienten an.");
    expect(seite).toMatch(/href="\/patients\/new"[^>]*>\{ft\("Testpatient anlegen"\)\}/);
    // Die Sperre kommt vor dem Import-Formular
    expect(seite.indexOf("testdatenSperre ?")).toBeLessThan(seite.indexOf("<PatientenImport"));
  });

  it("Liste einlesen: Route antwortet mit 403, bevor eine Zeile gelesen wird", () => {
    const route = lies("app/api/patients/import/route.ts");
    expect(route).toMatch(/select: \{ isDemo: true, nurTestdaten: true \}/);
    const sperre = route.indexOf("if (practice.nurTestdaten && !practice.isDemo)");
    expect(sperre).toBeGreaterThan(0);
    expect(route.slice(sperre, sperre + 200)).toContain('"Im Pilot mit erfundenen Daten ist das Einlesen von Listen gesperrt." }, { status: 403 }');
    expect(sperre).toBeLessThan(route.indexOf("req.json()"));
    expect(sperre).toBeLessThan(route.indexOf("consumeAttempt("));
  });

  it("Liste einlesen fällt aus Menü, Suche, Rundgang, Hilfe und Patientenliste, menueRechte bleibt rein", () => {
    expect(lies("app/(app)/layout.tsx")).toMatch(/const menue = mitTestdatenSperre\(menueRoh, currentUser\?\.practice\)/);
    expect(lies("app/api/suche/route.ts")).toMatch(/const rechte = mitTestdatenSperre\(menue, practice\)/);
    expect(lies("lib/permissions.ts")).toMatch(/rechte: mitTestdatenSperre\(roh, praxis\)/);
    for (const d of ["app/(app)/hilfe-praxis/page.tsx", "app/api/ki/hilfe/route.ts", "components/RundgangHinweis.tsx", "components/RundgangStart.tsx"]) {
      expect(lies(d), d).toContain("sichtRechteVon(");
      expect(lies(d), d).not.toContain("menueRechteVon(");
    }
    expect(lies("app/(app)/patients/page.tsx")).toMatch(/darfEinlesen = rechtEinlesen && !importGesperrt\(praxisDaten\)/);
    expect(lies("lib/rollen.ts")).not.toMatch(/nurTestdaten/);
    // Die Regel selbst: gesperrt nur im Pilot mit Testdaten, nie in der Demo, und nie mehr Rechte als vorher.
    const r = { import: true, zahlungen: false };
    expect(mitTestdatenSperre(r, { nurTestdaten: true, isDemo: false }).import).toBe(false);
    expect(mitTestdatenSperre(r, { nurTestdaten: true, isDemo: true }).import).toBe(true);
    expect(mitTestdatenSperre(r, { nurTestdaten: false, isDemo: false }).import).toBe(true);
    expect(mitTestdatenSperre({ ...r, import: false }, null).import).toBe(false);
    expect(mitTestdatenSperre(r, null)).toEqual(r);
  });

  it("E-Mails an Patienten: Sperre direkt nach der Demo-Sperre, vor Termin und Rechnung", () => {
    const route = lies("app/api/nachrichten/route.ts");
    expect(route).toMatch(/select: \{[^}]*nurTestdaten: true/);
    const demo = route.indexOf("if (practice?.isDemo)");
    const sperre = route.indexOf("if (practice?.nurTestdaten)");
    expect(demo).toBeGreaterThan(0);
    expect(sperre).toBeGreaterThan(demo);
    expect(route.slice(sperre)).toMatch(/^if \(practice\?\.nurTestdaten\) return NextResponse\.json\(\{ error: "Im Pilot mit erfundenen Daten verschickt Sorrida keine E-Mails an Patienten\. Es wurde nichts verschickt; bitte den Text kopieren\." \}, \{ status: 403 \}\);/);
    for (const spaeter of ["modulFehlt(", "prisma.invoice.findFirst", "prisma.appointment.findFirst", "sendEmail("]) {
      expect(sperre, spaeter).toBeLessThan(route.indexOf(spaeter));
    }
  });

  it("öffentliche Buchungsseite: Beispiel-Hinweis auch im Pilot", () => {
    expect(lies("lib/terminanfrageLoad.ts")).toMatch(/nurTestdaten: true/);
    const seite = lies("app/t/[kennung]/page.tsx");
    expect(seite).toMatch(/const beispiel = praxis\.isDemo \|\| praxis\.nurTestdaten/);
    expect(seite).toMatch(/\{beispiel && \(/);
    expect(seite).toMatch(/beispiel=\{beispiel\}/);
    const route = lies("app/api/t/[kennung]/route.ts");
    expect(route).toMatch(/const beispiel = praxis\.isDemo \|\| praxis\.nurTestdaten/);
    expect(route).not.toMatch(/beispiel: praxis\.isDemo/);
  });

  it("keine Oberfläche schaltet nurTestdaten, echteDatenAb oder zusatzmodule um", () => {
    // Schreibend nur im Skript des Sorrida-Teams (scripts/praxis-schalter.ts). In app/ und components/ darf kein
    // Schreibzugriff auf die Praxis diese Felder enthalten; lesen (select) ist erlaubt.
    const dateien = execFileSync("grep", ["-rlE", "practice\\.(update|updateMany|upsert|create)\\(", "app", "components", "lib"], { cwd: process.cwd(), encoding: "utf8" })
      .split("\n")
      .filter((d) => d && !d.endsWith(".test.ts"));
    expect(dateien.length).toBeGreaterThan(0);
    for (const d of dateien) {
      const s = lies(d);
      for (const m of s.matchAll(/practice\.(update|updateMany|upsert|create)\(/g)) {
        const aufruf = s.slice(m.index, m.index + 900);
        // lib/demo.ts legt Demo-Praxen mit zusatzmodule: [] an (Kern-Ansicht); nurTestdaten bleibt dort beim Standard.
        const verboten = d === "lib/demo.ts" ? /\b(nurTestdaten|echteDatenAb)\s*:/ : /\b(nurTestdaten|echteDatenAb|zusatzmodule)\s*:/;
        expect(aufruf, d).not.toMatch(verboten);
      }
    }
  });
});

describe("Texte", () => {
  it("Registrierung: Ich-Form, neue Fassung", () => {
    expect(BESTAETIGUNG_VERTRAGSTEXTE).toBe(
      "Ich habe das Muster des Vertrags zur Auftragsverarbeitung und die Angaben dazu gelesen, wofür Sorrida bestimmt ist. Echte Patientendaten gebe ich erst ab dem Tag ein, den Sorrida mir schriftlich bestätigt. Bis dahin arbeiten wir mit erfundenen Testdaten.",
    );
    expect(VERTRAGSTEXTE_FASSUNG).not.toBe("2026-11-16");
    expect(VERTRAGSTEXTE_FASSUNG).toBe("2026-12-07");
  });

  it("AVV-Muster und Pilotprogramm nennen den Satz zu echten Daten", () => {
    const avv = lies("app/avv/page.tsx").replace(/\s+/g, " ");
    expect(avv).toContain(`${SATZ}. Bis dahin arbeiten Pilotpraxen mit erfundenen Testdaten.`);
    expect(avv).toContain('const STAND = "07.12.2026"');
    expect(avv).not.toContain("Bis dahin dürfen in Sorrida keine echten");
    // Seit dem Umbau „Das Blatt“ ist PilotProgram nur das Formular. Die Erklärung steht auf der Pilot-Ansicht der Hilfe-Seite
    // (app/hilfe/page.tsx) mit den Texten aus lib/einstieg.ts. Die Zeile „30 % Nachlass“ ist entfallen (keine Prozent-Versprechen).
    const pilot = lies("components/PilotProgram.tsx").replace(/\s+/g, " ");
    const einstieg = lies("lib/einstieg.ts").replace(/\s+/g, " ");
    const hilfe = lies("app/hilfe/page.tsx").replace(/\s+/g, " ");
    expect(einstieg).toContain("Echte Patientendaten erst ab dem Tag, den wir Ihnen schriftlich bestätigen.");
    expect(einstieg).toContain("Sie arbeiten mit erfundenen Testdaten, bis wir echte Daten schriftlich freigeben.");
    // Keine feste Zahl von Pilotpraxen, solange sie nicht entschieden ist.
    expect(hilfe).toContain("Sorrida ist neu. Bevor wir es breit anbieten, prüfen wir es mit wenigen Pilotpraxen.");
    expect(hilfe).toContain("PILOT_BEDINGUNGEN");
    for (const t of [pilot, einstieg, hilfe]) expect(t).not.toMatch(/\d+ ?% Nachlass/);
    expect(lies("app/(app)/settings/page.tsx")).toContain(`Pilot mit erfundenen Daten. ${SATZ}.`);
  });

  it("FAQ und Hilfe: Frage zu echten Patientendaten nach „Wo liegen die Daten?“", () => {
    const faq = lies("components/PraxisFaq.tsx");
    const frage = "Können wir schon mit echten Patientendaten arbeiten?";
    expect(faq.indexOf(frage)).toBeGreaterThan(faq.indexOf('"Wo liegen die Daten?"'));
    expect(faq).toContain("Noch nicht. Für Gesundheitsdaten in der Cloud braucht Sorrida zuerst den Nachweis nach § 393 SGB V. Bis dahin läuft der Pilot mit erfundenen Testdaten.");
    const ids = WEBSITE_WISSEN.map((e) => e.id);
    expect(ids.indexOf("web-echte-daten")).toBe(ids.indexOf("web-daten") + 1);
    const e = WEBSITE_WISSEN.find((x) => x.id === "web-echte-daten")!;
    expect(e).toMatchObject({ frage, pfad: "Häufige Fragen", href: "/hilfe#faq", anker: "website:daten", stichwoerter: ["echte Daten", "Patientendaten", "Testdaten", "393", "Pilot"] });
    expect(e.art).toBe(WEBSITE_WISSEN.find((x) => x.id === "web-daten")!.art);
  });

  it("Einrichtung, Praxissoftware und Einstellungen im Pilot", () => {
    const einrichtung = lies("components/Einrichtung.tsx");
    expect(einrichtung).toContain('ft("Erfundenen Testpatienten anlegen")');
    expect(einrichtung).toContain('ft("Bitte keine echten Patientendaten. Der Pilot läuft mit erfundenen Daten.")');
    expect(lies("app/(app)/settings/connector/page.tsx")).toContain("Im Pilot nur mit einem erfundenen Testpatienten in der Praxissoftware ausprobieren.");
    const settings = lies("app/(app)/settings/page.tsx");
    expect(settings).toContain('data-testid="pilot-stand"');
    expect(settings).toContain("Echte Patientendaten freigegeben ab ${freigabeTag}.");
    expect(settings).toContain("Weitere Bereiche schaltet das Sorrida-Team nach Absprache ein.");
  });

  it("keine verbotenen Wörter in den neuen Texten", () => {
    for (const d of ["components/TestdatenBand.tsx", "lib/praxisSchalter.ts", "scripts/praxis-schalter.ts", "components/PilotProgram.tsx", "components/PraxisFaq.tsx", "lib/hilfeWissen/website.ts", "app/avv/page.tsx"]) {
      const s = lies(d);
      for (const w of ["anonymisiert", "zertifiziert", "C5-konform", "Mehrumsatz", "mehr Umsatz", "alles automatisch"]) expect(s, `${d}: ${w}`).not.toContain(w);
    }
  });
});
