import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { APP_BEREICHE, SEITEN_TITEL, ankerWaehlen, appChatErlaubt, seiteErlaubt, seitenMuster, seitenSchluessel, seitenTitel, websiteChatErlaubt, zeigZiel, zielBlock } from "@/lib/hilfeZeiger";
import { HILFE_WISSEN, WEBSITE_WISSEN } from "@/lib/hilfeWissen";
import { menueRechte } from "@/lib/rollen";
import { ALLE_ZUSATZMODULE, PILOT_STANDARD } from "@/lib/module";
import { PILOT_ZIEL } from "@/lib/pricing";

const eintrag = (id: string) => {
  const e = [...HILFE_WISSEN, ...WEBSITE_WISSEN].find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};
const admin = menueRechte("admin");
const behandler = menueRechte("behandler", false);

const lauf = (ordner: string): string[] =>
  readdirSync(ordner, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lauf(join(ordner, e.name)) : e.name === "page.tsx" ? [join(ordner, e.name)] : []));

describe("Seiten ohne Kennungen", () => {
  it("seitenMuster ersetzt Kennungen durch „…“", () => {
    expect(seitenMuster("/patients/clx9abc123")).toBe("/patients/…");
    expect(seitenMuster("/proposals/clx1?x=Müller#a")).toBe("/proposals/…");
    expect(seitenMuster("/settings/team")).toBe("/settings/team");
  });
  it("SEITEN_TITEL nennt jede Seite der App genau einmal", () => {
    const seiten = lauf(join("app", "(app)")).map((d) => `/${d.split(/[\\/]/).slice(2, -1).join("/")}`).sort();
    expect(Object.keys(SEITEN_TITEL).sort()).toEqual(seiten);
  });
  it("Titel nur aus der festen Liste: Kennungen werden nie zum Titel, unbekannte Seiten haben keinen", () => {
    expect(seitenTitel("/patients/clx9abc")).toBe("Akte");
    expect(seitenTitel(seitenMuster("/patients/clx9abc"))).toBe("Akte");
    expect(seitenTitel("/proposals/new")).toBe("Neuer Vorschlag");
    expect(seitenTitel("/proposals/clx1")).toBe("Vorschlag");
    expect(seitenTitel("/patients", { personPl: "Klienten" })).toBe("Klienten und Wege");
    expect(seitenTitel("/abschluss/new", { abschluss: "Sitzung" })).toBe("Sitzung abschließen");
    expect(seitenTitel("/irgendwas/Frau-Mueller")).toBeNull();
    expect(seitenTitel("/")).toBeNull();
    expect(seitenSchluessel("/settings/templates/abc")).toBe("/settings/templates/[id]");
  });
  it("seiteErlaubt beachtet Rechte und Fach", () => {
    expect(seiteErlaubt("/zahlungen", { rechte: behandler })).toBe(false);
    expect(seiteErlaubt("/zahlungen", { rechte: admin })).toBe(true);
    expect(seiteErlaubt("/settings/billing", { rechte: admin, fach: "andere" })).toBe(false);
    expect(seiteErlaubt("/settings/billing", { rechte: admin, fach: "zahn" })).toBe(true);
    expect(seiteErlaubt("/hilfe", { rechte: behandler })).toBe(true);
  });
  it("seiteErlaubt beachtet die Module der Praxis (ohne Angabe wie bisher)", () => {
    expect(seiteErlaubt("/zahlungen", { rechte: admin, module: PILOT_STANDARD })).toBe(false);
    expect(seiteErlaubt("/zahlungen#konto", { rechte: admin, module: ["kern", "rechnungen"] })).toBe(true);
    expect(seiteErlaubt("/termine?tag=heute", { rechte: admin, module: PILOT_STANDARD })).toBe(false);
    expect(seiteErlaubt("/analyse/wirkung", { rechte: admin, module: PILOT_STANDARD })).toBe(true);
    expect(seiteErlaubt("/patients/abc", { module: PILOT_STANDARD })).toBe(true);
    expect(seiteErlaubt("/leistungen", { module: PILOT_STANDARD })).toBe(true);
    expect(seiteErlaubt("/zahlungen", { rechte: admin })).toBe(true);
  });
});

describe("zeigZiel", () => {
  it("eigener Anker auf einer anderen Seite: dorthin, mit Selektor und Name", () => {
    const z = zeigZiel(eintrag("vorschlag-neu"), { pfad: "/dashboard", rechte: admin });
    expect(z).toMatchObject({ href: "/proposals", anker: "vorschlag-neu", selektor: '[data-hilfe="vorschlag-neu"]', gleicheSeite: false, menue: false });
    expect(z?.name).toContain("Neuer Vorschlag");
  });
  it("gleiche Seite: nichts öffnen, nur suchen", () => {
    expect(zeigZiel(eintrag("vorschlag-neu"), { pfad: "/proposals" })?.gleicheSeite).toBe(true);
    expect(zeigZiel(eintrag("bankverbindung"), { pfad: "/zahlungen?f=offen", rechte: admin })).toMatchObject({ gleicheSeite: true, href: "/zahlungen?f=offen" });
  });
  it("Anker auf einer Seite mit Kennung: nur dort; sonst der Menüpunkt der Seite des Eintrags", () => {
    expect(zeigZiel(eintrag("patient-einwilligung"), { pfad: "/patients/clx9" })).toMatchObject({ anker: "patient-einwilligung", gleicheSeite: true, href: "/patients/clx9" });
    expect(zeigZiel(eintrag("patient-einwilligung"), { pfad: "/dashboard" })).toMatchObject({ anker: "menue:/patients", menue: true, href: "/patients", gleicheSeite: false });
  });
  it("Knopf „Abmelden“: auf jeder Seite, am Handy im Menü (der Zeiger öffnet es)", () => {
    expect(zeigZiel(eintrag("abmelden"), { pfad: "/termine?tag=heute" })).toMatchObject({ anker: "abmelden", href: "/termine?tag=heute", gleicheSeite: true, menue: true, selektor: '[data-hilfe="abmelden"]' });
    // Passwort: Seite außerhalb der App, kein Menüpunkt, also nichts zu zeigen (nur „Seite öffnen“).
    expect(zeigZiel(eintrag("passwort-aendern"), { pfad: "/dashboard" })).toBeNull();
  });
  it("ohne eigenen Anker: Menüpunkt; ohne Menüpunkt: nichts zu zeigen", () => {
    expect(zeigZiel(eintrag("rechnung-stornieren"), { pfad: "/dashboard", rechte: admin })).toMatchObject({ anker: "menue:/zahlungen", href: "/zahlungen" });
    expect(zeigZiel(eintrag("hilfe"), { pfad: "/dashboard" })).toBeNull();
  });
  it("Module: Seiten ausgeblendeter Module werden nicht gezeigt", () => {
    expect(zeigZiel(eintrag("datev"), { pfad: "/dashboard", rechte: admin, module: PILOT_STANDARD })).toBeNull();
    expect(zeigZiel(eintrag("datev"), { pfad: "/dashboard", rechte: admin, module: ALLE_ZUSATZMODULE })?.href).toBe("/zahlungen");
    expect(zeigZiel(eintrag("vorschlag-neu"), { pfad: "/dashboard", rechte: admin, module: PILOT_STANDARD })?.href).toBe("/proposals");
    // „{A} abschließen“: Knopf auf der Übersicht
    expect(zeigZiel(eintrag("behandlung-abschliessen"), { pfad: "/patients", module: PILOT_STANDARD })).toMatchObject({ href: "/dashboard", anker: "uebersicht-abschluss", menue: false });
  });
  it("Rechte: Seiten ohne Recht werden nicht gezeigt", () => {
    expect(zeigZiel(eintrag("datev"), { pfad: "/dashboard", rechte: behandler })).toBeNull();
    expect(zeigZiel(eintrag("team-einladen"), { pfad: "/dashboard", rechte: behandler })).toBeNull();
    expect(zeigZiel(eintrag("datev"), { pfad: "/dashboard", rechte: admin })?.href).toBe("/zahlungen");
  });
  it("Fach: Seiten nur für Zahnarztpraxen nicht für andere Fächer", () => {
    expect(zeigZiel(eintrag("punktwerte"), { pfad: "/dashboard", rechte: admin, fach: "andere" })).toBeNull();
    expect(zeigZiel(eintrag("punktwerte"), { pfad: "/dashboard", rechte: admin, fach: "zahn" })?.href).toBe("/settings/billing");
  });
  it("Praxismanager: das Thema kommt in die Adresse", () => {
    expect(zeigZiel(eintrag("pm-rechnungen"), { pfad: "/dashboard" })).toMatchObject({ href: "/praxismanager?thema=rechnungen", anker: "praxismanager:rechnungen", gleicheSeite: false });
    expect(zeigZiel(eintrag("pm-rechnungen"), { pfad: "/praxismanager?thema=rechnungen" })?.gleicheSeite).toBe(true);
    expect(zeigZiel(eintrag("pm-unbestaetigt"), { pfad: "/praxismanager" })).toMatchObject({ href: "/praxismanager?thema=termine", gleicheSeite: false });
  });
  it("Suche (überall): auf der aktuellen Seite", () => {
    expect(zeigZiel(eintrag("suche"), { pfad: "/termine" })).toMatchObject({ href: "/termine", gleicheSeite: true, anker: "suche-oeffnen" });
  });
  it("Website: Abschnitte der Startseite per id", () => {
    expect(zeigZiel(eintrag("web-kosten"), { pfad: "/fachgebiete/haut" })).toMatchObject({ href: "/", selektor: "#preise", gleicheSeite: false });
    expect(zeigZiel(eintrag("web-kosten"), { pfad: "/" })?.gleicheSeite).toBe(true);
    // Der eine Ort für die Pilot-Anfrage: Pilot-Ansicht der Hilfe-Seite, gezeigt wird das Formular.
    expect(zeigZiel(eintrag("web-pilot"), { pfad: "/" })).toMatchObject({ href: PILOT_ZIEL, selektor: "#pilot", gleicheSeite: false });
    expect(zeigZiel(eintrag("web-pilot"), { pfad: "/hilfe" })).toMatchObject({ href: PILOT_ZIEL, selektor: "#pilot", gleicheSeite: false });
    expect(zeigZiel(eintrag("web-pilot"), { pfad: PILOT_ZIEL })).toMatchObject({ href: PILOT_ZIEL, selektor: "#pilot", gleicheSeite: true });
    expect(zeigZiel(eintrag("web-kontakt"), { pfad: "/" })).toBeNull();
    // Seit dem Umbau „Das Blatt“: Beispielblatt auf der Startseite, Grundsätze, Zeitrechner und Fragen auf Unterseiten.
    expect(zeigZiel(eintrag("web-patient-sieht"), { pfad: "/" })).toMatchObject({ href: "/", selektor: "#blatt", gleicheSeite: true });
    expect(zeigZiel(eintrag("web-kasse"), { pfad: "/" })).toMatchObject({ href: "/vertrauen", selektor: "#grundsaetze", gleicheSeite: false });
    expect(zeigZiel(eintrag("web-zeit"), { pfad: "/" })).toMatchObject({ href: "/rechner", selektor: "#zeitrechner" });
    // Seit Verbesserung 2: Testdaten im Teil „Daten, Recht, Praxissoftware“, die Aufgaben des Teams in „So läuft es“.
    expect(zeigZiel(eintrag("web-echte-daten"), { pfad: "/" })).toMatchObject({ href: "/", selektor: "#daten", gleicheSeite: true });
    expect(zeigZiel(eintrag("web-entlastung"), { pfad: "/" })).toMatchObject({ href: "/", selektor: "#ablauf", gleicheSeite: true });
    expect(zeigZiel(eintrag("web-entlastung"), { pfad: "/fachgebiete/haut" })).toMatchObject({ href: "/", selektor: "#ablauf", gleicheSeite: false });
  });
  it("das Ziel kommt aus dem Eintrag, nicht aus freiem Text", () => {
    for (const e of HILFE_WISSEN) {
      const z = zeigZiel(e, { pfad: "/dashboard", rechte: admin, fach: e.nur ?? "andere" });
      if (z) expect(z.selektor, e.id).toMatch(/^\[data-hilfe="[a-z0-9:/-]+"\]$|^#[a-z-]+$/);
    }
  });
});

describe("Wo Frag Sorrida erscheint", () => {
  it("Website: Startseite und Unterseiten, nicht App, Patientenseiten, Demnächst, eingebettet", () => {
    for (const p of ["/", "/fachgebiete/haut", "/hilfe", "/vertrauen", "/ratgeber/zuzahlung-2027", "/datenschutz", "/login", "/demo"]) expect(websiteChatErlaubt(p), p).toBe(true);
    for (const p of ["/p/abc", "/portal/xyz", "/a/tok", "/t/tok", "/demnaechst", "/embed", "/uebergabe", "/dashboard", "/hilfe-praxis", "/settings/team", "/empfang"]) expect(websiteChatErlaubt(p), p).toBe(false);
  });
  it("App: überall außer am Tablet im Wartezimmer", () => {
    expect(appChatErlaubt("/dashboard")).toBe(true);
    expect(appChatErlaubt("/zahlungen?f=offen")).toBe(true);
    expect(appChatErlaubt("/empfang")).toBe(false);
  });
  it("APP_BEREICHE stimmt mit den Ordnern unter app/(app) überein", () => {
    const ordner = readdirSync(join("app", "(app)"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
    expect([...APP_BEREICHE].sort()).toEqual(ordner);
  });
  it("hohe Ziele zeigt der Zeiger mit dem Anfang oben, kleine mittig", () => {
    // Abschnitt Preise am Handy: 2224 px hoch bei 844 px Fenster. Mittig läge seine Überschrift weit über dem Bildschirm.
    expect(zielBlock(2224, 844)).toBe("start");
    expect(zielBlock(779, 844)).toBe("start");
    expect(zielBlock(600, 844)).toBe("center");
    expect(zielBlock(863, 1280)).toBe("center");
    expect(zielBlock(40, 0)).toBe("center");
    // Die Klasse mit dem Abstand nach oben (scroll-margin) steht vor dem Scrollen am Element.
    const quelle = readFileSync("components/HilfeZeiger.tsx", "utf8");
    expect(quelle.indexOf('el.classList.add("hilfe-ziel")')).toBeGreaterThan(-1);
    expect(quelle.indexOf('el.classList.add("hilfe-ziel")')).toBeLessThan(quelle.indexOf("el.scrollIntoView("));
    expect(readFileSync("app/globals.css", "utf8")).toMatch(/\.hilfe-ziel \{[^}]*scroll-margin: 6rem/);
  });
  it("ankerWaehlen nimmt das sichtbare Element", () => {
    expect(ankerWaehlen([{ sichtbar: false, n: 1 }, { sichtbar: true, n: 2 }])?.n).toBe(2);
    expect(ankerWaehlen([{ sichtbar: false }])).toBeNull();
    expect(ankerWaehlen([])).toBeNull();
  });
});
