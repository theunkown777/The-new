import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ALLE_ZUSATZMODULE, PILOT_STANDARD, moduleSet } from "@/lib/module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TeilenBlock } from "@/components/PatientExtras";
import { UI } from "@/lib/patientI18n";

// F7: Patientenportal im Pilot-Kern. Ohne die passenden Zusatzmodule zeigt das Portal keine Rechnungen, kein QR,
// keinen Bezahlt-Teil, keine Rückmeldung, keinen Termin, keinen Kurzcheck, keine Zweitmeinung, keinen Lese-Link
// und kein „Gerät merken“. Kern sind Behandlungsweg, Vorschlag, Wahl bestätigen, Anamnese und Dokumente.

const lies = (datei: string) => readFileSync(join(process.cwd(), datei), "utf8");
const PORTAL = "app/portal/[token]/page.tsx";
const VORSCHLAG_SEITEN = ["app/portal/[token]/vorschlag/[id]/page.tsx", "app/p/[token]/page.tsx"];

describe("Portal-Module im Pilot-Kern (F7)", () => {
  it("Pilot-Praxis: keines der Portal-Module ist an, mit allen Modulen alle", () => {
    const pilot = moduleSet({ zusatzmodule: PILOT_STANDARD });
    for (const m of ["rechnungen", "rueckmeldung", "termine", "kurzcheck", "geraet", "zweitmeinung", "leselink"] as const) {
      expect(pilot.has(m), m).toBe(false);
      expect(moduleSet({ zusatzmodule: ALLE_ZUSATZMODULE }).has(m), m).toBe(true);
    }
    // Rückmeldung braucht Termine: ohne Termine bleibt sie aus, auch wenn sie eingetragen ist.
    expect(moduleSet({ zusatzmodule: ["rueckmeldung"] }).has("rueckmeldung")).toBe(false);
    expect(moduleSet({ zusatzmodule: ["rueckmeldung", "termine"] }).has("rueckmeldung")).toBe(true);
    // Reine Privatpraxis: das Team schaltet nur „rechnungen“ ein.
    const privat = moduleSet({ zusatzmodule: ["rechnungen"] });
    expect(privat.has("rechnungen")).toBe(true);
    expect(privat.has("termine")).toBe(false);
  });

  it("Portal-Startseite fragt jedes Zusatzmodul ab", () => {
    const q = lies(PORTAL);
    expect(q).toContain("const m = moduleSet(practice)");
    expect(q).toContain('const mitRechnungen = m.has("rechnungen")');
    for (const s of ['m.has("kurzcheck")', 'm.has("termine")', 'm.has("rueckmeldung")', 'm.has("geraet")', "privacyOhneZahlung"]) expect(q, s).toContain(s);
    expect(q).toContain("zusatzmodule: true");
  });

  it("Rechnungen, QR, offener Betrag, Danke und Bezahlt-Liste nur mit dem Modul „rechnungen“", () => {
    const q = lies(PORTAL);
    expect(q).toContain("const rechnungen = mitRechnungen ? patient.invoices : []");
    // Offene und bezahlte Rechnungen (und damit der GiroCode) entstehen nur aus `rechnungen`.
    expect(q).toContain("const open = rechnungen.filter(");
    expect(q).toContain('const done = rechnungen.filter((i) => i.status === "BEZAHLT")');
    expect(q).not.toMatch(/patient\.invoices\.filter/);
    expect(q).toMatch(/open\.map\(async[\s\S]{0,400}QRCode\.toDataURL/);
    // Behandlungsweg ohne Rechnungsschritt
    expect(q).toContain("journey({ proposal: current, invoices: rechnungen, anamnesisSubmitted: false, rechnungenAn: mitRechnungen }, now)");
    expect(q).toContain("{mitRechnungen && open.length > 0 && (");
    expect(q).toContain("{searchParams.bezahlt && mitRechnungen && (");
    expect(q).toContain("{mitRechnungen && openInvoices.length > 0 && (");
    expect(q).toContain("{mitRechnungen && done.length > 0 && (");
    expect(q).toContain("{mitRechnungen ? t.privacy : t.privacyOhneZahlung}");
  });

  it("Rückmeldung fragt die Datenbank nur mit dem Modul ab; Termin, Kurzcheck und Gerät hängen am Modul", () => {
    const q = lies(PORTAL);
    expect(q).toMatch(/const besuch = m\.has\("rueckmeldung"\)\s*\?\s*offenerTermin\(\s*await prisma\.appointment\.findMany/);
    expect(q).toContain('{m.has("rueckmeldung") && besuch && (');
    expect(q).toContain('{m.has("termine") && (practice.buchungAktiv || naechsterTermin) && (');
    expect(q).toMatch(/\{m\.has\("kurzcheck"\) && \(\s*<section[^>]*data-testid="portal-fragen-hinweis"/);
    expect(q).toContain('{m.has("geraet") && <p data-testid="startbildschirm">');
    expect(q).toContain('const merkenErlaubt = darfAufGeraetMerken((await cookies()).getAll().map((c) => c.name)) && m.has("geraet");');
    expect(q).toMatch(/\{merkenErlaubt && \(\s*<PraxisMerken/);
  });

  it("Modell-Karte bleibt unverändert und hängt an keinem Modul (zurückgestellt)", () => {
    const q = lies(PORTAL);
    expect(q).toContain('data-testid="portal-modell-hinweis"');
    expect(q).toMatch(/\{modellMarken\.length > 0 && \(\s*<section className="mt-8" aria-labelledby="modell" data-testid="portal-modell-hinweis" lang="de" dir="ltr">/);
    const vorModell = q.slice(0, q.indexOf('data-testid="portal-modell-hinweis"'));
    expect(vorModell.slice(vorModell.lastIndexOf("</section>"))).not.toContain("m.has(");
    expect(q).toContain('data-testid="portal-modell-link"');
  });

  it("Dokumente, Vorschläge und „Wahl bestätigen“ bleiben Kern", () => {
    const q = lies(PORTAL);
    expect(q).toContain("{(docs > 0 || patient.anamnesisForms.length > 0) && (");
    expect(q).toContain('data-testid="portal-unterschreiben"');
  });

  it("Vorschau beim Teilen nennt Zahlungen nur mit dem Modul", () => {
    const q = lies(PORTAL);
    expect(q).toContain('fachText("Ihr Behandlungsweg und Unterlagen Ihrer Praxis.", k.fach)');
    expect(q).toContain('fachText("Ihr Behandlungsweg, Unterlagen und Zahlungen Ihrer Praxis.", k?.fach)');
    expect(lies("lib/portalKopf.ts")).toContain("zusatzmodule: true");
  });

  it.each(VORSCHLAG_SEITEN)("%s: Zweitmeinung und Lese-Link nur mit Modul, Erinnerung bleibt", (datei) => {
    const q = lies(datei);
    expect(q).toContain('m.has("zweitmeinung")');
    expect(q).toContain('m.has("leselink")');
    expect(q).toContain("zusatzmodule: true");
    // Abfragen nur, wenn das Modul an ist
    expect(q).toMatch(/const zweitmeinungen = m\.has\("zweitmeinung"\) \? await prisma\.zweitmeinung\.findMany/);
    // Lese-Links: ohne Modul keine neuen, vorhandene bleiben sichtbar und widerrufbar (Ausnahme in lib/module.ts)
    expect(q).toMatch(/const leseLinks = await leseLinksAktiv/);
    expect(q).toMatch(/const leselinkAn = m\.has\("leselink"\)/);
    expect(q).toMatch(/share=\{leselinkAn \|\| leseLinks\.length > 0 \? \{.*neuErlaubt: leselinkAn \}/);
    // Bedenkzeit-Erinnerung ist Kern
    expect(q).toMatch(/remind=\{/);
    expect(q).not.toMatch(/m\.has\("[a-z]+"\)[^\n]*remind/);
  });
});

describe("Lese-Links ohne Modul (Ausnahme in lib/module.ts)", () => {
  const links = [{ id: "l1", createdAt: "2026-12-01T10:00:00.000Z" }];
  const zeigen = (neuErlaubt: boolean, anfang = links) =>
    renderToStaticMarkup(createElement(TeilenBlock, { apiUrl: "/api/x", anfang, max: 3, lang: "de", t: UI.de, neuErlaubt }));

  it("vorhandene Links bleiben sichtbar und widerrufbar, neue gibt es nicht", () => {
    const html = zeigen(false);
    expect(html).toContain('data-testid="lese-link-widerrufen"');
    expect(html).not.toContain('data-testid="lese-link-erzeugen"');
    expect(html).not.toContain('data-testid="lese-link-grenze"');
  });
  it("ohne aktive Links und ohne Modul kein Block", () => expect(zeigen(false, [])).toBe(""));
  it("mit Modul wie bisher: Links und Knopf für neue", () => {
    const html = zeigen(true);
    expect(html).toContain('data-testid="lese-link-widerrufen"');
    expect(html).toContain('data-testid="lese-link-erzeugen"');
  });
  it("die Praxis zeigt geteilte Zweitmeinungen nur mit dem Modul (ohne Modul kann der Patient die Freigabe nicht zurücknehmen)", () => {
    expect(lies("app/(app)/proposals/[id]/page.tsx")).toMatch(/const zweitmeinungen = modulAn\(proposal\.practice, "zweitmeinung"\) \? proposal\.zweitmeinungen : \[\]/);
  });
});
