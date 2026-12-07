import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { auditFromSession } from "@/lib/audit";
import { eingangErledigen } from "@/lib/eingang";

const schema = z.object({ vermerk: z.enum(["papier", "pvs"]), gesetzt: z.boolean() });

// Vermerke von Hand am Vorschlag, für jede Rolle der Praxis:
// - "papier": Die schriftliche Vereinbarung liegt auf Papier unterschrieben vor (Sorrida prüft das Papier nicht).
//   Setzen hakt die Meldung „Kosteninformation digital bestätigt“ im Eingang ab.
// - "pvs": Der Eigenanteil ist in der Praxissoftware abgerechnet (zählt für die Abrechnungsprüfung).
export async function POST(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  const { vermerk, gesetzt } = parsed.data;
  const practiceId = session.user.practiceId;

  const vorschlag = await prisma.treatmentProposal.findFirst({ where: { id: params.id, practiceId }, select: { status: true } });
  if (!vorschlag) return NextResponse.json({ error: "Vorschlag nicht gefunden" }, { status: 404 });
  if (vermerk === "papier" && vorschlag.status === "ABGELEHNT") {
    return NextResponse.json({ error: "Ein abgelehnter Vorschlag braucht keine Vereinbarung." }, { status: 409 });
  }
  if (vermerk === "pvs" && vorschlag.status !== "ANGENOMMEN") {
    return NextResponse.json({ error: "Nur angenommene Vorschläge können als abgerechnet vermerkt werden." }, { status: 409 });
  }

  const name = session.user.name ?? "Praxis";
  const jetzt = gesetzt ? new Date() : null;
  const von = gesetzt ? name : null;
  const data = vermerk === "papier" ? { vereinbarungPapierAt: jetzt, vereinbarungPapierVon: von } : { pvsAbgerechnetAt: jetzt, pvsAbgerechnetVon: von };
  // updateMany mit practiceId: fremde Vorschläge bleiben unberührt.
  const r = await prisma.treatmentProposal.updateMany({ where: { id: params.id, practiceId }, data });
  if (r.count === 0) return NextResponse.json({ error: "Vorschlag nicht gefunden" }, { status: 404 });

  if (vermerk === "papier" && gesetzt) await eingangErledigen(practiceId, ["VEREINBARUNG"], params.id, name);
  // Im Protokoll nur Art und Kennung, keine Patientendaten.
  await auditFromSession(session, "vorschlag.vermerk", { entityType: "Vorschlag", entityId: params.id, summary: `${vermerk} ${gesetzt ? "gesetzt" : "zurückgenommen"}` });
  return NextResponse.json({ ok: true, am: jetzt?.toISOString() ?? null, von });
}
