import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildAgreementPdf } from "@/lib/pdf";
import { pdfDateiname } from "@/lib/pdfDatei";
import { agreementContext } from "@/lib/agreementContext";
import { pruefVermerk } from "@/lib/portalPruefung";
import { istOhneAkte } from "@/lib/ohneAkte";

// Blatt „Kosteninformation“ zum Unterschreiben auf Papier (schriftliche Vereinbarung) und zum Gegenzeichnen.
// Geht bei jedem Vorschlag außer ABGELEHNT, auch ohne digitale Bestätigung des Patienten. Liegt sie vor, steht sie
// mit dem gespeicherten Erklärungstext auf dem Blatt; sonst kommt der Text aus der aktuellen Wahl.
// ?ansehen=1 (Druckknopf, components/VereinbarungDruckenLink.tsx): Der Browser zeigt das Blatt in einem neuen Tab
// an, dort druckt die Praxis direkt. Ohne Parameter bleibt es ein Download.
export async function GET(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const ansehen = new URL(req.url).searchParams.get("ansehen") === "1";
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const p = await prisma.treatmentProposal.findFirst({
    where: { id: params.id, practiceId: session.user.practiceId, status: { not: "ABGELEHNT" } },
    include: { patient: true, practice: { select: { name: true, proposalPrices: true, specialty: true } } },
  });
  if (!p) return NextResponse.json({ error: "Vorschlag nicht gefunden" }, { status: 404 });
  const ctx = agreementContext(p);
  const text = (p.agreedAt ? p.agreedText : null) ?? ctx?.text;
  if (!text) return NextResponse.json({ error: "Die gespeicherten Befunddaten sind ungültig." }, { status: 422 });
  const png = p.agreedSignature?.startsWith("data:image/png;base64,") ? Buffer.from(p.agreedSignature.split(",")[1], "base64") : null;
  const pdf = await buildAgreementPdf({
    practiceName: p.practice.name,
    patientName: istOhneAkte(p.patient) ? `Kürzel ${p.patient.lastName} (ohne Akte)` : `${p.patient.firstName} ${p.patient.lastName}`,
    patientBirthDate: p.patient.birthDate ? p.patient.birthDate.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }) : null,
    proposalDate: p.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }),
    text,
    kasse: ctx?.kasse ?? 0,
    eigen: ctx?.eigen ?? 0,
    privat: ctx?.privat ?? false,
    signedAt: p.agreedAt ? p.agreedAt.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" }) : null,
    signedName: p.agreedAt ? (p.agreedName ?? "") : null,
    signaturePng: png,
    pruefung: p.agreedAt ? pruefVermerk(p.agreedGeprueftAt) : null,
    fach: p.practice.specialty,
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${ansehen ? "inline" : "attachment"}; filename="${pdfDateiname("einverstaendnis", p.id)}"`, "Cache-Control": "no-store" },
  });
}
