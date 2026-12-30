import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  APP_RUNDGANG_START, RUNDGANG_APP, RUNDGANG_HREF, RUNDGANG_SCHLUESSEL, RUNDGANG_WEBSITE, RUNDGANG_ZU,
  absatzText, appStationHref, appStationen, rundgangHinweisZeigen, rundgangNummer, rundgangWebsite, type AppKontext,
} from "./rundgang";
import { gastzugangOffen, istInfoSeite } from "./vorschau";
import { PILOT_ZIEL } from "./pricing";
import { ALLE_ZUSATZMODULE, PILOT_STANDARD } from "./module";

const lesen = (datei: string) => readFileSync(datei, "utf8");

/** Fassung einer Datei mit zwei Zweigen: `if (journal) return (…)` (Startseite) und danach `return (…)` (Fachseiten). */
function zweig(datei: string, journal: boolean): string {
  const text = lesen(datei);
  const a = text.indexOf("if (journal)");
  const b = text.indexOf("\n  return (", a);
  expect(a, datei).toBeGreaterThan(0);
  expect(b, datei).toBeGreaterThan(a);
  return journal ? text.slice(a, b) : text.slice(b);
}

/** Feste ids in einem Quelltext. Leerzeichen davor: data-testid="…" zählt nicht. */
const ids = (text: string) => [...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const doppelte = (liste: string[]) => liste.filter((id, i) => liste.indexOf(id) !== i);

// Alles, was auf der Startseite gerendert wird und eine feste id tragen kann. Entlastung und PraxisFaq nur in der
// Fassung der Startseite (journal), JournalKopf ohne JournalRahmen (den nutzen nur die übrigen Seiten).
const startseite = () => [
  lesen("app/page.tsx"),
  lesen("components/ZweiAnsichten.tsx"),
  lesen("components/Grundsaetze.tsx"),
  zweig("components/Entlastung.tsx", true),
  lesen("components/ZeitRechner.tsx"),
  lesen("components/PricingPlans.tsx"),
  zweig("components/PraxisFaq.tsx", true),
  lesen("components/FachWahl.tsx"),
  lesen("components/start/PatientenKarte.tsx"),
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
  it("hat 8 Stationen mit eindeutigen Namen", () => {
    expect(RUNDGANG_WEBSITE).toHaveLength(8);
    expect(new Set(RUNDGANG_WEBSITE.map((s) => s.id)).size).toBe(8);
    for (const s of RUNDGANG_WEBSITE) {
      expect(s.titel.length, s.id).toBeGreaterThan(3);
      expect(s.text.length, s.id).toBeGreaterThan(0);
      expect(s.anker.length, s.id).toBeGreaterThan(0);
    }
  });

  it("die Startseite nutzt Entlastung und Häufige Fragen in der Fassung „journal“", () => {
    const seite = lesen("app/page.tsx");
    expect(seite).toMatch(/<Entlastung journal \/>/);
    expect(seite).toMatch(/<PraxisFaq journal alle \/>/);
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
    // Die Einladung steht am Handy im Auftakt: vor dem Handybild, aber außerhalb der Zeilen, die beim Laden bewegt werden.
    expect(rundgang).toBeLessThan(seite.indexOf('data-testid="seite-patient"'));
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
    expect(seite).toMatch(/<JournalKopf angemeldet=\{!!session\} gastzugang=\{gast\} \/>/);
    expect(seite).toMatch(/<JournalFuss gastzugang=\{gast\} \/>/);
    expect(lesen("components/start/JournalKopf.tsx")).not.toMatch(/href="\/demo"/);
  });

  it("die Karte steht links oder rechts, je nachdem, wo der Abschnitt frei ist", () => {
    for (const s of RUNDGANG_WEBSITE) expect(["links", "rechts", undefined], s.id).toContain(s.seite);
    expect(lesen("components/start/Rundgang.tsx")).toContain("seite={s.seite}");
  });

  it("bei den Preisen bleiben die Namen und Preise aller Pakete frei, und die Seite hat genau diese Elemente", () => {
    const preise = RUNDGANG_WEBSITE.find((s) => s.id === "preise")!;
    expect(preise.frei).toBe('[data-testid="preise"] :is(h3, .j-zahl)');
    const quelle = lesen("components/PricingPlans.tsx");
    for (const teil of ['data-testid="preise"', "<h3", "j-zahl"]) expect(quelle).toContain(teil);
    expect(lesen("components/start/Rundgang.tsx")).toContain("nochWeiter(station.frei, ziel)");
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

  it("die letzte Station endet mit zwei nächsten Schritten als Knöpfen: Demo oder Vorschau, dann Pilotplatz", () => {
    const knoepfe = (offen: boolean) => rundgangWebsite(offen).map((s) => (s.links ?? []).filter((l) => l.knopf).map((l) => l.href));
    expect(knoepfe(true).at(-1)).toEqual(["/demo", PILOT_ZIEL]);
    expect(knoepfe(false).at(-1)).toEqual(["/vorschau", PILOT_ZIEL]);
    for (const offen of [true, false]) expect(knoepfe(offen).slice(0, -1).flat()).toEqual([]);
    const karte = lesen("components/RundgangKarte.tsx");
    expect(karte).toContain("letzte && schritte.length > 0 ? s.zurueck : s.weiter");
  });

  it("die Texte beschreiben das Beispiel auf dem Handybild so, wie es dort steht", () => {
    const karte = lesen("components/start/PatientenKarte.tsx");
    for (const wort of ["Hautarztpraxis", "Hautkrebs-Screening", "Auflichtmikroskopie", "35 €", "Kassenleistung", "Selbstzahlerleistung"]) expect(karte).toContain(wort);
    expect(RUNDGANG_WEBSITE[0].text.join(" ")).toContain("Hautkrebs-Screening als Kassenleistung für 0 €");
  });
});

describe("Keine Sackgassen: der nächste Schritt", () => {
  it("das Handy-Menü bietet den Pilot direkt über „Anmelden“, der PC-Kopf bleibt ohne", () => {
    const kopf = lesen("components/start/JournalKopf.tsx").split("export function JournalFuss")[0];
    const menue = kopf.slice(kopf.indexOf("j-menue-liste"));
    expect(menue).toMatch(/<Link href=\{PILOT_ZIEL\}[^>]*data-testid="pilot-link-menue"/);
    expect(menue.indexOf('data-testid="pilot-link-menue"')).toBeLessThan(menue.indexOf('"Anmelden"'));
    expect(kopf.slice(kopf.indexOf("export function JournalKopf"), kopf.indexOf("j-menue-liste"))).not.toContain("PILOT_ZIEL");
  });

  it("die Startseite führt nach „Ein Weg, zwei Seiten“ und nach der Entlastung weiter", () => {
    const seite = lesen("app/page.tsx");
    expect(seite.indexOf('data-testid="zwei-ansichten-weiter"')).toBeGreaterThan(seite.indexOf("<ZweiAnsichten />"));
    expect(seite.indexOf('data-testid="zwei-ansichten-weiter"')).toBeLessThan(seite.indexOf('id="ablauf"'));
    expect(seite).toMatch(/<Link href=\{PILOT_ZIEL\}[^>]*data-testid="entlastung-pilot"/);
    expect(seite.indexOf('data-testid="entlastung-pilot"')).toBeGreaterThan(seite.indexOf("<Entlastung journal />"));
    expect(seite.indexOf('data-testid="entlastung-pilot"')).toBeLessThan(seite.indexOf("<ZeitRechner />"));
    expect(seite).toContain("{PILOT_KURZ} · Einrichtung kostenlos");
  });

  it("die Fachseite endet nicht ohne Aufforderung; Demo-Links nur bei offenem Gastzugang", () => {
    const seite = lesen("app/fachgebiete/[id]/page.tsx");
    expect(seite).toMatch(/<a href="#pilot"[^>]*data-testid="preis-karte-pilot"/);
    expect(seite).toMatch(/<a href="#pilot"[^>]*data-testid="entwurf-pilot"/);
    expect(seite).toContain('href="/#preise"');
    expect(seite.indexOf('data-testid="fach-schluss"')).toBeGreaterThan(seite.indexOf("Weitere Fachgebiete"));
    // Jeder Link auf /demo hängt am Gastzugang.
    expect(seite.match(/\/demo\?fach=/g)).toHaveLength(1);
    expect(seite).toMatch(/gast \? \{ href: `\/demo\?fach=/);
    expect(zweig("components/PraxisFaq.tsx", false)).toMatch(/<a href="#pilot"[^>]*data-testid="faq-frage-stellen-fach"/);
    expect(lesen("components/PricingPlans.tsx")).toContain('id="preise"');
  });

  it("/demo spricht niemanden als Kunden an und bietet den Pilot an", () => {
    const demo = lesen("app/demo/page.tsx");
    expect(demo).not.toContain("Schon Kunde");
    expect(demo).toContain("Schon einen Zugang?");
    expect(demo).toMatch(/Lieber gemeinsam mit uns ansehen\? <Link href=\{PILOT_ZIEL\}/);
  });
});

describe("Fachseiten", () => {
  it("jedes Ziel der Inhaltsnavigation steht genau einmal als id, keine id doppelt", () => {
    const seite = lesen("app/fachgebiete/[id]/page.tsx");
    expect(seite).toMatch(/<Entlastung gruppe=\{dental \? "zahn" : therapie \? "therapie" : systemGruppe\(s\.id\) === "arzt" \? "arzt" : "andere"\} \/>/);
    expect(seite).toMatch(/<PraxisFaq therapie=\{therapie\} dental=\{dental\} \/>/);
    const ziele = [...(seite.match(/const nav[^;]*;/)?.[0] ?? "").matchAll(/\["#([\w-]+)"/g)].map((m) => m[1]);
    expect(ziele).toEqual(["beispiel", "automatisch", "entlastung", "pilot", "faq"]);
    const alle = [
      seite,
      zweig("components/Entlastung.tsx", false),
      lesen("components/PilotProgram.tsx"),
      zweig("components/PraxisFaq.tsx", false),
      lesen("components/PublicShell.tsx"),
      lesen("components/start/JournalKopf.tsx"),
    ].flatMap(ids);
    for (const z of ziele) expect(alle.filter((id) => id === z), z).toHaveLength(1);
    expect(doppelte(alle)).toEqual([]);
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
