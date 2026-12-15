// Regeln für die Website „Das Blatt“ (Spezifikation 2 und 12): Was in umgebauten Dateien nicht mehr vorkommen darf.
// GEPRUEFT wächst mit jedem Umbau. Ersetzt die frühere Prüfung des Lächeln-Zitats.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const lies = (d: string) => readFileSync(d, "utf8");

/** Umgebaute Dateien der Website. */
const GEPRUEFT = [
  "components/start/JournalKopf.tsx",
  "components/start/KopfLink.tsx",
  // Paket 2: Startseite und was dazugehört
  "app/page.tsx",
  "components/FachWahl.tsx",
  "components/PricingPlans.tsx",
  "components/start/Rundgang.tsx",
  "components/Grundsaetze.tsx",
  "components/ZeitRechner.tsx",
  // Paket 3: Fachseiten, Hilfe mit Pilot-Ansicht, Pilot-Formular, Register (geschlossen)
  "app/fachgebiete/[id]/page.tsx",
  "app/fachgebiete/andere/page.tsx",
  "app/hilfe/page.tsx",
  "app/register/page.tsx",
  "components/PilotProgram.tsx",
  "components/SupportForm.tsx",
  "components/PraxisFaq.tsx",
  "components/Entlastung.tsx",
  // Paket 4: übrige öffentliche Seiten, Demo, Anmeldung, Registrierung (offen)
  "components/PublicShell.tsx",
  "app/vorschau/page.tsx",
  "components/VorschauDemo.tsx",
  "app/leistungen/page.tsx",
  "app/leistungen/[id]/page.tsx",
  "app/rechner/page.tsx",
  "components/rechner/RechnerSeite.tsx",
  "components/rechner/Rechner.tsx",
  "app/ratgeber/page.tsx",
  "components/ArticlePage.tsx",
  "app/neu/page.tsx",
  "app/status/page.tsx",
  "app/vertrauen/page.tsx",
  "components/LegalPage.tsx",
  "app/demo/page.tsx",
  "app/login/page.tsx",
  "components/RegisterForm.tsx",
  // Paket 6: Restprüfung – kurze Seiten des Einstiegs, „nicht gefunden“ und geteilte Bausteine der öffentlichen Seiten
  "app/not-found.tsx",
  "app/forgot-password/page.tsx",
  "app/reset-password/page.tsx",
  "app/verify-email/page.tsx",
  "app/fachgebiete/page.tsx",
  "app/zahnmedizin/page.tsx",
  "components/Zweckbestimmung.tsx",
  "components/WebsiteHilfe.tsx",
  "components/start/MenueSchliessen.tsx",
  "components/Hinweiszeile.tsx",
  "components/TestdatenBand.tsx",
  ...readdirSync("components/website")
    .filter((d) => d.endsWith(".tsx"))
    .map((d) => join("components", "website", d)),
];

/**
 * Seiten mit Inhalt, der unverändert bleibt (Rechtliches, Ratgeber-Artikel, Rechner): Für sie gelten die Regeln zu Klassen,
 * nicht die zum Wortlaut (dort steht z. B. „bis zu“ im Gesetzestext).
 */
const INHALT = [
  "app/impressum/page.tsx",
  "app/datenschutz/page.tsx",
  "app/avv/page.tsx",
  "app/lizenzen/page.tsx",
  ...readdirSync("app/ratgeber", { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => join("app", "ratgeber", e.name, "page.tsx")),
  ...readdirSync("app/rechner", { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => join("app", "rechner", e.name, "page.tsx")),
];

/** Klassen und Muster, die auf der Website nicht mehr vorkommen. */
const VERBOTEN: [string, RegExp][] = [
  ["feste Hex-Farbe in einer Klasse", /\b(bg|text|border)-\[#/],
  ["Handschrift", /(?<![\w-])font-hand(?![\w-])/],
  ["alte Journal-Klassen", /(?<![\w-])(j-marke|j-schau|j-titel|j-kachel|j-ein|j-staffel|j-ziffer|auf-dunkel)(?![\w-])/],
  ["große Rundung", /(?<![\w-])rounded-(xl|2xl|3xl|full)(?![\w-])/],
  ["freie Rundung außer 6 px", /(?<![\w-])rounded-\[(?!6px\])/],
  ["Schatten", /(?<![\w-])shadow-/],
  ["weiße Fläche", /(?<![\w-])bg-white(?![\w-])/],
  ["kühle oder grüne Farbskala", /(?<![\w-])[a-z]+-(slate|emerald|green|sky|blue)-\d/],
  ["Schrift unter 13 px oder frei", /(?<![\w-])text-(xs|\[10px\]|\[11px\]|\[12px\]|\[clamp)/],
  ["Nelly-Wortlaut", /Gespräch vereinbaren|Am beliebtesten|Mittleres Paket|\bbis zu\b/],
  // Ein Ort für die Pilot-Anfrage: PILOT_ZIEL bzw. pilotZiel() aus lib/pricing.ts, kein alter Anker.
  ["alter Pilot-Anker", /\/hilfe#pilot/],
];

/** Wie oft ein Muster in einem Text vorkommt. */
const anzahl = (text: string, re: RegExp) => [...text.matchAll(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g"))].length;

describe("Website „Das Blatt“: umgebaute Dateien", () => {
  it("die Liste ist nicht leer und enthält Kopf, Fuß und alle Bausteine", () => {
    expect(GEPRUEFT).toContain("components/start/JournalKopf.tsx");
    for (const d of ["app/page.tsx", "components/FachWahl.tsx", "components/PricingPlans.tsx", "components/start/Rundgang.tsx", "components/Grundsaetze.tsx", "components/ZeitRechner.tsx"]) expect(GEPRUEFT).toContain(d);
    for (const b of ["Teil", "Seitenkopf", "Randnotiz", "Beispielblatt", "SoBeginnenSie", "OffeneFragen"]) expect(GEPRUEFT).toContain(join("components", "website", `${b}.tsx`));
    // Paket 4; /anatomie und components/modelle bleiben bewusst draußen (nicht angefasst).
    for (const d of ["components/PublicShell.tsx", "components/VorschauDemo.tsx", "app/leistungen/page.tsx", "components/ArticlePage.tsx", "components/LegalPage.tsx", "app/demo/page.tsx", "app/login/page.tsx", "components/RegisterForm.tsx"]) expect(GEPRUEFT).toContain(d);
    expect(GEPRUEFT.filter((d) => /anatomie|modelle/.test(d))).toEqual([]);
    expect(GEPRUEFT).toContain(join("components", "website", "Pfeil.tsx"));
    // Verbesserung 1 bis 7: neue Bausteine der Website.
    for (const b of ["Pfeil", "Handgriffe", "Sendefehler"]) expect(GEPRUEFT).toContain(join("components", "website", `${b}.tsx`));
    for (const d of ["components/Entlastung.tsx", "components/WebsiteHilfe.tsx", "app/login/page.tsx", "app/hilfe/page.tsx", "app/vertrauen/page.tsx"]) expect(GEPRUEFT).toContain(d);
  });

  it.each(GEPRUEFT)("%s: keine verbotenen Muster", (d) => {
    const text = lies(d);
    for (const [name, re] of VERBOTEN) expect(text, `${d}: ${name}`).not.toMatch(re);
  });

  it.each(INHALT)("%s: keine verbotenen Klassen", (d) => {
    const text = lies(d);
    for (const [name, re] of VERBOTEN.filter(([n]) => n !== "Nelly-Wortlaut")) expect(text, `${d}: ${name}`).not.toMatch(re);
    expect(anzahl(text, /j-knopf-voll/), d).toBe(0);
    expect(anzahl(text, /<em\b/), d).toBe(0);
  });

  // Seit Verbesserung 1a: „→“, „✓“ und „✗“ liegen nicht in „latin“ und laden zusätzliche Schriftdateien. Stattdessen
  // die Zeichnungen <Pfeil /> (components/website/Pfeil.tsx) und <Haken /> (components/Haken.tsx). Kommentare zählen nicht.
  it.each(GEPRUEFT)("%s: keine Zeichen außerhalb von „latin“ (→, ✓, ✗) außerhalb von Kommentaren", (d) => {
    const zeilen = lies(d)
      .split("\n")
      .filter((z) => !/^\s*(\/\/|\/?\*|\{\s*\/\*)/.test(z));
    for (const z of zeilen) expect(z, d).not.toMatch(/[→✓✗]/);
  });

  it.each(GEPRUEFT)("%s: höchstens zwei Hauptknöpfe", (d) => {
    expect(anzahl(lies(d), /j-knopf-voll/)).toBeLessThanOrEqual(2);
  });

  it("<em> nur in der H1 der Startseite, dort genau einmal", () => {
    for (const d of GEPRUEFT) {
      const n = anzahl(lies(d), /<em\b/);
      if (d === "app/page.tsx") expect(n, d).toBe(1);
      else expect(n, d).toBe(0);
    }
  });

  it("kein Knopf im Kopf, kein Link auf /demo im Kopf, „Fragen“ genau einmal", () => {
    const kopf = lies("components/start/JournalKopf.tsx").split("export function JournalFuss")[0];
    expect(kopf).not.toMatch(/j-knopf/);
    expect(kopf).not.toMatch(/"\/demo/);
    expect(kopf).not.toMatch(/\bsticky\b/);
    expect(anzahl(kopf, /data-testid="frag-sorrida-knopf"/)).toBe(1);
    expect(kopf).toMatch(/<a href="\/hilfe"[^>]*data-frag-oeffnen=""[^>]*data-testid="frag-sorrida-knopf"/);
  });

  it("der Bogen steht nur im Fuß, und dort einmal", () => {
    const [kopf, fuss] = lies("components/start/JournalKopf.tsx").split("export function JournalFuss");
    expect(kopf).not.toMatch(/<Laechelbogen/);
    expect(anzahl(fuss, /<Laechelbogen/)).toBe(1);
  });
});

describe("Rundgang-Karte der Website", () => {
  // Die Karte wird mit der App geteilt; geprüft wird nur der Stil der Website. Sie schwebt, deshalb ist ihr Schatten erlaubt.
  const quelle = lies("components/RundgangKarte.tsx");
  const web = quelle.slice(quelle.indexOf("  website: {"), quelle.indexOf("  app: {"));
  it("hat keine alten Klassen, keine Rundung außer 6 px, keine festen Farben und volle Tippziele", () => {
    expect(web.length).toBeGreaterThan(100);
    for (const [name, re] of VERBOTEN.filter(([n]) => n !== "Schatten")) expect(web, name).not.toMatch(re);
    expect(web).not.toMatch(/rounded-\[10px\]|text-sm\b/);
    expect(web).not.toMatch(/min-h-\[4[0-3]px\]/);
  });
});

describe("Frag Sorrida auf der Website", () => {
  const quelle = lies("components/FragSorrida.tsx");
  it("hat keinen schwebenden Knopf, sondern öffnet über Links mit data-frag-oeffnen", () => {
    expect(quelle).toMatch(/\{!web && !offen && !menueOffen && \(/);
    expect(quelle).toMatch(/closest<HTMLElement>\("\[data-frag-oeffnen\]"\)/);
    expect(quelle).toMatch(/e\.preventDefault\(\);\s*ausloeser\.current = el;/);
  });
  it("hat auf der Website keine Rundung am Fenster und keine Schrift unter 13 px", () => {
    expect(quelle).toMatch(/flex flex-col overflow-hidden border sm:left-auto/);
    expect(quelle).toMatch(/web \? "d-f" : "text-xs text-slate-500"/);
  });
  it("„Zeig mir wo“ findet den Kopf-Link weiter über die testid", () => {
    expect(lies("components/HilfeZeiger.tsx")).toContain('[data-testid="frag-sorrida-knopf"]');
  });
});

describe("app/globals.css: Abschnitt „Website: Das Blatt“", () => {
  const css = lies("app/globals.css");
  const start = css.indexOf("   Website: Das Blatt");
  const ende = css.indexOf("/* ---- Kopf, Auftakt, Fuß", start);
  const blatt = css.slice(start, ende);

  it("enthält alle Bausteine", () => {
    expect(start).toBeGreaterThan(0);
    expect(ende).toBeGreaterThan(start);
    for (const k of ["d-t1", "d-t2", "d-t3", "d-g", "d-k", "d-f", "d-nr", "d-hoch", "d-rahmen", "d-satz", "d-text", "d-rand", "d-breit", "d-teil", "d-tisch", "d-blatt", "d-tabelle", "d-kasse", "d-summe", "d-notiz", "d-auftakt"])
      expect(blatt, k).toMatch(new RegExp(`\\.${k}[\\s,{.:]`));
    expect(blatt).toMatch(/\.d-t1 em \{[^}]*italic/);
    expect(blatt).toMatch(/td\[data-kopf\]::before \{ content: attr\(data-kopf\)/);
    // Seit Verbesserung 1a bewusst ohne Einblenden: Der Auftakt ist das größte Element beim Laden (LCP am Handy).
    expect(blatt).not.toMatch(/\.d-auftakt \{[^}]*animation/);
  });

  it("nutzt nur die Farben der Website", () => {
    const erlaubt = new Set(["#F5F2EE", "#ECE5DC", "#24201F", "#5E5650", "#DCD2C6", "#C4B6A6", "#5A1D1D", "#431515", "#557350"]);
    const farben = [...blatt.matchAll(/#[0-9A-Fa-f]{6}\b/g)].map((m) => m[0].toUpperCase());
    expect(farben.length).toBeGreaterThan(0);
    for (const f of farben) expect(erlaubt.has(f), f).toBe(true);
    expect(blatt).not.toMatch(/box-shadow|border-radius|@keyframes/);
  });

  // Seit Paket 2 (altes CSS der Startseite entfernt): Im Website-Teil gibt es nur noch diese drei Bewegungen.
  it("Website-Teil ohne @keyframes außer j-blende, j-menue-ein, frag-ein", () => {
    const a = css.indexOf("   Website als Fachjournal");
    const b = css.indexOf("/* ---- Erklärungsansicht (Modelle)");
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    const namen = [...css.slice(a, b).matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
    expect(namen.filter((n) => !["j-blende", "j-menue-ein", "frag-ein"].includes(n))).toEqual([]);
    expect(namen).toContain("j-blende");
  });
});
