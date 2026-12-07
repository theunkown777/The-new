// Schalter, die nur das Sorrida-Team umlegt (F3, F4): Regeln des Skripts scripts/praxis-schalter.ts, ohne Datenbank.
import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { auditSummary, AUDIT_ACTIONS } from "./audit";
import { ALLE_ZUSATZMODULE } from "./module";
import {
  RECHNUNGEN_HINWEIS,
  argumenteLesen,
  datenbankZiel,
  heuteBerlin,
  moduleLesen,
  planen,
  planText,
  probelaufText,
  protokollEintrag,
  standText,
  tagLesen,
  type Aufruf,
  type Plan,
  type PraxisStand,
} from "./praxisSchalter";

const HEUTE = new Date("2026-12-07T10:00:00Z");
const DB = ["--datenbank", "db.example.org:5432/app"];
const praxis = (p: Partial<PraxisStand> = {}): PraxisStand => ({
  id: "praxis_1",
  name: "Praxis Dr. Erfunden",
  isDemo: false,
  nurTestdaten: true,
  echteDatenAb: null,
  zusatzmodule: [],
  ...p,
});
const lesen = (...argv: string[]) => argumenteLesen(argv, HEUTE);
const ok = (r: ReturnType<typeof argumenteLesen>): Aufruf => {
  if ("fehler" in r) throw new Error(r.fehler);
  return r;
};
const geplant = (r: ReturnType<typeof planen>): Plan => {
  if ("fehler" in r) throw new Error(r.fehler);
  return r;
};

describe("Befehlszeile", () => {
  it("Probelauf braucht nur die Kennung", () => {
    expect(ok(lesen("--praxis", "p1"))).toEqual({ praxisId: "p1", aktion: null, ausfuehren: false });
  });

  it("lehnt unbekannte Module ab", () => {
    const r = lesen("--praxis", "p1", "--module", "termine,zauberei");
    expect(r).toEqual({ fehler: expect.stringContaining("Unbekanntes Modul: zauberei") });
    expect(moduleLesen("Termine")).toHaveProperty("fehler");
    expect(moduleLesen("termine,termine")).toHaveProperty("fehler");
    expect(moduleLesen(",")).toHaveProperty("fehler");
  });

  it("rueckmeldung nur zusammen mit termine", () => {
    expect(lesen("--praxis", "p1", "--module", "rueckmeldung")).toEqual({ fehler: expect.stringContaining("„rueckmeldung“ geht nur zusammen mit „termine“") });
    expect(moduleLesen("rueckmeldung,termine")).toEqual(["termine", "rueckmeldung"]);
  });

  it("ordnet Module wie in lib/module.ts und kennt „keine“", () => {
    expect(moduleLesen("rechnungen, termine")).toEqual(["termine", "rechnungen"]);
    expect(moduleLesen("keine")).toEqual([]);
    expect(moduleLesen(ALLE_ZUSATZMODULE.join(","))).toEqual(ALLE_ZUSATZMODULE);
  });

  it("echte Daten nicht ohne Datum", () => {
    expect(lesen("--praxis", "p1", "--echte-daten-ab")).toEqual({ fehler: "--echte-daten-ab braucht einen Wert." });
    expect(lesen("--praxis", "p1", "--echte-daten-ab", "--ausfuehren")).toEqual({ fehler: "--echte-daten-ab braucht einen Wert." });
    expect(lesen("--praxis", "p1", "--echte-daten-ab", "8.6.2027")).toHaveProperty("fehler");
    expect(tagLesen("2026-02-30", HEUTE)).toHaveProperty("fehler");
  });

  it("echte Daten nicht mit einem Tag in der Zukunft", () => {
    expect(lesen("--praxis", "p1", "--echte-daten-ab", "2026-12-08")).toEqual({ fehler: expect.stringContaining("nicht in der Zukunft") });
    expect(tagLesen("2026-12-07", HEUTE)).toBe("2026-12-07");
    expect(tagLesen("2026-11-30", HEUTE)).toBe("2026-11-30");
    // Maßgeblich ist der Tag in Deutschland: 23:30 UTC am 07.12. ist in Berlin schon der 08.12.
    expect(heuteBerlin(new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
    expect(tagLesen("2026-12-08", new Date("2026-12-07T23:30:00Z"))).toBe("2026-12-08");
  });

  it("echte Daten nicht ohne --bestaetigen", () => {
    const r = lesen("--praxis", "p1", "--echte-daten-ab", "2026-12-01", "--wer", "Erika Team", "--ausfuehren", ...DB);
    expect(r).toEqual({ fehler: expect.stringContaining("--bestaetigen") });
  });

  it("--ausfuehren nicht ohne --wer", () => {
    for (const aenderung of [["--module", "termine"], ["--testdaten-an"], ["--echte-daten-ab", "2026-12-01", "--bestaetigen", "Praxis Dr. Erfunden"]]) {
      expect(lesen("--praxis", "p1", ...aenderung, "--ausfuehren", ...DB)).toEqual({ fehler: expect.stringContaining("--wer") });
      expect(lesen("--praxis", "p1", ...aenderung, "--wer", "  ", "--ausfuehren", ...DB)).toHaveProperty("fehler");
    }
  });

  it("--ausfuehren braucht Datenbank und eine Änderung", () => {
    expect(lesen("--praxis", "p1", "--module", "termine", "--wer", "Erika Team", "--ausfuehren")).toEqual({ fehler: expect.stringContaining("--datenbank") });
    expect(lesen("--praxis", "p1", "--wer", "Erika Team", "--ausfuehren", ...DB)).toEqual({ fehler: expect.stringContaining("braucht eine Änderung") });
  });

  it("nur eine Änderung je Aufruf, keine unbekannten oder doppelten Angaben", () => {
    expect(lesen("--praxis", "p1", "--module", "termine", "--testdaten-an")).toHaveProperty("fehler");
    expect(lesen("--praxis", "p1", "--echte-daten-ab", "2026-12-01", "--testdaten-an")).toHaveProperty("fehler");
    expect(lesen("--praxis", "p1", "--alles")).toEqual({ fehler: "Unbekannte Angabe: --alles" });
    expect(lesen("--praxis", "p1", "--praxis", "p2")).toHaveProperty("fehler");
    expect(lesen("--module", "termine")).toEqual({ fehler: "--praxis <Kennung> fehlt." });
  });

  it("Name, Datenbank und Bestätigung nur beim Ausführen", () => {
    expect(lesen("--praxis", "p1", "--module", "termine", "--wer", "Erika")).toHaveProperty("fehler");
    expect(lesen("--praxis", "p1", ...DB)).toHaveProperty("fehler");
    expect(lesen("--praxis", "p1", "--module", "termine", "--bestaetigen", "X", "--wer", "Erika", "--ausfuehren", ...DB)).toEqual({ fehler: "--bestaetigen gilt nur zusammen mit --echte-daten-ab." });
  });

  it("vollständige Aufrufe", () => {
    expect(ok(lesen("--praxis", "p1", "--module", "termine,rechnungen", "--wer", "Erika  Team", "--ausfuehren", ...DB))).toEqual({
      praxisId: "p1", aktion: { art: "module", module: ["termine", "rechnungen"] }, ausfuehren: true, wer: "Erika Team", bestaetigen: undefined, datenbank: DB[1],
    });
    expect(ok(lesen("--praxis", "p1", "--echte-daten-ab", "2026-12-07", "--wer", "Erika", "--bestaetigen", "Praxis Dr. Erfunden", "--ausfuehren", ...DB)).aktion).toEqual({ art: "echteDaten", ab: "2026-12-07" });
    expect(ok(lesen("--praxis", "p1", "--testdaten-an")).aktion).toEqual({ art: "testdatenAn" });
  });
});

describe("Planen gegen den Stand der Praxis", () => {
  const echt = ok(lesen("--praxis", "praxis_1", "--echte-daten-ab", "2026-12-01", "--wer", "Erika Team", "--bestaetigen", "Praxis Dr. Erfunden", "--ausfuehren", ...DB));

  it("echte Daten: schaltet nurTestdaten aus und setzt den Tag", () => {
    const p = geplant(planen(echt, praxis()));
    expect(p.action).toBe("praxis.testdaten");
    expect(p.data).toEqual({ nurTestdaten: false, echteDatenAb: new Date("2026-12-01T00:00:00.000Z") });
    expect(p.summary).toBe("Echte Daten ab 01.12.2026 · vorher: erfundene Testdaten");
    expect(p.unveraendert).toBe(false);
  });

  it("Demo-Praxen bekommen nie echte Daten", () => {
    expect(planen(echt, praxis({ isDemo: true }))).toEqual({ fehler: expect.stringContaining("Demo-Praxis") });
  });

  it("Bestätigung muss genau den Namen der Praxis treffen", () => {
    expect(planen({ ...echt, bestaetigen: "praxis dr. erfunden" }, praxis())).toEqual({ fehler: expect.stringContaining("--bestaetigen") });
    // Probelauf ohne Namen: nur planen, nichts prüfen, was erst beim Ausführen gilt.
    expect(planen({ ...echt, ausfuehren: false, bestaetigen: undefined }, praxis())).not.toHaveProperty("fehler");
  });

  it("zurück auf Testdaten", () => {
    const a = ok(lesen("--praxis", "praxis_1", "--testdaten-an", "--wer", "Erika", "--ausfuehren", ...DB));
    const p = geplant(planen(a, praxis({ nurTestdaten: false, echteDatenAb: new Date("2026-12-01T00:00:00Z") })));
    expect(p.data).toEqual({ nurTestdaten: true, echteDatenAb: null });
    expect(p.summary).toBe("Zurück auf erfundene Testdaten · vorher: echte Daten ab 01.12.2026");
    expect(geplant(planen(a, praxis())).unveraendert).toBe(true);
  });

  it("Module: Zusammenfassung mit vorher und nachher, Hinweis bei Rechnungen", () => {
    const a = ok(lesen("--praxis", "praxis_1", "--module", "termine,rechnungen", "--wer", "Erika", "--ausfuehren", ...DB));
    const p = geplant(planen(a, praxis()));
    expect(p.action).toBe("praxis.module");
    expect(p.data).toEqual({ zusatzmodule: ["termine", "rechnungen"] });
    expect(p.summary).toBe("an: termine, rechnungen · vorher: keine");
    expect(p.hinweise).toEqual([RECHNUNGEN_HINWEIS]);
    expect(RECHNUNGEN_HINWEIS).toBe("Nur für reine Privatpraxen (Ideen-Check 5.1). Bitte im Pilotvertrag festhalten.");
    expect(planText(p)).toContain(RECHNUNGEN_HINWEIS);

    const ohne = geplant(planen(ok(lesen("--praxis", "praxis_1", "--module", "termine")), praxis({ zusatzmodule: ["rechnungen"] })));
    expect(ohne.hinweise).toEqual([]);
    expect(ohne.summary).toBe("an: termine · vorher: rechnungen");
    expect(geplant(planen(ok(lesen("--praxis", "praxis_1", "--module", "termine")), praxis({ zusatzmodule: ["termine"] }))).unveraendert).toBe(true);
  });

  it("Protokolleintrag: Sorrida-Team mit Name, ohne Konto, Vorgangsart bekannt", () => {
    const a = ok(lesen("--praxis", "praxis_1", "--module", "termine", "--wer", "Erika Team", "--ausfuehren", ...DB));
    const e = protokollEintrag("praxis_1", a.wer!, geplant(planen(a, praxis())));
    expect(e).toEqual({ practiceId: "praxis_1", userId: null, userName: "Sorrida-Team: Erika Team", action: "praxis.module", entityType: "Praxis", entityId: "praxis_1", summary: "an: termine · vorher: keine" });
    expect(AUDIT_ACTIONS["praxis.module"]).toBe("Zusatzmodule ein- oder ausgeschaltet (Sorrida-Team)");
    expect(AUDIT_ACTIONS["praxis.testdaten"]).toBe("Freigabe für echte Patientendaten geändert (Sorrida-Team)");
    expect(auditSummary(e.action, e.summary)).toBe("Zusatzmodule ein- oder ausgeschaltet (Sorrida-Team) · an: termine · vorher: keine");
  });

  it("Zusammenfassungen enthalten keine Patientendaten: nur Modulschlüssel, Daten und feste Wörter", () => {
    const stand = praxis({ zusatzmodule: ["termine"], nurTestdaten: false, echteDatenAb: new Date("2026-11-02T00:00:00Z") });
    const aufrufe = [
      lesen("--praxis", "praxis_1", "--module", ALLE_ZUSATZMODULE.join(",")),
      lesen("--praxis", "praxis_1", "--module", "keine"),
      lesen("--praxis", "praxis_1", "--testdaten-an"),
      lesen("--praxis", "praxis_1", "--echte-daten-ab", "2026-12-01"),
    ];
    const erlaubt = new Set(["an", "vorher", "keine", "Echte", "echte", "Daten", "ab", "Zurück", "auf", "erfundene", "Testdaten", ...ALLE_ZUSATZMODULE]);
    for (const r of aufrufe) {
      const s = geplant(planen(ok(r), stand)).summary;
      const woerter = s.split(/[\s,·:]+/).filter((w) => w && !/^\d{2}\.\d{2}\.\d{4}$/.test(w));
      expect(woerter.filter((w) => !erlaubt.has(w)), s).toEqual([]);
      // Der Name der Praxis gehört nicht in die Zusammenfassung (er steht ohnehin am Eintrag der Praxis).
      expect(s).not.toContain(stand.name);
    }
  });
});

describe("Ausgaben", () => {
  it("Stand zeigt Name, Kennung und Schalter, die Datenbank ohne Zugangsdaten", () => {
    const ziel = datenbankZiel("postgresql://nutzer:geheim@db.example.org:5432/app?sslmode=require");
    expect(ziel).toBe("db.example.org:5432/app");
    const t = standText({ ziel, praxis: praxis({ zusatzmodule: ["termine", "unbekannt"] }) });
    expect(t).toContain("Praxis:        Praxis Dr. Erfunden");
    expect(t).toContain("Kennung:       praxis_1");
    expect(t).toContain("nur erfundene Testdaten (Pilot)");
    expect(t).toContain("termine (Termine)");
    expect(t).toContain("Unbekannte Einträge (zählen nicht): unbekannt");
    expect(t).not.toContain("geheim");
    expect(t).not.toContain("nutzer");
  });

  it("Probelauf zeigt den fertigen Befehl, mit Bestätigung nur bei echten Daten", () => {
    const ziel = "db.example.org:5432/app";
    const e = probelaufText(ok(lesen("--praxis", "praxis_1", "--echte-daten-ab", "2026-12-01")), praxis({ name: "Praxis O'Erfunden" }), ziel);
    expect(e).toContain("--echte-daten-ab 2026-12-01 --wer NAME --bestaetigen 'Praxis O'\\''Erfunden' --ausfuehren --datenbank 'db.example.org:5432/app'");
    const m = probelaufText(ok(lesen("--praxis", "praxis_1", "--module", "keine")), praxis(), ziel);
    expect(m).toContain("--module keine --wer NAME --ausfuehren");
    expect(m).not.toContain("--bestaetigen");
  });

  it("das Skript schreibt Änderung und Protokoll in einer Transaktion und nutzt die Regeln aus dieser Datei", () => {
    const skript = readFileSync(path.join(process.cwd(), "scripts/praxis-schalter.ts"), "utf8");
    expect(skript).toMatch(/\$transaction/);
    expect(skript).toMatch(/for update/);
    expect(skript).toMatch(/auditLog\.create/);
    expect(skript).toMatch(/S\.planen\(aufruf, jetzt\)/);
    expect(skript).toMatch(/process\.env\.DATABASE_URL/);
    // Keine Werte von Umgebungsvariablen in der Ausgabe
    expect(skript).not.toMatch(/console\.(log|error)\([^)]*\burl\b/);
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
    expect(pkg.scripts["praxis:schalter"]).toBe("tsx scripts/praxis-schalter.ts");
  });
});
