import { nurMitModul } from "@/lib/moduleServer";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { praxisManager, themaAusAdresse } from "@/lib/praxisManager";
import { loadRecallDue } from "@/lib/recallLoad";
import { canSeeAnalytics } from "@/lib/permissions";
import { PraxisManager } from "@/components/PraxisManager";
import { loadTermineHeute } from "@/lib/termineLoad";
import { standortRechtVon } from "@/lib/standortRechte";
import { loadBillingCheckMitErledigt } from "@/lib/billingCheckLoad";

export const dynamic = "force-dynamic";
export const metadata = { title: "Praxismanager" };

export default async function PraxisManagerPage(props: { searchParams: Promise<{ thema?: string }> }) {
  await nurMitModul("praxismanager");
  const thema = themaAusAdresse((await props.searchParams).thema);
  const session = await getServerSession(authOptions);
  const practiceId = session!.user.practiceId;
  const now = new Date();
  const seit = new Date(now.getTime() - 400 * 864e5);
  const [invoices, reports, proposals, anamnesis, recall, analyse, termine, pruefung] = await Promise.all([
    prisma.invoice.findMany({
      where: { practiceId, OR: [{ status: { in: ["OFFEN", "GEMELDET"] } }, { paidAt: { gte: seit } }] },
      select: { id: true, status: true, dueDate: true, amountCent: true, paidAt: true, reminderLevel: true, remindedAt: true },
    }),
    prisma.report.findMany({ where: { practiceId, status: "ENTWURF" }, select: { id: true, status: true, createdAt: true } }),
    prisma.treatmentProposal.findMany({
      where: { practiceId, createdAt: { gte: seit } },
      select: { id: true, status: true, createdAt: true, patientViewedAt: true, eigenanteilCent: true },
    }),
    prisma.anamnesisForm.findMany({ where: { patient: { practiceId }, submittedAt: null }, select: { createdAt: true, submittedAt: true, expiresAt: true } }),
    loadRecallDue(practiceId, now),
    canSeeAnalytics(session!.user.id),
    loadTermineHeute(practiceId, now, await standortRechtVon(session!.user.id, practiceId)),
    loadBillingCheckMitErledigt(practiceId, now),
  ]);
  const antworten = praxisManager({
    now,
    invoices,
    reports,
    proposals,
    anamnesis,
    recallDue: recall.due.length,
    recallNeverReminded: recall.due.filter((d) => !d.p.recallSentAt).length,
    termine,
    pruefung: {
      hinweise: pruefung.offen.length,
      // Nur „angenommen, nicht abgerechnet“ zählt als Betrag.
      ohneRechnungCent: pruefung.offen.filter((b) => b.art === "ohne_rechnung").reduce((a, b) => a + (b.betragCent ?? 0), 0),
      ohneDoku: pruefung.offen.filter((b) => b.art === "ohne_doku").length,
      ohneVereinbarung: pruefung.offen.filter((b) => b.art === "ohne_vereinbarung").length,
      ueberPvs: pruefung.ueberPvs,
    },
  }).filter((a) => analyse || a.thema !== "umsatz");

  return (
    <div className="mx-auto max-w-3xl space-y-6" data-testid="praxismanager">
      <div>
        <h1 className="font-display text-3xl text-slate-900">Praxismanager</h1>
        <p className="mt-1 text-sm text-slate-600">
          Antworten auf die täglichen Fragen, direkt aus Ihren Daten in Sorrida. Der Praxismanager rechnet nach festen Regeln, nutzt keine KI und
          führt nichts selbst aus: Jeder Vorschlag führt auf die Seite, auf der Sie prüfen und entscheiden.
        </p>
      </div>
      {/* key: Ein neues Thema in der Adresse (Frag Sorrida, „Zeig mir wo“) wählt es neu vor. */}
      <PraxisManager key={thema ?? "alle"} antworten={antworten} start={thema} />
    </div>
  );
}
