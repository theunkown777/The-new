import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SEITEN_ANKER } from "@/lib/hilfeAnker";
import { BEDIENUNG } from "@/lib/hilfeWissen/bedienung";
import { RUNDGANG_APP, absatzText } from "@/lib/rundgang";

// F9: Aufklärung statt Umsatz. Keine Umsatzkennzahl in Editor, Vorschlagsliste und Übersicht;
// die Übersicht beginnt mit „Was gerade offen ist“ und zeigt ohne Freigabe keinen Eurobetrag.

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const UEBERSICHT = "app/(app)/dashboard/page.tsx";

describe("Aufklärung statt Umsatz (F9)", () => {
  it.each([
    "components/ProposalEditor.tsx",
    "app/(app)/proposals/page.tsx",
    UEBERSICHT,
    "app/(app)/settings/page.tsx",
    "app/(app)/abrechnung/page.tsx",
  ])("%s nennt keinen Mehrumsatz", (datei) => {
    expect(lies(datei)).not.toMatch(/Mehrumsatz|mehr Umsatz|liegen bleibt/i);
  });

  it("der Editor zeigt drei Kacheln ohne Prozent und ohne Plus, mit dem Betrag des Patienten", () => {
    const t = lies("components/ProposalEditor.tsx");
    const start = t.lastIndexOf("\n", t.indexOf('data-testid="editor-summen"'));
    const block = t.slice(start, t.indexOf("</div>", start));
    expect(block).toContain("sm:grid-cols-3");
    expect(block.match(/<Stat /g)?.length).toBe(4); // eine davon nur je nach Fach: Nur Kasse/Basis oder Anlässe
    expect(block).toContain('"Gewählter Plan"');
    expect(block).toContain("Gesamtbetrag, den die Praxis berechnet");
    expect(block).toMatch(/`Davon zahlt \$\{w\.derPerson\.replace\(\/\^D\/, "d"\)\} selbst`/);
    expect(block).toContain("formatEuro(summary.eigen)");
    expect(block).not.toMatch(/accent|%|"\+"/);
    expect(t).not.toMatch(/const delta = /);
  });

  it("Vorschlagsliste: Kennzahl „Kassenleistung gewählt“ statt Eurobetrag", () => {
    const t = lies("app/(app)/proposals/page.tsx");
    expect(t).toContain("Kassenleistung gewählt");
    expect(t).toContain("kasseGewaehlt(zahlen)");
    expect(t).toContain("angenommenen Vorschlägen");
    expect(t).not.toMatch(/acceptedDeltaCent/);
  });

  it("Übersicht: beginnt mit „Was gerade offen ist“, vor Wege-Trichter und Terminen", () => {
    const t = lies(UEBERSICHT);
    const kern = t.indexOf('data-testid="kern-zahlen"');
    const wege = t.indexOf('data-testid="wege-trichter"');
    const termine = t.indexOf('data-testid="heute"');
    const unten = t.indexOf('data-testid="untere-zahlen"');
    expect(kern).toBeGreaterThan(0);
    expect(kern).toBeLessThan(wege);
    expect(wege).toBeLessThan(termine);
    expect(termine).toBeLessThan(unten);
    expect(t).toContain('data-hilfe="heute-kern"');
    expect(t).toContain(">Was gerade offen ist</h2>");
    for (const [ziel, titel] of [
      ["/proposals/nachfassen", "Kosteninformation noch nicht geöffnet"],
      ["/eingang", "Rückmeldung offen"],
      ["/abrechnungspruefung#ohne_vereinbarung", "Vereinbarung nicht vermerkt"],
      ["/reports?status=ENTWURF", "Berichte zur Freigabe"],
    ]) {
      const i = t.indexOf(`href="${ziel}" className="card hover:bg-slate-50" data-testid="kern-`);
      expect(i, ziel).toBeGreaterThan(kern);
      expect(t.slice(i, i + 400), ziel).toContain(titel);
    }
    expect(t).toContain("zahlOhneVereinbarung(practiceId");
    expect(t).toMatch(/art: \{ in: \["VORSCHLAG_INTERESSE", "VORSCHLAG_RUECKRUF"\] \}/);
  });

  it("Übersicht: Termine nur mit dem Modul termine, Ausfallquote führt zu /termine", () => {
    const t = lies(UEBERSICHT);
    const termine = t.indexOf('data-testid="heute"');
    expect(t.slice(termine - 120, termine)).toMatch(/\{mitTerminen && \(\s*<section/);
    expect(t).toContain('data-hilfe="heute-termine"');
    const quote = t.indexOf("Ausfallquote</p>");
    const link = t.lastIndexOf("<Link", quote);
    expect(t.slice(link, quote)).toContain('href="/termine"');
    expect(t).not.toMatch(/href="\/abrechnungspruefung" className="card/);
    expect(t).toContain('modulAn(practice, "termine")');
  });

  it("Übersicht: kein Eurobetrag ohne Freigabe für die Analyse", () => {
    const t = lies(UEBERSICHT);
    expect(t).not.toMatch(/formatEuro/);
    expect(t).not.toMatch(/acceptedDeltaCent/);
    // formatCent steht nur im Block, der darfUmsatz verlangt.
    const treffer = [...t.matchAll(/formatCent\(/g)].map((m) => m.index!);
    expect(treffer.length).toBe(1);
    const block = t.lastIndexOf("{mitRechnungen && darfUmsatz && (", treffer[0]);
    expect(block).toBeGreaterThan(0);
    expect(t.slice(block, treffer[0])).not.toMatch(/\)\}\s*\n\s*\{/);
    // Ohne Freigabe: Karte „Geldbeträge“ ohne Zahl
    expect(t).toMatch(/\{!darfUmsatz && \(\s*<div className="card" data-testid="geld-ohne-freigabe">/);
    expect(t).toContain("nur mit Freigabe für die Analyse");
    // Rechnungssummen lädt die Übersicht nur mit Freigabe
    for (const m of t.matchAll(/prisma\.invoice\.(aggregate|findMany)/g)) {
      const zeile = t.slice(t.lastIndexOf("\n", m.index!), m.index!);
      expect(zeile).toContain("darfUmsatz && mitRechnungen ?");
    }
  });

  it("Übersicht: untere Zeile mit „Wartet auf Entscheidung“ und „Kassenleistung gewählt“, ohne Zahn-Karte „Offene Entwürfe“", () => {
    const t = lies(UEBERSICHT);
    expect(t).toContain("Wartet auf Entscheidung");
    expect(t).toContain("offene Vorschläge (Bedenkzeit)");
    expect(t).toContain("kasseGewaehlt(accepted)");
    expect(t).toContain("Kassenleistung gewählt");
    expect(t).not.toContain("Offene Entwürfe");
    expect(t).toContain("rechnungenAn: mitRechnungen");
  });

  it("Hilfe und Rundgang beschreiben die neue Übersicht", () => {
    expect(SEITEN_ANKER["heute-kern"]).toEqual({ seite: "/dashboard", name: "Bereich „Was gerade offen ist“" });
    expect(SEITEN_ANKER["heute-termine"].seite).toBe("/dashboard");
    const hilfe = BEDIENUNG.find((e) => e.id === "uebersicht")!;
    expect(hilfe.anker).toBe("heute-kern");
    expect(hilfe.antwort).toContain("vier Zahlen");
    const station = RUNDGANG_APP.find((s) => s.id === "uebersicht")!.text.map(absatzText);
    // Paket 5a: Ganz oben steht die Namenssuche für einen neuen Vorschlag, darunter die vier Zahlen.
    expect(station[0]).toContain("Oben legen Sie einen neuen Vorschlag an");
    expect(station.join(" ")).toContain("Darunter stehen vier Zahlen");
    expect(station.join(" ")).toContain("Nutzen Sie Termine in Sorrida");
    for (const satz of [hilfe.antwort, ...station]) expect(satz).not.toMatch(/Mehrumsatz|mehr Umsatz|liegen bleibt|[–—]| - /);
  });
});
