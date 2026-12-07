// Zusatzmodule (F4): Jede Seite und Route steht in lib/module.ts ROUTEN, jede Datei eines Zusatzmoduls prüft ihr Modul,
// und modulAn, modulFuerPfad und die Server-Prüfungen (lib/moduleServer.ts) verhalten sich wie verabredet.
// Liest app/ von der Platte wie lib/mandantentrennung.test.ts; die Server-Prüfungen laufen gegen eine nachgebaute Datenbank.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  ALLE_ZUSATZMODULE, PILOT_STANDARD, ROUTEN, ZUSATZMODULE, dateiZuPfad, istZusatzmodul, modulAn, modulFuerPfad, moduleSet, pfadAn,
} from "@/lib/module";

let praxis: { zusatzmodule: string[] } | null = null;
let sitzung: { user: { id: string; practiceId: string } } | null = null;
vi.mock("@/lib/prisma", () => ({ prisma: { practice: { findUnique: async () => praxis } } }));
vi.mock("next-auth", () => ({ getServerSession: async () => sitzung }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("next/navigation", () => ({
  redirect: (ziel: string) => {
    throw new Error(`REDIRECT ${ziel}`);
  },
}));

const lauf = (ordner: string): string[] =>
  readdirSync(ordner, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? lauf(join(ordner, e.name)) : e.name === "page.tsx" || e.name === "route.ts" ? [join(ordner, e.name)] : []));
const DATEIEN = lauf("app").map((d) => relative("app", d).split("\\").join("/")).sort();
const lesen = (datei: string) => readFileSync(join("app", datei), "utf8");

describe("ROUTEN: jede Seite und Route hat ein Modul", () => {
  it("jede Datei unter app/ steht in ROUTEN", () => {
    const eingetragen = new Set(ROUTEN.map((r) => r.datei));
    const fehlt = DATEIEN.filter((d) => !eingetragen.has(d));
    expect(fehlt, `neue Route keinem Modul zugeordnet: ${fehlt.join(", ")}. Bitte in lib/module.ts eintragen.`).toEqual([]);
  });
  it("keine doppelten und keine verschwundenen Einträge", () => {
    const namen = ROUTEN.map((r) => r.datei);
    const doppelt = namen.filter((n, i) => namen.indexOf(n) !== i);
    expect(doppelt, `doppelt in lib/module.ts: ${doppelt.join(", ")}`).toEqual([]);
    const weg = namen.filter((n) => !DATEIEN.includes(n));
    expect(weg, `in lib/module.ts, aber nicht mehr unter app/: ${weg.join(", ")}`).toEqual([]);
  });
  it("jede Ausnahme hat einen Grund mit mehr als 15 Zeichen", () => {
    for (const r of ROUTEN) if (r.ausnahme !== undefined) expect(r.ausnahme.trim().length, r.datei).toBeGreaterThan(15);
  });
  it("jede Datei eines Zusatzmoduls ohne Ausnahme nennt ihr Modul und prüft es", () => {
    const ohne: string[] = [];
    for (const r of ROUTEN) {
      if (!istZusatzmodul(r.modul) || r.ausnahme) continue;
      const t = lesen(r.datei);
      const nennt = t.includes(`"${r.modul}"`);
      const prueft = /\b(nurMitModul|modulFehlt|modulFehltOeffentlich|modulAn)\(/.test(t);
      if (!nennt || !prueft) ohne.push(`${r.datei} (${r.modul})`);
    }
    expect(ohne, `ohne Prüfung des Moduls: ${ohne.join(", ")}`).toEqual([]);
  });
  it("Sitzungs-Routen prüfen erst die Anmeldung, dann das Modul", () => {
    for (const r of ROUTEN) {
      if (!istZusatzmodul(r.modul) || r.ausnahme || !r.datei.startsWith("api/")) continue;
      const t = lesen(r.datei);
      if (!t.includes("modulFehlt(")) continue;
      const sitzungAb = t.search(/getServerSession|requireAdmin|requireRecht|await admin\(\)/);
      expect(sitzungAb, r.datei).toBeGreaterThan(-1);
      expect(t.indexOf("modulFehlt("), r.datei).toBeGreaterThan(sitzungAb);
    }
  });
  it("Zuordnung der Gruppen wie verabredet", () => {
    const modul = (d: string) => ROUTEN.find((r) => r.datei === d)?.modul;
    expect(modul("(app)/termine/page.tsx")).toBe("termine");
    expect(modul("(app)/settings/standorte/page.tsx")).toBe("termine");
    expect(modul("(app)/settings/rueckmeldung/page.tsx")).toBe("rueckmeldung");
    expect(modul("(app)/zahlungen/page.tsx")).toBe("rechnungen");
    expect(modul("(app)/analyse/page.tsx")).toBe("analyse");
    expect(modul("(app)/analyse/wirkung/page.tsx")).toBe("kern");
    expect(modul("(app)/abrechnungspruefung/page.tsx")).toBe("kern");
    // Abrechnungsprüfung (F5): Abhaken und Abrechnungsweg gehören zum Kern.
    expect(modul("api/abrechnungspruefung/route.ts")).toBe("kern");
    expect(modul("api/praxis/abrechnungsweg/route.ts")).toBe("kern");
    expect(modul("api/proposals/[id]/vermerk/route.ts")).toBe("kern");
    expect(modul("(app)/leistungsverzeichnis/page.tsx")).toBe("kern");
    expect(modul("(app)/modelle/page.tsx")).toBe("kern");
    expect(modul("(app)/patients/import/page.tsx")).toBe("kern");
    expect(modul("(app)/anfragen/page.tsx")).toBe("betreiber");
    expect(modul("portal/[token]/page.tsx")).toBe("kern");
    expect(modul("portal/[token]/fragen/page.tsx")).toBe("kurzcheck");
    expect(modul("api/portal/[token]/route.ts")).toBe("rechnungen");
    expect(modul("api/patients/[id]/recall/route.ts")).toBe("vorsorge");
    expect(modul("api/patients/[id]/modell/route.ts")).toBe("kern");
    expect(modul("api/v1/catalog/route.ts")).toBe("partner");
    expect(modul("api/auth/[...nextauth]/route.ts")).toBe("oeffentlich");
    expect(modul("website/route.ts")).toBe("oeffentlich");
    expect(ROUTEN.find((r) => r.datei === "api/stripe/webhook/route.ts")?.ausnahme).toBeTruthy();
    expect(ROUTEN.find((r) => r.datei === "api/nachrichten/route.ts")).toMatchObject({ modul: "kern", ausnahme: "prüft je Nachrichtenart termine bzw. rechnungen" });
  });
  it("Lese-Links: nur POST ist gesperrt, GET und DELETE bleiben", () => {
    for (const d of ["api/p/[token]/lesen/route.ts", "api/portal/[token]/vorschlag/[id]/lesen/route.ts"]) {
      const t = lesen(d);
      const post = t.slice(t.indexOf("export const POST"), t.indexOf("export const DELETE"));
      expect(post, d).toContain('modulFehltOeffentlich(');
      expect(post, d).toContain('"leselink"');
      expect(t.split("modulFehltOeffentlich(").length - 1, d).toBe(1);
    }
  });
  it("Nachrichten: Termin-Nachrichten brauchen termine, Zahlungserinnerungen rechnungen; nach der Demo-Sperre", () => {
    const t = lesen("api/nachrichten/route.ts");
    expect(t).toContain('modulFehlt(practiceId, art === "zahlungserinnerung" ? "rechnungen" : "termine")');
    expect(t.indexOf("modulFehlt(")).toBeGreaterThan(t.indexOf("Im Gastzugang werden keine Nachrichten verschickt."));
  });
  it("nächtlicher Kalender-Abgleich nur mit dem Modul termine; Morgen-Mail zählt Rechnungen nur mit rechnungen", () => {
    expect(lesen("api/cron/aufraeumen/route.ts")).toContain('has: "termine"');
    expect(lesen("api/cron/morgenmail/route.ts")).toContain('modulAn(p, "rechnungen")');
  });
  it("Portal-Unterseiten ohne Modul leiten zur Startseite des Portals, Sprache bleibt", () => {
    for (const [d, m] of [["portal/[token]/fragen/page.tsx", "kurzcheck"], ["portal/[token]/termin/page.tsx", "termine"]] as const) {
      const t = lesen(d);
      expect(t, d).toContain(`modulAn(gefunden.practice, "${m}")`);
      expect(t, d).toContain("redirect(`/portal/${params.token}${searchParams.lang ?");
    }
  });
});

describe("modulAn und moduleSet", () => {
  it("kern ist immer an, auch ohne Praxis", () => {
    expect(modulAn(null, "kern")).toBe(true);
    expect(modulAn(undefined, "kern")).toBe(true);
    expect(modulAn({ zusatzmodule: [] }, "kern")).toBe(true);
  });
  it("ein Zusatzmodul ist nur an, wenn es eingeschaltet ist", () => {
    expect(modulAn({ zusatzmodule: [] }, "termine")).toBe(false);
    expect(modulAn({ zusatzmodule: null }, "termine")).toBe(false);
    expect(modulAn(null, "rechnungen")).toBe(false);
    expect(modulAn({ zusatzmodule: ["termine"] }, "termine")).toBe(true);
    expect(modulAn({ zusatzmodule: ["termine"] }, "rechnungen")).toBe(false);
  });
  it("Unbekanntes zählt nicht", () => {
    expect(moduleSet({ zusatzmodule: ["gibtsnicht", "TERMINE", "toString", "__proto__"] })).toEqual(new Set(["kern"]));
    expect(modulAn({ zusatzmodule: ["termine"] }, "gibtsnicht" as never)).toBe(false);
  });
  it("rueckmeldung braucht termine", () => {
    expect(modulAn({ zusatzmodule: ["rueckmeldung"] }, "rueckmeldung")).toBe(false);
    expect(modulAn({ zusatzmodule: ["rueckmeldung", "termine"] }, "rueckmeldung")).toBe(true);
    expect(moduleSet({ zusatzmodule: ["rueckmeldung"] }).has("rueckmeldung")).toBe(false);
  });
  it("Pilot heißt nur Kern; alle Module heißt alles an", () => {
    expect(PILOT_STANDARD).toEqual([]);
    expect(moduleSet({ zusatzmodule: PILOT_STANDARD })).toEqual(new Set(["kern"]));
    expect(ALLE_ZUSATZMODULE.sort()).toEqual(Object.keys(ZUSATZMODULE).sort());
    expect(moduleSet({ zusatzmodule: ALLE_ZUSATZMODULE }).size).toBe(ALLE_ZUSATZMODULE.length + 1);
  });
  it("liest auch eine fertige Menge oder Liste (Menü, Suche, Hilfe im Browser)", () => {
    expect(modulAn(new Set(["kern", "termine"] as const), "termine")).toBe(true);
    expect(modulAn(["kern"], "termine")).toBe(false);
    expect(modulAn([...moduleSet({ zusatzmodule: ["termine"] })], "termine")).toBe(true);
  });
  it("Bereiche außerhalb der Module sperrt modulAn nicht", () => {
    for (const b of ["oeffentlich", "betreiber", "partner", null] as const) expect(modulAn({ zusatzmodule: [] }, b)).toBe(true);
  });
});

describe("modulFuerPfad", () => {
  it("schneidet Query und Anker ab und kennt feste Teile vor [id]", () => {
    expect(modulFuerPfad("/zahlungen#konto")).toBe("rechnungen");
    expect(modulFuerPfad("/termine?tag=heute")).toBe("termine");
    expect(modulFuerPfad("/patients/abc")).toBe("kern");
    expect(modulFuerPfad("/analyse/wirkung")).toBe("kern");
    expect(modulFuerPfad("/analyse")).toBe("analyse");
    expect(modulFuerPfad("/settings/connector#abrechnung")).toBe("kern");
    expect(modulFuerPfad("/settings/termine")).toBe("termine");
    expect(modulFuerPfad("/abschluss/new")).toBe("kern");
    expect(modulFuerPfad("/portal/abc/fragen?lang=en")).toBe("kurzcheck");
    expect(modulFuerPfad("/api/invoices/x1")).toBe("rechnungen");
    expect(modulFuerPfad("/api/auth/callback/credentials")).toBe("oeffentlich");
    expect(modulFuerPfad("/")).toBe("oeffentlich");
    expect(modulFuerPfad("/leistungen")).toBe("oeffentlich");
    expect(modulFuerPfad("/gibt/es/nicht")).toBeNull();
  });
  it("pfadAn: Kurzform für modulAn(modulFuerPfad(href))", () => {
    expect(pfadAn({ zusatzmodule: [] }, "/zahlungen#konto")).toBe(false);
    expect(pfadAn({ zusatzmodule: ["rechnungen"] }, "/zahlungen#konto")).toBe(true);
    expect(pfadAn({ zusatzmodule: [] }, "/patients")).toBe(true);
  });
  it("dateiZuPfad: Gruppen fallen weg", () => {
    expect(dateiZuPfad("(app)/termine/page.tsx")).toBe("/termine");
    expect(dateiZuPfad("page.tsx")).toBe("/");
    expect(dateiZuPfad("api/invoices/[id]/route.ts")).toBe("/api/invoices/[id]");
  });
});

describe("Server-Prüfungen (lib/moduleServer.ts)", () => {
  beforeEach(() => {
    praxis = { zusatzmodule: [] };
    sitzung = { user: { id: "u1", practiceId: "p1" } };
  });
  it("modulFehlt: 403 mit klarem Satz, wenn das Modul aus ist; sonst null", async () => {
    const { modulFehlt } = await import("@/lib/moduleServer");
    const r = await modulFehlt("p1", "rechnungen");
    expect(r?.status).toBe(403);
    expect((await r?.json())?.error).toBe("Diese Funktion ist in Ihrer Praxis zurzeit ausgeblendet.");
    praxis = { zusatzmodule: ["rechnungen"] };
    expect(await modulFehlt("p1", "rechnungen")).toBeNull();
    expect(await modulFehlt("p1", "kern")).toBeNull();
  });
  it("modulFehltOeffentlich: 404 ohne Einzelheiten", async () => {
    const { modulFehltOeffentlich } = await import("@/lib/moduleServer");
    const r = await modulFehltOeffentlich("p1", "kurzcheck");
    expect(r?.status).toBe(404);
    expect(await r?.json()).toEqual({ error: "Nicht verfügbar." });
    praxis = { zusatzmodule: ["kurzcheck"] };
    expect(await modulFehltOeffentlich("p1", "kurzcheck")).toBeNull();
  });
  it("nurMitModul: ohne Sitzung zur Anmeldung, ausgeblendet zur Übersicht mit Hinweis", async () => {
    const { nurMitModul } = await import("@/lib/moduleServer");
    await expect(nurMitModul("termine")).rejects.toThrow("REDIRECT /dashboard?ausgeblendet=termine");
    praxis = { zusatzmodule: ["termine"] };
    await expect(nurMitModul("termine")).resolves.toBeUndefined();
    sitzung = null;
    await expect(nurMitModul("termine")).rejects.toThrow("REDIRECT /login");
  });
  it("unbekannte Praxis: nur Kern", async () => {
    const { praxisModule } = await import("@/lib/moduleServer");
    praxis = null;
    expect(await praxisModule("x")).toEqual(new Set(["kern"]));
  });
});
