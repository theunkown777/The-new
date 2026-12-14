// Jede data-testid, nach der ein e2e-Skript (e2e/*.js) sucht, muss es im Code noch geben.
// Die e2e-Skripte brauchen eine Datenbank und laufen nicht bei jedem Commit. Dieser Test fängt den häufigsten Fehler
// trotzdem früh: eine umbenannte oder gelöschte testid, die ein Skript weiter sucht.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Alle Code-Dateien unter app/, components/ und lib/ (ohne Tests). */
function codeDateien(ordner: string): string[] {
  const aus: string[] = [];
  for (const name of readdirSync(ordner)) {
    const pfad = join(ordner, name);
    if (statSync(pfad).isDirectory()) aus.push(...codeDateien(pfad));
    else if (/\.(ts|tsx|js|jsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) aus.push(pfad);
  }
  return aus;
}
const CODE = ["app", "components", "lib"].flatMap(codeDateien).map((d) => readFileSync(d, "utf8")).join("\n");

type Gesucht = { id: string; art: "genau" | "anfang" | "teil"; datei: string };

/** testids aus den e2e-Skripten: getByTestId('…'), getByTestId(`p${…}`), [data-testid="…"], [data-testid^="…"], [data-testid*="…"]. */
function gesucht(): Gesucht[] {
  const aus: Gesucht[] = [];
  for (const datei of readdirSync("e2e").filter((d) => d.endsWith(".js"))) {
    const text = readFileSync(join("e2e", datei), "utf8");
    for (const m of text.matchAll(/getByTestId\(\s*(['"])([^'"]+)\1/g)) aus.push({ id: m[2], art: "genau", datei });
    for (const m of text.matchAll(/getByTestId\(\s*`([^`$]*)\$\{/g)) aus.push({ id: m[1], art: "anfang", datei });
    for (const m of text.matchAll(/getByTestId\(\s*`([^`$]+)`/g)) aus.push({ id: m[1], art: "genau", datei });
    for (const m of text.matchAll(/data-testid([\^*]?)=\\?["']?([a-z0-9][a-z0-9-]*)/g))
      aus.push({ id: m[2], art: m[1] === "^" ? "anfang" : m[1] === "*" ? "teil" : "genau", datei });
  }
  return aus.filter((g) => g.id.length > 0);
}

const inAnfuehrung = (s: string) => CODE.includes(`"${s}"`) || CODE.includes(`'${s}'`) || CODE.includes(`\`${s}\``);
/** Dynamische testid im Code: `p${…}` oder "p" + … */
const alsVorlage = (p: string) => CODE.includes(`\`${p}\${`) || CODE.includes(`"${p}" +`) || CODE.includes(`'${p}' +`);

function gefunden(g: Gesucht): boolean {
  if (g.art === "teil") return CODE.includes(g.id);
  if (g.art === "anfang" && (CODE.includes(`"${g.id}`) || CODE.includes(`\`${g.id}`))) return true;
  if (g.art === "genau" && inAnfuehrung(g.id)) return true;
  // Präfixe mit Endung „-“: „fach-filter-arzt“ passt zu `fach-filter-${…}`, „erstattungsbrief-grund-0-“ zu `erstattungsbrief-grund-${…}`.
  for (let i = g.id.indexOf("-"); i > 0; i = g.id.indexOf("-", i + 1)) if (alsVorlage(g.id.slice(0, i + 1))) return true;
  return false;
}

/**
 * Ausnahmen, je mit Grund. Beim Anlegen des Tests (Verbesserung 1a) fehlten diese testids schon im Code; sie werden hier
 * nicht geraten, sondern beim nächsten Umbau des betroffenen e2e-Skripts geklärt.
 */
const AUSNAHMEN: Record<string, string> = {
  "rundgang-einladung": "schon vor Verbesserung 1 nicht im Code: e2e/rundgang.js prüft nur, dass es keine Einladung gibt (count() === 0)",
};

describe("e2e: gesuchte testids gibt es im Code", () => {
  const liste = gesucht();
  it("die e2e-Skripte suchen testids", () => {
    expect(liste.length).toBeGreaterThan(100);
  });
  it("jede gesuchte testid steht im Code oder in der Ausnahmeliste", () => {
    const fehlt = [...new Set(liste.filter((g) => !AUSNAHMEN[g.id] && !gefunden(g)).map((g) => `${g.id} (${g.datei})`))];
    expect(fehlt).toEqual([]);
  });
  it("Ausnahmen sind nötig (sonst aus der Liste nehmen)", () => {
    for (const id of Object.keys(AUSNAHMEN)) expect(gefunden({ id, art: "genau", datei: "" }), id).toBe(false);
  });
});
