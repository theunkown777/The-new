import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProposalsPage from "@/app/(app)/proposals/page";
import { createDemoPractice } from "@/lib/demo";
import { betraegeText } from "@/lib/proposalLabels";
import { formatEuro } from "@/lib/proposals";

// Vorschlagsliste der Praxis (/proposals): Keine Zeile zeigt einen „Plan“ von 0 € oder einen, der kleiner ist als der
// Eigenanteil.
// Die Demo-Praxis entsteht mit dem echten Code (lib/demo.ts) und die Seite wird echt gerendert. Nur die Datenbank ist
// nachgestellt: Sie merkt sich, was die Demo anlegt, und gibt es der Seite zurück.

type Zeile = Record<string, unknown> & { id: string };
type Vorschlag = Zeile & { planTotalCent: number; eigenanteilCent: number };
const db = vi.hoisted(() => ({ tabellen: {} as Record<string, Zeile[]> }));

vi.mock("next-auth", () => ({ getServerSession: async () => ({ user: { practiceId: "practice1" } }) }));
vi.mock("@/lib/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({
  prisma: new Proxy({}, {
    get: (_, modell: string) => {
      const zeilen = (db.tabellen[modell] ??= []);
      const anlegen = (data: Record<string, unknown>) => {
        const zeile = { id: `${modell}${zeilen.length + 1}`, ...data };
        zeilen.push(zeile);
        return zeile;
      };
      return {
        create: async ({ data }: { data: Record<string, unknown> & { users?: { create: unknown[] } } }) => anlegen(data.users ? { ...data, users: data.users.create } : data),
        createMany: async ({ data }: { data: Record<string, unknown>[] }) => ({ count: data.map(anlegen).length }),
        createManyAndReturn: async ({ data }: { data: Record<string, unknown>[] }) => data.map(anlegen),
        updateMany: async () => ({ count: 0 }),
        findFirst: async () => zeilen[0] ?? null,
        findUnique: async () => zeilen[0] ?? null,
        findMany: async () => (modell === "treatmentProposal" ? zeilen.map((z) => ({ ...z, patient: db.tabellen.patient.find((p) => p.id === z.patientId) })) : zeilen),
      };
    },
  }),
}));

beforeEach(() => {
  db.tabellen = {};
});

/** Neue Demo-Praxis des Fachs: ihre gespeicherten Vorschläge und je Vorschlag der Text der Zeile nach dem Datum. */
async function demoListe(fach: string) {
  await createDemoPractice(new Date("2026-12-30T09:00:00Z"), fach);
  const html = renderToStaticMarkup(await ProposalsPage());
  const zeilen = [...html.matchAll(/>\d{1,2}\.\d{1,2}\.\d{4} · ([^<]+)<\/p>/g)].map((m) => m[1]);
  const vorschlaege = db.tabellen.treatmentProposal as Vorschlag[];
  expect(zeilen).toHaveLength(vorschlaege.length);
  return { zeilen, vorschlaege };
}

/** Die Beträge, wie sie dastehen; plan ist null, wenn die Zeile keinen Plan nennt. */
function gezeigt(zeile: string): { plan: number | null; eigen: number } {
  const m = /^(?:Plan ([\d.]+) € · )?Eigenanteil ([\d.]+) €$/.exec(zeile);
  if (!m) throw new Error(`Unerwartete Zeile: ${zeile}`);
  const euro = (s: string) => Number(s.replaceAll(".", ""));
  return { plan: m[1] ? euro(m[1]) : null, eigen: euro(m[2]) };
}

describe("Vorschlagsliste: kein Plan von 0 € und keiner unter dem Eigenanteil", () => {
  it.each(["podo", "physio", "zahn"])("Demo %s: Jeder gezeigte Plan ist mehr als 0 € und mindestens so hoch wie der Eigenanteil", async (fach) => {
    const { zeilen } = await demoListe(fach);
    const falsch = zeilen.filter((z) => {
      const { plan, eigen } = gezeigt(z);
      return plan !== null && (plan === 0 || plan < eigen);
    });
    expect(falsch).toEqual([]);
  });

  it("Demo Podologie: Liegt der gespeicherte Plan unter dem Eigenanteil, steht dort nur der Eigenanteil", async () => {
    const { zeilen, vorschlaege } = await demoListe("podo");
    const betroffen = vorschlaege.flatMap((v, i) => (v.planTotalCent < v.eigenanteilCent ? [{ text: zeilen[i], eigen: v.eigenanteilCent }] : []));
    // Martina Weber hat in jeder Podologie-Demo die Therapie auf Verordnung; ohne solche Zeile prüfte der Test nichts
    expect(betroffen.length).toBeGreaterThan(0);
    for (const b of betroffen) expect(b.text).toBe(`Eigenanteil ${formatEuro(b.eigen / 100)}`);
  });

  it("Demo Zahn: Jede Zeile nennt wie bisher Plan und Eigenanteil", async () => {
    const { zeilen, vorschlaege } = await demoListe("zahn");
    expect(zeilen).toEqual(vorschlaege.map((v) => `Plan ${formatEuro(v.planTotalCent / 100)} · Eigenanteil ${formatEuro(v.eigenanteilCent / 100)}`));
  });

  it.each([
    [0, 0, "Eigenanteil 0 €"],
    [0, 3400, "Eigenanteil 34 €"],
    [2600, 3660, "Eigenanteil 37 €"],
    [3499, 3500, "Eigenanteil 35 €"],
    [3500, 3500, "Plan 35 € · Eigenanteil 35 €"],
    [12000, 0, "Plan 120 € · Eigenanteil 0 €"],
    [245000, 195000, "Plan 2.450 € · Eigenanteil 1.950 €"],
  ])("Plan %i Cent, Eigenanteil %i Cent: „%s“", (planTotalCent, eigenanteilCent, text) => {
    expect(betraegeText({ planTotalCent, eigenanteilCent })).toBe(text);
  });
});
