import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { auditFromSession } from "@/lib/audit";

// Abrechnungsweg der Praxis: „Wir rechnen über die Praxissoftware ab“ (Practice.abrechnungUeberPvs).
// Lesen darf jedes Teammitglied, ändern nur die Praxisleitung. Jede Änderung steht im Protokoll.
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const practice = await prisma.practice.findUnique({ where: { id: session.user.practiceId }, select: { abrechnungUeberPvs: true } });
  return NextResponse.json({ ueberPvs: practice?.abrechnungUeberPvs ?? true }, { headers: { "Cache-Control": "no-store" } });
}

const schema = z.object({ ueberPvs: z.boolean() });

export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  if (session.user.role !== "admin") return NextResponse.json({ error: "Nur die Praxisleitung kann das ändern." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ungültige Eingabe" }, { status: 400 });
  await prisma.practice.update({ where: { id: session.user.practiceId }, data: { abrechnungUeberPvs: parsed.data.ueberPvs } });
  await auditFromSession(session, "praxis.abrechnungsweg", {
    entityType: "Praxis",
    entityId: session.user.practiceId,
    summary: parsed.data.ueberPvs ? "über die Praxissoftware" : "Rechnungen in Sorrida",
  });
  return NextResponse.json({ ok: true, ueberPvs: parsed.data.ueberPvs });
}
