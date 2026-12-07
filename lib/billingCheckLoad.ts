import { prisma } from "@/lib/prisma";
import { billingCheck, erledigtTrennen } from "@/lib/billingCheck";
import { vereinbarungNoetig } from "@/lib/vereinbarung";
import { isDental } from "@/lib/specialties";

/**
 * „Termin ohne Dokumentation“ prüft Sorrida nur dort, wo es die Dokumentation führt (Zahnmedizin mit Berichten).
 * Arztpraxen und die übrigen Fächer dokumentieren in ihrer Praxissoftware; dort gibt es diese Prüfung und ihre Zahl nicht.
 */
export function terminDokuGeprueft(fach: string | null | undefined): boolean {
  return isDental(fach);
}

const TAG = 864e5;
/** Zeitraum der Prüfung: gut zwölf Monate. */
const seitVon = (now: Date) => new Date(now.getTime() - 400 * TAG);

/**
 * Lädt die Daten der letzten zwölf Monate, prüft sie und trennt abgehakte Hinweise ab.
 * Ein angenommener Vorschlag gilt als abgerechnet, wenn es eine Rechnung in Sorrida gibt oder den Haken
 * „In der Praxissoftware abgerechnet“.
 */
export async function loadBillingCheckMitErledigt(practiceId: string, now = new Date()) {
  const seit = seitVon(now);
  const [appointments, reports, proposals, invoices, catalog, practice, abgehakt] = await Promise.all([
    prisma.appointment.findMany({ where: { practiceId, start: { gte: seit, lt: now } }, select: { id: true, patientId: true, start: true, status: true, reason: true } }),
    prisma.report.findMany({
      where: { practiceId, createdAt: { gte: seit } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, patientId: true, createdAt: true, treatmentDate: true, serviceEntries: { select: { catalogItemId: true, performed: true, faktor: true, begruendung: true, quantity: true } } },
    }),
    // Angenommene Vorschläge und solche, deren Kosteninformation digital bestätigt ist (für „Vereinbarung nicht vermerkt“).
    prisma.treatmentProposal.findMany({
      where: { practiceId, status: { not: "ABGELEHNT" }, OR: [{ status: "ANGENOMMEN", updatedAt: { gte: seit } }, { agreedAt: { gte: seit } }] },
      select: {
        id: true,
        patientId: true,
        status: true,
        eigenanteilCent: true,
        updatedAt: true,
        agreedAt: true,
        baseTotalCent: true,
        planTotalCent: true,
        pvsAbgerechnetAt: true,
        vereinbarungPapierAt: true,
      },
    }),
    prisma.invoice.findMany({ where: { practiceId, proposalId: { not: null }, status: { not: "STORNIERT" } }, select: { proposalId: true } }),
    prisma.serviceCatalogItem.findMany({
      where: { OR: [{ practiceId: null }, { practiceId }] },
      select: { id: true, code: true, title: true, faktorMin: true, faktorMax: true, regelhoechstfaktor: true, begruendungspflichtAbFaktor: true, ausschlussMit: true, frequenzlimitAnzahl: true, frequenzlimitZeitraumTage: true },
    }),
    prisma.practice.findUnique({ where: { id: practiceId }, select: { specialty: true, abrechnungUeberPvs: true } }),
    prisma.pruefungErledigt.findMany({ where: { practiceId, erledigtAt: { gte: seit } }, select: { schluessel: true, erledigtAt: true, erledigtVon: true } }),
  ]);
  if (!terminDokuGeprueft(practice?.specialty)) appointments.length = 0;
  const ueberPvs = practice?.abrechnungUeberPvs ?? true;
  const ids = new Set([...appointments.map((a) => a.patientId), ...reports.map((r) => r.patientId), ...proposals.map((p) => p.patientId)]);
  const patients = await prisma.patient.findMany({ where: { practiceId, id: { in: [...ids] } }, select: { id: true, firstName: true, lastName: true } });
  const inRechnung = new Set(invoices.map((i) => i.proposalId));
  const befunde = billingCheck({
    now,
    appointments,
    reports: reports.map((r) => ({ ...r, entries: r.serviceEntries })),
    proposals: proposals.map((p) => ({
      id: p.id,
      patientId: p.patientId,
      status: p.status,
      eigenanteilCent: p.eigenanteilCent,
      updatedAt: p.updatedAt,
      agreedAt: p.agreedAt,
      baseTotalCent: p.baseTotalCent,
      planTotalCent: p.planTotalCent,
      invoiced: inRechnung.has(p.id) || !!p.pvsAbgerechnetAt,
      vereinbarungVermerkt: !!p.vereinbarungPapierAt,
    })),
    catalog: new Map(catalog.map((c) => [c.id, c])),
    patientName: new Map(patients.map((p) => [p.id, `${p.firstName} ${p.lastName}`])),
    ueberPvs,
  });
  const { offen, erledigt } = erledigtTrennen(befunde, new Map(abgehakt.map((e) => [e.schluessel, { am: e.erledigtAt, von: e.erledigtVon }])));
  return { offen, erledigt, ueberPvs };
}

/** Nur die offenen Hinweise der letzten zwölf Monate (abgehakte zählen nicht). */
export async function loadBillingCheck(practiceId: string, now = new Date()) {
  return (await loadBillingCheckMitErledigt(practiceId, now)).offen;
}

/** Anzahl der offenen Hinweise „Vereinbarung auf Papier nicht vermerkt“ (für die Übersicht). */
export async function zahlOhneVereinbarung(practiceId: string, now = new Date()): Promise<number> {
  const seit = seitVon(now);
  const [proposals, abgehakt] = await Promise.all([
    prisma.treatmentProposal.findMany({
      where: { practiceId, status: { not: "ABGELEHNT" }, vereinbarungPapierAt: null, OR: [{ status: "ANGENOMMEN", updatedAt: { gte: seit } }, { agreedAt: { gte: seit } }] },
      select: { id: true, status: true, baseTotalCent: true, planTotalCent: true },
    }),
    prisma.pruefungErledigt.findMany({ where: { practiceId, art: "ohne_vereinbarung", erledigtAt: { gte: seit } }, select: { schluessel: true } }),
  ]);
  const zu = new Set(abgehakt.map((e) => e.schluessel));
  return proposals.filter((p) => vereinbarungNoetig(p) && !zu.has(`ohne_vereinbarung:${p.id}`)).length;
}
