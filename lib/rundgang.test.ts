import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  APP_RUNDGANG_START, RUNDGANG_APP, RUNDGANG_HREF, RUNDGANG_SCHLUESSEL, RUNDGANG_WEBSITE, RUNDGANG_ZU,
  absatzText, appStationHref, appStationen, rundgangHinweisZeigen, rundgangNummer, rundgangWebsite, type AppKontext,
} from "./rundgang";
import { gastzugangOffen, istInfoSeite } from "./vorschau";
import { PILOT_ZIEL } from "./pricing";
import { beispielBlatt } from "./beispielblatt";
import { ALLE_ZUSATZMODULE, PILOT_STANDARD } from "./module";

const lesen = (datei: string) => readFileSync(datei, "utf8");

/** Feste ids in einem Quelltext. Leerzeichen davor: data-testid="…" zählt nicht. */
const ids = (text: string) => [...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const doppelte = (liste: string[]) => liste.filter((id, i) => liste.indexOf(id) !== i);

// Alles, was auf der Startseite gerendert wird und eine feste id tragen kann: die Seite, ihre Bausteine
// (components/website) und JournalKopf ohne JournalRahmen (den nutzen nur die übrigen Seiten).
const startseite = () => [
  lesen("app/page.tsx"),
  lesen("components/FachWahl.tsx"),
  lesen("components/PricingPlans.tsx"),
  ...readdirSync("components/website")
    .filter((d) => d.endsWith(".tsx"))
    .map((d) => lesen(join("components", "website", d))),
  lesen("components/start/Rundgang.tsx"),
  lesen("components/start/JournalKopf.tsx").split("export function JournalRahmen")[0],
];

const ALLE_RECHTE: AppKontext = { rechte: { zahlungen: true, analyse: true, einstellungen: true }, module: ALLE_ZUSATZMODULE, personPl: "Patienten", abschluss: "Behandlung" };
const KEINE_RECHTE: AppKontext = { rechte: { zahlungen: false, analyse: false, einstellungen: false }, module: ALLE_ZUSATZMODULE, personPl: "Klienten", abschluss: "Versorgung" };

/** Alle Texte beider Rundgänge, auch die Fassung ohne Einstellungen. */
function alleTexte(): string[] {
  const web = RUNDGANG_WEBSITE.flatMap((s) => [s.titel, ...s.text, ...(s.punkte ?? []), ...(s.links ?? []).map((l) => l.name)]);
  const app = RUNDGANG_APP.flatMap((s) => [s.titel, ...s.text.map(absatzText), ...(s.ohneEinstellungen ? [s.ohneEinstellungen.titel, ...s.ohneEinstellungen.text.map(absatzText)] : [])]);
  return [...web, ...app];
}

describe("Rundgang auf der Website", () => {
  it("hat 6 Stationen mit eindeutigen Namen, in der Reihenfolge der Startseite", () => {
    expect(RUNDGANG_WEBSITE).toHaveLength(6);
    expect(new Set(RUNDGANG_WEBSITE.map((s) => s.id)).size).toBe(6);
    expect(RUNDGANG_WEBSITE.map((s) => s.anker[0])).toEqual(["blatt", "ablauf", "fach", "daten", "preise", "start"]);
    for (const s of RUNDGANG_WEBSITE) {
      expect(s.titel.length, s.id).toBeGreaterThan(3);
      expect(s.text.length, s.id).toBeGreaterThan(0);
      expect(s.text.length, s.id).toBeLessThanOrEqual(2);
      expect(s.anker.length, s.id).toBeGreaterThan(0);
    }
  });

  it("die Startseite zeigt weder Entlastung noch Häufige Fragen, Zeitrechner oder Lächeln-Zitat", () => {
    const seite = lesen("app/page.tsx");
    for (const b of ["Entlastung", "PraxisFaq", "ZeitRechner", "LaechelnZitat"]) expect(seite, b).not.toContain(b);
  });

  it("jeder Anker steht genau einmal als id auf der Startseite, keine id doppelt", () => {
    const alle = startseite().flatMap(ids);
    for (const anker of [...RUNDGANG_WEBSITE.flatMap((s) => s.anker), "rundgang", "inhalt"]) {
      expect(alle.filter((id) => id === anker), anker).toHaveLength(1);
    }
    expect(doppelte(alle)).toEqual([]);
  });

  it("die Startseite bindet den Rundgang im Auftakt nach der Hauptüberschrift ein; der Auftakt bietet stattdessen den Pilotplatz an", () => {
    const seite = lesen("app/page.tsx");
    expect(seite).toMatch(/const gast = gastzugangOffen\(\);/);
    expect(seite.match(/<Rundgang gastzugang=\{gast\} \/>/g)).toHaveLength(1);
    const rundgang = seite.indexOf("<Rundgang gastzugang={gast} />");
    expect(rundgang).toBeGreaterThan(seite.indexOf('<main id="inhalt">'));
    expect(rundgang).toBeGreaterThan(seite.indexOf("</h1>"));
    expect(rundgang).toBeLessThan(seite.indexOf("</main>"));
    // Im Auftakt, vor dem Beispielblatt (der Tisch mit data-testid="seite-patient" steht im Baustein Beispielblatt).
    expect(seite.indexOf("<Beispielblatt ")).toBeGreaterThan(0);
    expect(rundgang).toBeLessThan(seite.indexOf("<Beispielblatt "));
    expect(lesen("components/website/Beispielblatt.tsx")).toContain('data-testid="seite-patient"');
    expect(seite).not.toContain("RUNDGANG_HREF");
    expect(seite).toMatch(/<Link href=\{PILOT_ZIEL\}[^>]*data-testid="pilot-link-start"/);
    // Ziel für den Fokus nach dem Rundgang, wenn es sonst keines gibt: der Link „Rundgang“ in der Kopfzeile.
    expect(lesen("components/start/JournalKopf.tsx")).toMatch(/href=\{RUNDGANG_HREF\}[^>]*data-rundgang-ausloeser/);
    expect(RUNDGANG_HREF).toBe("/#rundgang");
  });

  it("ohne Gastzugang führt die Startseite nicht auf /demo", () => {
    const seite = lesen("app/page.tsx");
    // Jeder Link auf /demo hängt an gast; Kopf und Fuß bekommen denselben Wert.
    for (const m of seite.matchAll(/href=\{?"\/demo"/g)) expect(seite.slice(Math.max(0, m.index - 10), m.index + 20), "fester Link auf /demo").toMatch(/gast \?/);
    // Seit Verbesserung 1b ist die Startseite statisch, ohne Sitzung (Angemeldete kommen über /login zur Übersicht).
    expect(seite).toMatch(/<JournalKopf angemeldet=\{false\} gastzugang=\{gast\} \/>/);
    expect(seite).toMatch(/<JournalFuss gastzugang=\{gast\} \/>/);
    expect(lesen("components/start/JournalKopf.tsx")).not.toMatch(/href="\/demo"/);
  });

  it("keine Station setzt eine Seite: Die Karte steht immer an derselben Stelle, eine Einladung gibt es nicht", () => {
    for (const s of RUNDGANG_WEBSITE) expect("seite" in s, s.id).toBe(false);
    const rundgang = lesen("components/start/Rundgang.tsx");
    expect(rundgang).not.toContain("seite={s.seite}");
    expect(rundgang).not.toMatch(/rundgang-einladung|Nein danke/);
  });

  it("Kopf, Handy-Menü und Fuß verlinken den Rundgang als einfachen Link", () => {
    const kopf = lesen("components/start/JournalKopf.tsx");
    for (const id of ["rundgang-link-kopf", "rundgang-link-menue", "rundgang-link-fuss"]) expect(kopf).toMatch(new RegExp(`<a href=\\{(RUNDGANG_HREF|href)\\}[^>]*data-testid="${id}"`));
  });

  it("Links führen nur auf Informationsseiten oder zur Pilot-Anfrage", () => {
    for (const l of RUNDGANG_WEBSITE.flatMap((s) => s.links ?? [])) {
      if (l.nurMitGastzugang) {
        expect(l.href).toBe("/demo");
        continue;
      }
      const pfad = l.href.split("#")[0];
      expect(istInfoSeite(pfad) || l.href === PILOT_ZIEL, l.href).toBe(true);
    }
  });

  it("der Gastzugang erscheint nur, wenn er offen ist", () => {
    const links = (offen: boolean) => rundgangWebsite(offen).flatMap((s) => (s.links ?? []).map((l) => l.href));
    expect(links(true)).toContain("/demo");
    expect(links(false)).not.toContain("/demo");
    expect(links(false)).toContain("/vorschau");
    expect(links(false)).toContain(PILOT_ZIEL);
  });

  it("die erste Station beschreibt das Beispielblatt so, wie es dort steht", () => {
    const b = beispielBlatt("haut");
    const blatt = JSON.stringify(b);
    expect(b.praxis).toMatch(/Hautarztpraxis/);
    for (const wort of ["Hautkrebs-Screening", "Auflichtmikroskopie", "35 €", "Kassenleistung", "Selbstzahlerleistung"]) expect(blatt, wort).toContain(wort);
    const text = RUNDGANG_WEBSITE[0].text.join(" ");
    expect(text).toContain("Hautkrebs-Screening als Kassenleistung für 0 €");
    expect(text).toContain("Hautarztpraxis");
    expect(lesen("app/page.tsx")).toMatch(/<Beispielblatt fach=\{BEISPIEL_FACH\} max=\{2\} \/>/);
  });
});

describe("Fachseiten", () => {
  it("jedes Ziel der Inhaltsnavigation steht genau einmal als id, keine id doppelt", () => {
    const seite = lesen("app/fachgebiete/[id]/page.tsx");
    expect(seite).toMatch(/<Entlastung gruppe=\{dental \? "zahn" : therapie \? "therapie" : systemGruppe\(s\.id\) === "arzt" \? "arzt" : "andere"\} \/>/);
    expect(seite).toMatch(/<PraxisFaq therapie=\{therapie\} dental=\{dental\} max=\{3\} \/>/);
    const ziele = [...(seite.match(/const nav[^;]*;/)?.[0] ?? "").matchAll(/\["#([\w-]+)"/g)].map((m) => m[1]);
    expect(ziele).toEqual(["beispiel", "anlaesse", "regeln", "entlastung", "faq", "start"]);
    const alle = [
      seite,
      lesen("components/Entlastung.tsx"),
      lesen("components/PraxisFaq.tsx"),
      ...readdirSync("components/website")
        .filter((d) => d.endsWith(".tsx"))
        .map((d) => lesen(join("components", "website", d))),
      lesen("components/PublicShell.tsx"),
      lesen("components/start/JournalKopf.tsx"),
    ].flatMap(ids);
    for (const z of ziele) expect(alle.filter((id) => id === z), z).toHaveLength(1);
    expect(doppelte(alle)).toEqual([]);
  });

  it("die Fachseite zeigt kein Anfrageformular und keine Seitenleiste mit Symbol: Pilot-Anfrage nur über pilotZiel()", () => {
    for (const d of ["app/fachgebiete/[id]/page.tsx", "app/fachgebiete/andere/page.tsx", "app/register/page.tsx"]) {
      const text = lesen(d);
      expect(text, d).not.toContain("<PilotProgram");
      expect(text, d).not.toContain("SpecialtyIcon");
      expect(text, d).not.toMatch(/href="#pilot"/);
      expect(text, d).toContain("pilotZiel(");
    }
  });
});

describe("Öffentliche Links auf /demo hängen am Gastzugang (Spezifikation 8.1)", () => {
  // Jeder Link auf /demo steht in einem Ausdruck mit Bedingung: gast ? … : … (bzw. gastzugang ? …). Ist der Gastzugang zu,
  // zeigen die Links auf die Vorschau. Kein fester href="/demo…" ohne Bedingung.
  const DATEIEN = ["app/fachgebiete/[id]/page.tsx", "app/fachgebiete/andere/page.tsx", "app/register/page.tsx", "components/PilotProgram.tsx", "components/VorschauDemo.tsx"];
  it.each(DATEIEN)("%s", (d) => {
    const text = lesen(d).replace(/\/\/.*$/gm, "");
    expect(text, d).not.toMatch(/href="\/demo/);
    for (const m of text.matchAll(/[`"]\/demo[?`"$]/g)) {
      const davor = text.slice(Math.max(0, (m.index ?? 0) - 60), m.index);
      expect(davor, `${d}: ${text.slice(m.index ?? 0, (m.index ?? 0) + 30)}`).toMatch(/\b(gast|gastzugang) \?\s*$/);
    }
  });
  it("das Pilot-Formular verlinkt gar nicht auf /demo", () => {
    expect(lesen("components/PilotProgram.tsx")).not.toContain("/demo");
  });
  it("die Fachseite und /register nennen die Vorschau, wenn der Gastzugang zu ist", () => {
    expect(lesen("app/fachgebiete/[id]/page.tsx")).toContain("href={gast ? `/demo?fach=${s.id}` : `/vorschau?fach=${s.id}`}");
    expect(lesen("app/register/page.tsx")).toContain("href={gast ? `/demo${ansehen}` : `/vorschau${ansehen}`}");
  });
});

describe("gastzugangOffen", () => {
  const mit = (stufe: string | undefined, hosts = "sorrida.de") => ({ VORSCHAU_HOSTS: hosts, VORSCHAU_OEFFENTLICH: stufe });
  it("ohne Vorschau-Schloss: offen", () => expect(gastzugangOffen({}, true)).toBe(true));
  it("Stufe „demo“: offen", () => expect(gastzugangOffen(mit("demo"), true)).toBe(true));
  it("Stufe „seiten“: zu", () => expect(gastzugangOffen(mit("1"), true)).toBe(false));
  it("Stufe „aus“: nur Personen mit Zugang sehen die Website, für sie ist /demo offen", () => expect(gastzugangOffen(mit(undefined), true)).toBe(true));
  it("ohne vollständiges Impressum gilt die Stufe „aus“", () => expect(gastzugangOffen(mit("1"), false)).toBe(true));
});

describe("Rundgang in der App", () => {
  it("hat 10 Stationen für die Praxisleitung", () => {
    expect(RUNDGANG_APP).toHaveLength(10);
    expect(appStationen(ALLE_RECHTE)).toHaveLength(10);
  });

  it("jede Station hat eine Seite unter app/(app) und liegt im geschützten Bereich", () => {
    const geschuetzt = JSON.parse((lesen("proxy.ts").match(/const GESCHUETZT = (\[[^\]]*\]);/) ?? [])[1] ?? "[]") as string[];
    expect(geschuetzt.length).toBeGreaterThan(5);
    for (const s of RUNDGANG_APP) {
      expect(existsSync(join("app", "(app)", s.pfad, "page.tsx")), s.pfad).toBe(true);
      expect(geschuetzt.some((p) => s.pfad === p || s.pfad.startsWith(p + "/")), s.pfad).toBe(true);
    }
  });

  it("folgt den Rechten aus dem Menü", () => {
    const ohne = appStationen(KEINE_RECHTE);
    expect(ohne.map((s) => s.pfad)).not.toContain("/zahlungen");
    expect(ohne.map((s) => s.pfad)).not.toContain("/analyse");
    expect(ohne).toHaveLength(8);
    expect(ohne.find((s) => s.pfad === "/settings")?.titel).toBe("Mein Konto");
    expect(appStationen(ALLE_RECHTE).find((s) => s.pfad === "/settings")?.titel).toBe("Einstellungen");
    const nurZahlungen = appStationen({ ...KEINE_RECHTE, rechte: { zahlungen: true, analyse: false, einstellungen: false } });
    expect(nurZahlungen.map((s) => s.pfad)).toContain("/zahlungen");
    expect(nurZahlungen.map((s) => s.pfad)).not.toContain("/analyse");
  });

  it("folgt den Modulen: im Pilot (nur Kern) fehlen Termine, Zahlungen und Analyse", () => {
    const kern = appStationen({ ...ALLE_RECHTE, module: PILOT_STANDARD });
    const pfade = kern.map((s) => s.pfad);
    for (const p of ["/termine", "/zahlungen", "/analyse"]) expect(pfade, p).not.toContain(p);
    expect(pfade).toEqual(["/dashboard", "/eingang", "/patients", "/abschluss/new", "/proposals", "/settings", "/hilfe-praxis"]);
    // Nur Termine an: die Station Termine kommt dazu, Zahlungen bleibt aus.
    const mitTerminen = appStationen({ ...ALLE_RECHTE, module: ["kern", "termine"] }).map((s) => s.pfad);
    expect(mitTerminen).toContain("/termine");
    expect(mitTerminen).not.toContain("/zahlungen");
    // Ohne Angabe der Module bleibt alles wie bisher.
    expect(appStationen({ ...ALLE_RECHTE, module: undefined })).toHaveLength(10);
  });

  it("im Pilot-Kern nennen die Texte keine ausgeblendeten Bereiche und das Leistungsverzeichnis steht unter Einstellungen", () => {
    const kern = appStationen({ ...ALLE_RECHTE, rechte: { ...ALLE_RECHTE.rechte, import: false }, module: PILOT_STANDARD });
    const text = kern.flatMap((s) => s.text).join(" ");
    expect(text).not.toMatch(/Mein Bereich|Praxismanager|Rechnung|Zahlung|Termin|Abrechnung mit|Abrechnungsarten|Online-|Vorsorge|bisherigen Software/);
    expect(text).toContain("Leistungsverzeichnis");
    expect(text).not.toMatch(/Leistungsverzeichnis im Menü/);
    const ohne = appStationen({ ...KEINE_RECHTE, module: PILOT_STANDARD }).flatMap((s) => s.text).join(" ");
    expect(ohne).not.toMatch(/Leistungsverzeichnis im Menü/);
    // Mit allen Modulen und dem Recht „import“ stehen die Sätze wieder da.
    const voll = appStationen({ ...ALLE_RECHTE, rechte: { ...ALLE_RECHTE.rechte, import: true } }).flatMap((s) => s.text).join(" ");
    for (const w of ["Mein Bereich", "Praxismanager", "gemeldete Zahlungen", "Abrechnungsarten", "bisherigen Software", "Online-Termine"]) expect(voll, w).toContain(w);
  });

  it("die Rechte kommen aus menueRechte und dieselben Rechte steuern das Menü", () => {
    const rollen = lesen("lib/rollen.ts");
    for (const r of ["zahlungen", "analyse", "einstellungen"]) expect(rollen).toMatch(new RegExp(`${r}: darf\\(`));
    const layout = lesen("app/(app)/layout.tsx");
    expect(layout).toMatch(/appStationen\(\{ rechte: menue,/);
  });

  it("setzt die Wörter des Fachs ein", () => {
    const k = appStationen(KEINE_RECHTE);
    expect(k.find((s) => s.pfad === "/patients")?.titel).toBe("Klienten und Wege");
    expect(k.find((s) => s.pfad === "/abschluss/new")?.titel).toBe("Versorgung abschließen");
    for (const s of [...k, ...appStationen(ALLE_RECHTE)]) expect(`${s.titel} ${s.text.join(" ")}`).not.toMatch(/[{}]/);
  });

  it("Adressen und Nummern", () => {
    const st = appStationen(ALLE_RECHTE);
    expect(APP_RUNDGANG_START).toBe("/dashboard?rundgang=1");
    expect(appStationHref(st, 3)).toBe("/patients?rundgang=3");
    expect(appStationHref(st, 10)).toBe("/hilfe-praxis?rundgang=10");
    expect(rundgangNummer("1", 10)).toBe(1);
    expect(rundgangNummer("10", 10)).toBe(10);
    for (const falsch of [null, "", "0", "11", "-1", "1.5", "abc", "999", " 2"]) expect(rundgangNummer(falsch, 10), String(falsch)).toBeNull();
  });

  it("der Hinweis erscheint nur für echte Praxen, deren Konto jünger als 30 Tage ist (Alter der Praxis, nicht der Person)", () => {
    const jetzt = new Date("2026-11-17T10:00:00Z");
    const tage = (n: number) => new Date(jetzt.getTime() - n * 86_400_000);
    expect(rundgangHinweisZeigen(tage(1), false, jetzt)).toBe(true);
    expect(rundgangHinweisZeigen(tage(29), false, jetzt)).toBe(true);
    expect(rundgangHinweisZeigen(tage(30), false, jetzt)).toBe(false);
    expect(rundgangHinweisZeigen(tage(1), true, jetzt)).toBe(false);
    expect(rundgangHinweisZeigen(null, false, jetzt)).toBe(false);
  });

  it("die Station „Frag Sorrida“ ist die letzte und nennt den Chat-Knopf und die Kürzel", () => {
    const letzte = RUNDGANG_APP[RUNDGANG_APP.length - 1];
    expect(letzte.pfad).toBe("/hilfe-praxis");
    const text = letzte.text.map(absatzText).join(" ");
    expect(text).toMatch(/Knopf „Frag Sorrida“ unten rechts/);
    expect(text).toMatch(/„Zeig mir wo“/);
    expect(text).toMatch(/Strg\+K/);
  });

  it("Wieder aufrufbar: Frag Sorrida, Kürzel-Dialog, Übersicht und Gastzugang", () => {
    expect(lesen("app/(app)/hilfe-praxis/page.tsx")).toContain("<RundgangStart ");
    expect(lesen("components/Suche.tsx")).toMatch(/router\.push\(APP_RUNDGANG_START\)/);
    expect(lesen("app/(app)/dashboard/page.tsx")).toContain("<RundgangHinweis ");
    expect(lesen("components/RundgangHinweis.tsx")).toMatch(/rundgangHinweisZeigen\(praxis\?\.createdAt,/);
    expect(lesen("components/DemoFuehrung.tsx")).toContain("APP_RUNDGANG_START");
  });
});

describe("Texte beider Rundgänge", () => {
  it("ohne Werbe- und Wirkungswörter und ohne die räumlichen Modelle", () => {
    const verboten = /\b(beste[nrms]?|optimal\w*|Empfehl\w*|empfehl\w*|garantier\w*|perfekt\w*|revolution\w*|einzigartig\w*|spart?\b|3D|Modell\w*|Anatomie)\b/;
    for (const t of alleTexte()) expect(t).not.toMatch(verboten);
  });

  it("ohne Gedankenstriche als Satzzeichen", () => {
    for (const t of alleTexte()) expect(t).not.toMatch(/\s[–—-]\s/);
  });

  it("kein Link auf die Modelle", () => {
    for (const l of RUNDGANG_WEBSITE.flatMap((s) => s.links ?? [])) expect(l.href).not.toMatch(/anatomie|modelle/);
    for (const s of RUNDGANG_APP) expect(s.pfad).not.toMatch(/anatomie|modelle|empfang/);
  });

  it("kein Satz verspricht Nachrichten an Patienten ohne Zutun der Praxis", () => {
    const alles = alleTexte().join(" ");
    expect(alles).not.toMatch(/automatisch\w* (an|zum|zur) Patient/i);
    expect(alles).toMatch(/Von selbst verschickt Sorrida nichts an Patienten/);
  });
});

describe("Speicher", () => {
  it("der Schlüssel der Website ist erlaubt und in der Datenschutzerklärung genannt", () => {
    expect(RUNDGANG_SCHLUESSEL).toBe("sorrida-rundgang");
    expect(RUNDGANG_ZU).toBe("zu");
    expect(lesen("lib/browserSpeicher.test.ts")).toContain('"components/start/Rundgang.tsx":');
    expect(lesen("app/datenschutz/page.tsx")).toContain(`„${RUNDGANG_SCHLUESSEL}“`);
  });

  it("der Rundgang der App und die Knöpfe zum Wieder-Einblenden fassen den Speicher nicht an", () => {
    for (const datei of ["components/AppRundgang.tsx", "components/RundgangKarte.tsx", "components/FuehrungWiederKnopf.tsx", "components/RundgangStart.tsx", "components/RundgangHinweis.tsx", "components/DemoPatientButton.tsx", "lib/rundgang.ts"]) {
      expect(lesen(datei), datei).not.toMatch(/\b(localStorage|sessionStorage)\b/);
    }
  });
});
