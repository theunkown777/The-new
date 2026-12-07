import { beforeEach, describe, expect, it, vi } from "vitest";

// Abhaken in der Abrechnungsprüfung (POST /api/abrechnungspruefung) und Abrechnungsweg der Praxis
// (GET/PUT /api/praxis/abrechnungsweg) mit nachgestellter Datenbank: nur eigene Termine, Vorschläge und Berichte,
// Name und Zeit beim Abhaken, Abrechnungsweg nur durch die Praxisleitung.
let sitzung: { user: { id: string; name: string | null; practiceId: string; role: string } } | null;
const eigen = { termin: "t1", vorschlag: "v1", bericht: "r1" };
const praxisVon: Record<string, string> = { t1: "praxis-a", v1: "praxis-a", r1: "praxis-a", t2: "praxis-b", v2: "praxis-b", r2: "praxis-b" };
const upserts: { where: unknown; create: Record<string, unknown> }[] = [];
const loeschungen: unknown[] = [];
const praxisUpdates: unknown[] = [];
const protokoll: unknown[][] = [];
let ueberPvs = true;

// Je Modell nur die eigenen Kennungen (t = Termin, v = Vorschlag, r = Bericht).
const finde = (anfang: string) => async ({ where }: { where: { id: string; practiceId: string } }) =>
  where.id.startsWith(anfang) && praxisVon[where.id] === where.practiceId ? { id: where.id } : null;

vi.mock("next-auth", () => ({ getServerSession: async () => sitzung }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/audit", () => ({ auditFromSession: async (...a: unknown[]) => { protokoll.push(a); }, audit: async () => {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    appointment: { findFirst: finde("t") },
    treatmentProposal: { findFirst: finde("v") },
    report: { findFirst: finde("r") },
    pruefungErledigt: {
      upsert: async (a: { where: unknown; create: Record<string, unknown> }) => { upserts.push(a); return a.create; },
      deleteMany: async (a: unknown) => { loeschungen.push(a); return { count: 1 }; },
    },
    practice: {
      findUnique: async () => ({ abrechnungUeberPvs: ueberPvs }),
      update: async (a: { data: { abrechnungUeberPvs: boolean } }) => { praxisUpdates.push(a); ueberPvs = a.data.abrechnungUeberPvs; return {}; },
    },
  },
}));

const abhaken = async (body: unknown) =>
  (await import("@/app/api/abrechnungspruefung/route")).POST(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }));
const weg = async () => import("@/app/api/praxis/abrechnungsweg/route");

beforeEach(() => {
  sitzung = { user: { id: "u1", name: "Maria Beispiel", practiceId: "praxis-a", role: "admin" } };
  upserts.length = 0;
  loeschungen.length = 0;
  praxisUpdates.length = 0;
  protokoll.length = 0;
  ueberPvs = true;
});

describe("Hinweis abhaken", () => {
  it("ohne Anmeldung: 401", async () => {
    sitzung = null;
    expect((await abhaken({ schluessel: "ohne_rechnung:v1", erledigt: true })).status).toBe(401);
  });

  it("unbekannte Art oder kaputter Schlüssel: 400", async () => {
    for (const schluessel of ["unbekannt:v1", "ohne_rechnung", "faktor:r1", "x".repeat(201)]) {
      expect((await abhaken({ schluessel, erledigt: true })).status, schluessel).toBe(400);
    }
    expect((await abhaken({ schluessel: "ohne_rechnung:v1" })).status).toBe(400);
    expect(upserts).toHaveLength(0);
  });

  it("fremder Termin, Vorschlag oder Bericht: 404, nichts gespeichert", async () => {
    for (const schluessel of ["ohne_doku:t2", "ohne_rechnung:v2", "ohne_vereinbarung:v2", "faktor:r2:k", "ausschluss:r2:a:b", "frequenz:r2:k"]) {
      const res = await abhaken({ schluessel, erledigt: true });
      expect(res.status, schluessel).toBe(404);
      expect((await res.json()).error).toBe("Hinweis nicht gefunden");
    }
    // Ein Bericht-Schlüssel mit eigener Vorschlags-ID zählt nicht: gesucht wird der Bericht.
    expect((await abhaken({ schluessel: `faktor:${eigen.vorschlag}:k`, erledigt: true })).status).toBe(404);
    expect(upserts).toHaveLength(0);
    expect(loeschungen).toHaveLength(0);
  });

  it("abhaken speichert Art, Name und Konto je Praxis und Schlüssel", async () => {
    const res = await abhaken({ schluessel: `ohne_vereinbarung:${eigen.vorschlag}`, erledigt: true });
    expect(res.status).toBe(200);
    expect(upserts).toHaveLength(1);
    expect(upserts[0].where).toEqual({ practiceId_schluessel: { practiceId: "praxis-a", schluessel: "ohne_vereinbarung:v1" } });
    expect(upserts[0].create).toEqual({ practiceId: "praxis-a", schluessel: "ohne_vereinbarung:v1", art: "ohne_vereinbarung", erledigtVon: "Maria Beispiel", erledigtVonId: "u1" });
    expect(protokoll).toHaveLength(1);
    expect(protokoll[0][1]).toBe("pruefung.abgehakt");
    // Im Protokoll keine Patientendaten, nur Art und Kennung.
    expect(JSON.stringify(protokoll[0][2])).not.toContain("Maria");
  });

  it("ohne Namen im Konto steht „Praxis“", async () => {
    sitzung = { user: { id: "u2", name: null, practiceId: "praxis-a", role: "mitarbeiter" } };
    expect((await abhaken({ schluessel: `ohne_doku:${eigen.termin}`, erledigt: true })).status).toBe(200);
    expect(upserts[0].create.erledigtVon).toBe("Praxis");
  });

  it("wieder öffnen löscht nur in der eigenen Praxis", async () => {
    const res = await abhaken({ schluessel: `frequenz:${eigen.bericht}:k`, erledigt: false });
    expect(res.status).toBe(200);
    expect(loeschungen).toEqual([{ where: { practiceId: "praxis-a", schluessel: "frequenz:r1:k" } }]);
    expect(upserts).toHaveLength(0);
  });
});

describe("Abrechnungsweg der Praxis", () => {
  it("lesen darf jedes Teammitglied", async () => {
    sitzung = { user: { id: "u2", name: "Team", practiceId: "praxis-a", role: "mitarbeiter" } };
    ueberPvs = false;
    const res = await (await weg()).GET();
    expect(await res.json()).toEqual({ ueberPvs: false });
  });

  it("ändern nur die Praxisleitung", async () => {
    sitzung = { user: { id: "u2", name: "Team", practiceId: "praxis-a", role: "mitarbeiter" } };
    const res = await (await weg()).PUT(new Request("http://localhost/api", { method: "PUT", body: JSON.stringify({ ueberPvs: false }) }));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe("Nur die Praxisleitung kann das ändern.");
    expect(praxisUpdates).toHaveLength(0);
  });

  it("Praxisleitung schaltet um, mit Eintrag im Protokoll", async () => {
    const res = await (await weg()).PUT(new Request("http://localhost/api", { method: "PUT", body: JSON.stringify({ ueberPvs: false }) }));
    expect(res.status).toBe(200);
    expect(praxisUpdates).toEqual([{ where: { id: "praxis-a" }, data: { abrechnungUeberPvs: false } }]);
    expect(protokoll[0][1]).toBe("praxis.abrechnungsweg");
    expect((await (await weg()).PUT(new Request("http://localhost/api", { method: "PUT", body: JSON.stringify({ ueberPvs: "ja" }) }))).status).toBe(400);
  });
});
