// Erste Schritte einer neuen Praxis: Reihenfolge, Kern und „Später“, erster offener Schritt. Ohne Datenbank.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KERN_SCHRITTE, SPAETER_SCHRITTE, einrichtungOrdnen } from "./einrichtung";

const lies = (d: string) => readFileSync(d, "utf8");

describe("Erste Schritte: Ordnung", () => {
  it("drei Kernschritte in fester Reihenfolge, nummeriert 1 bis 3", () => {
    expect(KERN_SCHRITTE).toEqual(["patient", "abschluss", "preise"]);
    const o = einrichtungOrdnen({}, false);
    expect(o.kern.map((s) => `${s.nr} ${s.id}`)).toEqual(["1 patient", "2 abschluss", "3 preise"]);
  });

  it("„Später“: Team, Praxissoftware, Ausgangswerte; Bank nur mit Modul Rechnungen", () => {
    expect(SPAETER_SCHRITTE).toEqual(["team", "pvs", "ausgang", "bank"]);
    expect(einrichtungOrdnen({}, false).spaeter.map((s) => s.id)).toEqual(["team", "pvs", "ausgang"]);
    expect(einrichtungOrdnen({}, true).spaeter.map((s) => s.id)).toEqual(["team", "pvs", "ausgang", "bank"]);
  });

  it("nur der erste offene Kernschritt ist dran; der Zähler zählt nur Kernschritte", () => {
    const leer = einrichtungOrdnen({}, true);
    expect(leer.ersterOffen).toBe("patient");
    expect(leer.kernErledigt).toBe(0);
    expect(leer.kernOffen).toBe(true);

    const patient = einrichtungOrdnen({ patient: true, team: true, pvs: true, ausgang: true, bank: true }, true);
    expect(patient.ersterOffen).toBe("abschluss");
    expect(patient.kernErledigt).toBe(1);

    // Reihenfolge zählt, nicht was zuerst erledigt wurde: Preise fertig, Patient offen → Patient ist dran.
    const preise = einrichtungOrdnen({ preise: true }, false);
    expect(preise.ersterOffen).toBe("patient");
    expect(preise.kernErledigt).toBe(1);
  });

  it("alle Kernschritte erledigt: kein Knopf mehr, „Später“ bleibt, bis auch das erledigt ist", () => {
    const kern = einrichtungOrdnen({ patient: true, abschluss: true, preise: true }, false);
    expect(kern.ersterOffen).toBeNull();
    expect(kern.kernOffen).toBe(false);
    expect(kern.kernErledigt).toBe(3);
    expect(kern.offen).toBe(true);

    const alles = einrichtungOrdnen({ patient: true, abschluss: true, preise: true, team: true, pvs: true, ausgang: true }, false);
    expect(alles.offen).toBe(false);
    // Ohne Modul Rechnungen hält die fehlende Bankverbindung nichts offen, mit Modul schon.
    expect(einrichtungOrdnen({ patient: true, abschluss: true, preise: true, team: true, pvs: true, ausgang: true }, true).offen).toBe(true);
  });
});

describe("Erste Schritte: Darstellung und Übersicht", () => {
  const komponente = lies("components/Einrichtung.tsx");
  const uebersicht = lies("app/(app)/dashboard/page.tsx");

  it("Überschrift, Zähler, nur ein Hauptknopf, Kennungen bleiben", () => {
    expect(komponente).toContain('ft("Ihre ersten Schritte")');
    expect(komponente).toMatch(/\{stand\.kernErledigt\} von \{stand\.kern\.length\} erledigt/);
    expect(komponente.match(/btn-primary/g)?.length).toBe(1);
    expect(komponente).toMatch(/const knopf = s\.id === stand\.ersterOffen/);
    expect(komponente).toContain('data-testid="einrichtung" data-hilfe="einrichtung"');
    expect(komponente).toContain("data-testid={`einrichtung-${s.id}`}");
    expect(komponente).toContain("data-fertig=");
    expect(komponente).toContain("<Haken");
    expect(komponente).not.toMatch(/emerald-|green-|line-through/);
  });

  it("die Übersicht rechnet den Stand einmal und zeigt immer nur eine Führung", () => {
    expect(uebersicht).toContain("const einrichtung = await einrichtungStand(practiceId, session!.user.role === \"admin\")");
    expect(uebersicht).toContain("<Einrichtung stand={einrichtung} />");
    expect(uebersicht).toContain("{!einrichtungOffen && <RundgangHinweis ");
    expect(uebersicht).toContain("const einfach = einrichtungOffen && patientCount === 0");
  });

  it("ohne Patienten bei offenem Kernschritt: Zahlen, Wege und Abschluss-Knopf ausgeblendet", () => {
    const knopf = uebersicht.indexOf('data-hilfe="uebersicht-abschluss"');
    expect(uebersicht.slice(knopf - 200, knopf)).toContain("{!einfach && <Link");
    const block = uebersicht.indexOf("{!einfach && (<>");
    expect(block).toBeGreaterThan(0);
    expect(block).toBeLessThan(uebersicht.indexOf('data-testid="kern-zahlen"'));
    expect(uebersicht.indexOf("</>)}")).toBeGreaterThan(uebersicht.indexOf('data-testid="wege-trichter"'));
    expect(uebersicht.indexOf("</>)}")).toBeLessThan(uebersicht.indexOf('data-testid="untere-zahlen"'));
  });
});

describe("Einstieg: Hinweiszeile und Führung im Gastzugang", () => {
  it("Hinweiszeile: Papier mit Haarlinie, keine farbige Fläche, keine Pillen", () => {
    const zeile = lies("components/Hinweiszeile.tsx");
    expect(zeile).toContain("border-b border-linie bg-papier px-4 py-2 text-sm text-tinte sm:px-6 lg:px-10");
    expect(zeile).not.toMatch(/bg-brand-|bg-amber-|rounded-full/);
    for (const d of ["components/TestdatenBand.tsx", "components/DemoBanner.tsx", "components/VerifyEmailBanner.tsx"]) {
      const t = lies(d);
      expect(t, d).toContain("Hinweiszeile");
      expect(t, d).not.toMatch(/bg-brand-50|bg-amber-50|rounded-full/);
    }
  });

  it("Weg zur eigenen Praxis und Pilot-Link der Führung führen zur Pilot-Anfrage", () => {
    const banner = lies("components/DemoBanner.tsx");
    expect(banner).toMatch(/href: PILOT_ZIEL, text: "Pilotplatz anfragen"/);
    expect(banner).toContain('data-testid="demo-eigene-praxis"');
    const fuehrung = lies("components/DemoFuehrung.tsx");
    expect(fuehrung).toMatch(/<Link href=\{PILOT_ZIEL\}[^>]*data-testid=\{tid\("demo-fuehrung-pilot"\)\}/);
    expect(fuehrung).not.toContain("/hilfe#pilot");
    // Aktueller Schritt Bordeaux, erledigte mit Salbei-Haken; keine Kreise mehr.
    expect(fuehrung).toMatch(/dran \? "font-semibold text-brand-700/);
    expect(fuehrung).toMatch(/erledigt \? <Haken/);
    expect(fuehrung).not.toMatch(/rounded-full/);
  });
});
