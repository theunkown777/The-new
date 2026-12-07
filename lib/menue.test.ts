// Eine Menüliste (F4): Seitenleiste, Kopfzeile, Handy-Menü und untere Leiste lesen alle aus lib/menue.ts.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { MENUE, NAV_ICONS, menueAktiv, menuePunkte, punkteFuer } from "@/lib/menue";
import { ALLE_ZUSATZMODULE, PILOT_STANDARD, modulFuerPfad } from "@/lib/module";
import { menueRechte } from "@/lib/rollen";
import { MENUE_ZIELE } from "@/lib/hilfeAnker";

const ADMIN = menueRechte("admin");
const hrefs = (g: ReturnType<typeof menuePunkte>) => g.flatMap((x) => x.punkte.map((p) => p.href));

describe("Menü im Pilot", () => {
  it("nur der Kern: genau acht Punkte in fester Reihenfolge", () => {
    const g = menuePunkte({ module: { zusatzmodule: PILOT_STANDARD }, rechte: ADMIN });
    expect(hrefs(g)).toEqual(["/dashboard", "/eingang", "/patients", "/proposals", "/empfang", "/abrechnungspruefung", "/settings", "/hilfe-praxis"]);
    expect(g.map((x) => x.titel)).toEqual(["Heute", "Abrechnung", "Praxis"]);
  });
  it("untere Leiste: Übersicht, {P}, Eingang", () => {
    const g = menuePunkte({ module: { zusatzmodule: [] }, rechte: ADMIN, personPl: "Klienten" });
    const leiste = punkteFuer(g, "leiste");
    expect(leiste.map((p) => p.leisteName)).toEqual(["Übersicht", "Klienten", "Eingang"]);
    expect(leiste.map((p) => p.leisteTestid)).toEqual(["leiste-heute", "leiste-patienten", "leiste-eingang"]);
  });
  it("Kopfzeile: Übersicht, Eingang, {P}, Vorschläge, Einstellungen", () => {
    const g = menuePunkte({ module: { zusatzmodule: [] }, rechte: ADMIN });
    expect(punkteFuer(g, "kopf").map((p) => p.name)).toEqual(["Übersicht", "Eingang", "Patienten", "Vorschläge", "Einstellungen"]);
  });
  it("ohne Recht auf die Einstellungen heißt der Punkt „Mein Konto“", () => {
    const g = menuePunkte({ module: { zusatzmodule: [] }, rechte: menueRechte("behandler") });
    expect(g.flatMap((x) => x.punkte).find((p) => p.href === "/settings")?.name).toBe("Mein Konto");
  });
});

describe("Menü mit Zusatzmodulen", () => {
  it("alle Module und Rechte: Termine, Vorsorge, Praxismanager, Mein Bereich, Zahlungen, Abrechnung, Analyse kommen dazu", () => {
    const g = menuePunkte({ module: { zusatzmodule: ALLE_ZUSATZMODULE }, rechte: ADMIN });
    const h = hrefs(g);
    for (const x of ["/termine", "/vorsorge", "/praxismanager", "/mein-bereich", "/zahlungen", "/abrechnung", "/analyse"]) expect(h).toContain(x);
    expect(h).toHaveLength(15);
    expect(punkteFuer(g, "kopf").map((p) => p.href)).toEqual(["/dashboard", "/eingang", "/patients", "/proposals", "/zahlungen", "/analyse", "/settings"]);
  });
  it("Recht fehlt: Zahlungen und Analyse bleiben weg, auch mit Modul", () => {
    const h = hrefs(menuePunkte({ module: { zusatzmodule: ALLE_ZUSATZMODULE }, rechte: { ...ADMIN, zahlungen: false, analyse: false } }));
    expect(h).not.toContain("/zahlungen");
    expect(h).not.toContain("/analyse");
    expect(h).toContain("/abrechnung");
  });
  it("Modul fehlt: Recht allein reicht nicht", () => {
    const h = hrefs(menuePunkte({ module: { zusatzmodule: ["termine"] }, rechte: ADMIN }));
    expect(h).toContain("/termine");
    expect(h).not.toContain("/zahlungen");
  });
  it("Team-Punkte nur für das Sorrida-Team", () => {
    expect(hrefs(menuePunkte({ module: { zusatzmodule: [] }, rechte: ADMIN }))).not.toContain("/anfragen");
    const t = hrefs(menuePunkte({ module: { zusatzmodule: [] }, rechte: ADMIN, team: true }));
    expect(t).toContain("/anfragen");
    expect(t).toContain("/betrieb");
  });
});

describe("Eine Liste für alle", () => {
  it("jedes Symbol einmal und vorhanden", () => {
    const s = MENUE.map((p) => p.symbol);
    expect(new Set(s).size).toBe(s.length);
    for (const x of s) expect(NAV_ICONS[x], x).toBeTruthy();
  });
  it("das Modul jedes Punktes passt zur Seite (lib/module.ts)", () => {
    for (const p of MENUE) expect(modulFuerPfad(p.href), p.href).toBe(p.modul);
  });
  it("die Navigationen haben keine eigene Liste von Zielen", () => {
    for (const d of ["components/SidebarNav.tsx", "components/MobileNav.tsx", "components/UntereLeiste.tsx"]) {
      const t = readFileSync(d, "utf8");
      expect(t, d).not.toMatch(/href:\s*"\//);
      expect(t, d).not.toMatch(/href="\/(dashboard|eingang|patients|proposals|termine|zahlungen|analyse|settings|empfang)"/);
    }
    const layout = readFileSync("app/(app)/layout.tsx", "utf8");
    expect(layout).toContain("menuePunkte(");
    expect(layout).not.toMatch(/href="\/(eingang|patients|proposals|zahlungen|analyse)"/);
  });
  it("Hilfe-Ziele (MENUE_ZIELE) = Menü ohne Team-Punkte", () => {
    const menue = MENUE.filter((p) => p.modul !== "betreiber");
    expect(Object.keys(MENUE_ZIELE).sort()).toEqual(menue.map((p) => p.href).sort());
    for (const p of menue) expect(MENUE_ZIELE[p.href as keyof typeof MENUE_ZIELE], p.href).toBe(p.name);
  });
  it("aktiver Punkt: Unterseiten zählen, die Übersicht nur genau", () => {
    expect(menueAktiv("/patients/abc", "/patients")).toBe(true);
    expect(menueAktiv("/patientsx", "/patients")).toBe(false);
    expect(menueAktiv("/dashboard/x", "/dashboard")).toBe(false);
    expect(menueAktiv("/dashboard", "/dashboard")).toBe(true);
  });
});
