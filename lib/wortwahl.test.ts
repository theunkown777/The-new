import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KERNSATZ_TEXT, KERNSATZ_TITEL } from "@/lib/kernsatz";

// Wortwahl (F8): Sätze, die Sorrida nicht über sich sagen darf (Wissensbuch 10.3 „Was du nie behaupten darfst“).
// Durchsucht werden alle Quellen der Seiten (app, components, lib), Zeile für Zeile. Reine Kommentarzeilen zählen nicht.

const wurzel = path.resolve(__dirname, "..");

function quelldateien(): string[] {
  const dateien: string[] = [];
  const lauf = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = path.join(d, n);
      if (statSync(p).isDirectory()) {
        if (n !== "__fixtures__" && n !== "node_modules") lauf(p);
      } else if (/\.(tsx?|json|md)$/.test(n) && !/\.test\.tsx?$/.test(n)) dateien.push(path.relative(wurzel, p));
    }
  };
  for (const d of ["app", "components", "lib"]) lauf(path.join(wurzel, d));
  return dateien;
}

/** Verbotene Sätze mit Namen für die Fehlermeldung. */
const VERBOTEN: [string, RegExp][] = [
  ["„ein Klick … erledigt“", /\bein(?:em|en)?\s+Klick\b.{0,120}\berledigt|\bDer Rest ist erledigt\b/iu],
  ["„ein Klick nach dem Gespräch“", /\bein\s+Klick\s+nach\s+(dem|der)\b|\bnach\s+(dem\s+(Patienten)?Gespräch|der\s+Behandlung)\s+ein\s+Klick/iu],
  ["„ein Klick:“", /\bein\s+Klick\s*:/iu],
  ["„Vereinbarung/Rechnung mit einem Klick“", /(Vereinbarung|Rechnung)[^\n]{0,40}mit einem Klick/iu],
  ["„anonymisiert“", /anonymisier/iu],
  ["„zertifiziert“", /zertifiziert/iu],
  ["„C5-/DSGVO-/BSI-konform“", /\b(C5|DSGVO|BSI)[-\s]?konform/iu],
  ["„mehr Umsatz“/„Mehrumsatz“", /\bmehr\s+Umsatz|Mehrumsatz/iu],
  ["„alles automatisch“", /\balles\s+(\p{L}+\s+)?automatisch/iu],
  [
    "„läuft mit <Praxissoftware>“",
    /l(ä|ae)uft\s+mit\s+(allen|jede[rm]?|medatixx|CGM|T2med|Turbomed|Albis|Medistar|x\.?concept|DS-?Win|Z1|charly|EVIDENT|Ihrer\s+Praxissoftware)/iu,
  ],
];

/** Erlaubte Fremd-Fundstellen: Datei, Stelle (Muster auf der Zeile) und Grund. Jede muss noch greifen. */
const AUSNAHMEN: { datei: string; stelle: RegExp; grund: string }[] = [
  {
    datei: "app/ratgeber/selbstzahler-physiotherapie/page.tsx",
    stelle: /zertifizierte Kurse/,
    grund: "Präventionskurse nach § 20 SGB V sind zertifiziert (Zentrale Prüfstelle Prävention), keine Aussage über Sorrida",
  },
  {
    datei: "lib/specialties.ts",
    stelle: /zertifizierte (Präventions)?[Kk]urse/,
    grund: "Zertifizierte Präventionskurse der Krankenkassen, keine Aussage über Sorrida",
  },
  {
    datei: "lib/fachangebote.ts",
    stelle: /zertifizierte (Präventions)?[Kk]urse/,
    grund: "Zertifizierte Präventionskurse der Krankenkassen, keine Aussage über Sorrida",
  },
  {
    datei: "app/datenschutz/page.tsx",
    stelle: /zertifiziert ist, sonst die EU-Standardvertragsklauseln/,
    grund: "Datenschutzerklärung: Zertifizierung eines Dienstleisters nach dem EU-US Data Privacy Framework, keine Aussage über Sorrida",
  },
];

function istKommentar(zeile: string): boolean {
  const t = zeile.trim();
  return t.startsWith("//") || t.startsWith("/*") || t.startsWith("*") || t.startsWith("{/*");
}

describe("Wortwahl: keine verbotenen Werbesätze", () => {
  it("kein angezeigter Text enthält einen verbotenen Satz", () => {
    const dateien = quelldateien();
    expect(dateien.length).toBeGreaterThan(300);
    const funde: string[] = [];
    const gegriffen = new Set<number>();
    for (const f of dateien) {
      const zeilen = readFileSync(path.join(wurzel, f), "utf8").split("\n");
      zeilen.forEach((zeile, i) => {
        if (istKommentar(zeile)) return;
        for (const [name, muster] of VERBOTEN) {
          if (!muster.test(zeile)) continue;
          const a = AUSNAHMEN.findIndex((x) => x.datei === f && x.stelle.test(zeile));
          if (a >= 0) {
            gegriffen.add(a);
            continue;
          }
          funde.push(`${f}:${i + 1} ${name}: ${zeile.trim().slice(0, 160)}`);
        }
      });
    }
    expect(funde).toEqual([]);
    // Jede Ausnahme muss noch gebraucht werden; sonst gehört sie gestrichen.
    for (const [i, a] of AUSNAHMEN.entries()) expect(gegriffen.has(i), `${a.datei}: ${a.grund}`).toBe(true);
  });

  it("die Muster erkennen die verbotenen Sätze und lassen ehrliche Sätze durch", () => {
    const trifft = (s: string) => VERBOTEN.some(([, m]) => m.test(s));
    for (const s of [
      "Nach dem Gespräch ein Klick. Der Rest ist erledigt.",
      "Mit einem Klick ist alles erledigt",
      "Ein Klick nach dem Gespräch erzeugt die To-dos.",
      "Hilfe: Ein Klick: Bericht, Vorschlag",
      "Erstellt Vereinbarung und Rechnung mit einem Klick",
      "Daten werden anonymisiert",
      "Sorrida ist zertifiziert",
      "C5-konform gehostet",
      "DSGVO konform",
      "Mehrumsatz für Ihre Praxis",
      "mehr Umsatz",
      "Alles läuft automatisch",
      "alles automatisch",
      "Sorrida läuft mit allen Praxisprogrammen",
      "Läuft mit CGM",
      "laeuft mit Ihrer Praxissoftware",
    ])
      expect(trifft(s), s).toBe(true);
    for (const s of [
      KERNSATZ_TITEL,
      KERNSATZ_TEXT,
      "Sorrida läuft im Browser neben Ihrer Software.",
      "Wählt Befund oder Anlass mit einem Klick",
      "Was nach dem Gespräch entsteht",
      "Bericht, Vorschlag, Link und To-dos in einem Ablauf.",
    ])
      expect(trifft(s), s).toBe(false);
  });
});

describe("Kernsatz auf der Startseite", () => {
  const seite = readFileSync(path.join(wurzel, "app/page.tsx"), "utf8");
  const layout = readFileSync(path.join(wurzel, "app/layout.tsx"), "utf8");

  it("die H1 ohne Tags ist der Kernsatz", () => {
    const h1 = seite.match(/<h1[^>]*>([\s\S]*?)<\/h1>/);
    expect(h1).not.toBeNull();
    const text = h1![1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    expect(text).toBe(KERNSATZ_TITEL);
  });

  it("Startseite und Layout nutzen Titel und Text des Kernsatzes", () => {
    for (const q of [seite, layout]) {
      expect(q).toContain("KERNSATZ_TITEL");
      expect(q).toContain("KERNSATZ_TEXT");
      expect(q).toMatch(/from "@\/lib\/kernsatz"/);
    }
  });

  it("das alte Vorschaubild mit dem verbotenen Satz ist nicht mehr verknüpft", () => {
    expect(seite).not.toContain("og/sorrida.png");
  });

  it("der Kernsatz selbst ist einfach und ehrlich", () => {
    expect(KERNSATZ_TITEL).toBe("Was die Kasse zahlt. Was nicht. Schriftlich vorab.");
    expect(KERNSATZ_TEXT).toContain("Ihre Praxissoftware behalten Sie.");
    expect(KERNSATZ_TEXT).toMatch(/Nutzen nur mit Quelle/);
  });
});
