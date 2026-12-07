import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { modulFehlt } from "@/lib/moduleServer";

// Vorsorge-Erinnerung als gesendet vermerken.
export async function POST(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const modulAus = await modulFehlt(session.user.practiceId, "vorsorge");
  if (modulAus) return modulAus;
  const res = await prisma.patient.updateMany({ where: { id: params.id, practiceId: session.user.practiceId }, data: { recallSentAt: new Date() } });
  if (res.count === 0) return NextResponse.json({ error: "Patient nicht gefunden" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
