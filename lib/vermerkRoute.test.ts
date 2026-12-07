import { beforeEach, describe, expect, it, vi } from "vitest";

// Vermerk am Vorschlag (POST /api/proposals/<id>/vermerk) mit nachgestellter Datenbank:
// nur eigene Vorschläge, Papier-Vermerk hakt den Eingang ab, abgelehnte Vorschläge brauchen keine Vereinbarung.
let sitzung: { user: { id: string; name: string; practiceId: string } } | null;
let vorschlag: { id: string; practiceId: string; status: string } | null;
let geschrieben: { where: Record<string, unknown>; data: Record<string, unknown> } | null;
const erledigt: unknown[][] = [];
const protokoll: unknown[] = [];

vi.mock("next-auth", () => ({ getServerSession: async () => sitzung }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/audit", () => ({ auditFromSession: async (...a: unknown[]) => { protokoll.push(a); }, audit: async () => {} }));
vi.mock("@/lib/eingang", () => ({ eingangErledigen: async (...a: unknown[]) => { erledigt.push(a); } }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    treatmentProposal: {
      findFirst: async ({ where }: { where: { id: string; practiceId: string } }) =>
        vorschlag && vorschlag.id === where.id && vorschlag.practiceId === where.practiceId ? { status: vorschlag.status } : null,
      updateMany: async (args: { where: { id: string; practiceId: string }; data: Record<string, unknown> }) => {
        const treffer = vorschlag && vorschlag.id === args.where.id && vorschlag.practiceId === args.where.practiceId;
        if (treffer) geschrieben = args;
        return { count: treffer ? 1 : 0 };
      },
    },
  },
}));

const senden = async (body: unknown, id = "v1") =>
  (await import("@/app/api/proposals/[id]/vermerk/route")).POST(
    new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }),
    { params: Promise.resolve({ id }) },
  );

beforeEach(() => {
  sitzung = { user: { id: "u1", name: "Praxisteam Test", practiceId: "praxis-a" } };
  vorschlag = { id: "v1", practiceId: "praxis-a", status: "BESPROCHEN" };
  geschrieben = null;
  erledigt.length = 0;
  protokoll.length = 0;
});

describe("Vermerk am Vorschlag", () => {
  it("ohne Anmeldung: 401", async () => {
    sitzung = null;
    expect((await senden({ vermerk: "papier", gesetzt: true })).status).toBe(401);
  });

  it("ungültige Eingabe: 400", async () => {
    expect((await senden({ vermerk: "unterschrift", gesetzt: true })).status).toBe(400);
  });

  it("fremder Vorschlag: 404, nichts geschrieben", async () => {
    vorschlag = { id: "v1", practiceId: "praxis-b", status: "BESPROCHEN" };
    expect((await senden({ vermerk: "papier", gesetzt: true })).status).toBe(404);
    expect(geschrieben).toBeNull();
  });

  it("Papier setzen: speichert Zeit und Name, hakt den Eingang ab, schreibt ins Protokoll", async () => {
    const res = await senden({ vermerk: "papier", gesetzt: true });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.von).toBe("Praxisteam Test");
    expect(geschrieben?.where).toEqual({ id: "v1", practiceId: "praxis-a" });
    expect(geschrieben?.data.vereinbarungPapierAt).toBeInstanceOf(Date);
    expect(geschrieben?.data.vereinbarungPapierVon).toBe("Praxisteam Test");
    expect(erledigt).toEqual([["praxis-a", ["VEREINBARUNG"], "v1", "Praxisteam Test"]]);
    expect(protokoll).toHaveLength(1);
    expect(JSON.stringify(protokoll[0])).toContain("vorschlag.vermerk");
  });

  it("Papier zurücknehmen: setzt Felder auf null, Eingang bleibt unberührt", async () => {
    const res = await senden({ vermerk: "papier", gesetzt: false });
    expect(res.status).toBe(200);
    expect(geschrieben?.data).toEqual({ vereinbarungPapierAt: null, vereinbarungPapierVon: null });
    expect(erledigt).toHaveLength(0);
  });

  it("abgelehnter Vorschlag braucht keine Vereinbarung: 409", async () => {
    vorschlag = { id: "v1", practiceId: "praxis-a", status: "ABGELEHNT" };
    expect((await senden({ vermerk: "papier", gesetzt: true })).status).toBe(409);
    expect(geschrieben).toBeNull();
  });

  it("abgerechnet nur bei angenommenen Vorschlägen", async () => {
    expect((await senden({ vermerk: "pvs", gesetzt: true })).status).toBe(409);
    vorschlag = { id: "v1", practiceId: "praxis-a", status: "ANGENOMMEN" };
    const res = await senden({ vermerk: "pvs", gesetzt: true });
    expect(res.status).toBe(200);
    expect(geschrieben?.data.pvsAbgerechnetVon).toBe("Praxisteam Test");
    expect(erledigt).toHaveLength(0);
  });
});
