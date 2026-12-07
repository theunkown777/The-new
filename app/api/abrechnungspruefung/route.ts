import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { auditFromSession } from "@/lib/audit";
import { artAusSchluessel } from "@/lib/billingCheck";

const schema = z.object({ schluessel: z.string().min(3).max(200), erledigt: z.boolean() });

// Hinweis der Abrechnungsprüfung abhaken oder wieder öffnen, für jede Rolle der Praxis.
// Der Schlüssel („<art>:<id>…“, lib/billingCheck.ts) muss zu einem Termin, Vorschlag oder Bericht dieser Praxis gehören.
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const { schluessel, erledigt } = parsed.data;
  const gelesen = artAusSchluessel(schluessel);
  if (!gelesen) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const { art, teile } = gelesen;
  const practiceId = session.user.practiceId;

  // Zugehörigkeit zur Praxis: immer mit practiceId suchen.
  const gehoert =
    art === "ohne_doku"
      ? await prisma.appointment.findFirst({ where: { id: teile[0], practiceId }, select: { id: true } })
      : art === "ohne_rechnung" || art === "ohne_vereinbarung"
        ? await prisma.treatmentProposal.findFirst({ where: { id: teile[0], practiceId }, select: { id: true } })
        : await prisma.report.findFirst({ where: { id: teile[0], practiceId }, select: { id: true } });
  if (!gehoert) return NextResponse.json({ error: "Hinweis nicht gefunden" }, { status: 404 });

  const von = session.user.name ?? "Praxis";
  if (erledigt) {
    await prisma.pruefungErledigt.upsert({
      where: { practiceId_schluessel: { practiceId, schluessel } },
      create: { practiceId, schluessel, art, erledigtVon: von, erledigtVonId: session.user.id },
      update: {},
    });
  } else {
    await prisma.pruefungErledigt.deleteMany({ where: { practiceId, schluessel } });
  }
  // Im Protokoll nur Art und Kennung, keine Patientendaten.
  await auditFromSession(session, "pruefung.abgehakt", { entityType: "Abrechnungsprüfung", entityId: teile[0], summary: `${art} ${erledigt ? "abgehakt" : "wieder geöffnet"}` });
  return NextResponse.json({ ok: true });
}
