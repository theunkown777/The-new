import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { REPORT_TYPE_LABELS, REPORT_STATUS_LABELS } from "@/lib/reportLabels";
import { PROPOSAL_STATUS_LABELS, formatEuro } from "@/lib/proposals";
import { PROPOSAL_STATUS_BADGE } from "@/lib/proposalLabels";
import { loadAnamnesis } from "@/lib/anamnesisView";
import { AnamnesisPanel } from "@/components/AnamnesisPanel";
import { PatientDatenschutz } from "@/components/PatientDatenschutz";
import { PatientAkte } from "@/components/PatientAkte";
import { PatientKontakt } from "@/components/PatientKontakt";
import { leseVermerk } from "@/lib/kontakt";
import { AkteAnlegen } from "@/components/AkteAnlegen";
import { BefundAuswahl } from "@/components/BefundAuswahl";
import { befundmodell } from "@/lib/befundmodelle";
import { SPECIALTY_LABELS, isDental } from "@/lib/specialties";
import { TerminUeberblick } from "@/components/TerminUeberblick";
import { loadBriefing } from "@/lib/briefingLoad";
import { kiVerfuegbar } from "@/lib/anthropic";
import { BehandlerWahl } from "@/components/BehandlerWahl";
import { ModellWahl } from "@/components/modelle/ModellWahl";
import { MODELL_BEFUNDE } from "@/lib/modelle/markierung";
import { KurzcheckKarte } from "@/components/kurzcheck/KurzcheckKarte";
import { modulAn } from "@/lib/module";
import { standortRechtVon, terminFilter } from "@/lib/standortRechte";
import { fachWoerter } from "@/lib/fachprofile";
import { vorschlagStand } from "@/lib/vorschlagStand";
import { VorschlagStandZeile } from "@/components/VorschlagStandZeile";

export default async function PatientDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);

  const practiceId = session!.user.practiceId;
  const [patient, praxis, team] = await Promise.all([
    prisma.patient.findFirst({
      where: { id: params.id, practiceId },
      include: {
        reports: {
          orderBy: { createdAt: "desc" },
          include: { author: { select: { name: true } } },
        },
        // Nur, was Liste und Stand-Zeile brauchen (lib/vorschlagStand.ts); nicht Befund, Schreiben und Unterschrift.
        proposals: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true, createdAt: true, status: true, eigenanteilCent: true, baseTotalCent: true, planTotalCent: true,
            shareCreatedAt: true, shareTokenHash: true, shareExpiresAt: true, patientViewedAt: true, patientResponse: true,
            agreedAt: true, vereinbarungPapierAt: true, pvsAbgerechnetAt: true,
          },
        },
      },
    }),
    prisma.practice.findUnique({ where: { id: practiceId }, select: { specialty: true, zusatzmodule: true } }),
    prisma.user.findMany({ where: { practiceId }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  if (!patient) notFound();
  // Termine sind ein Zusatzmodul (lib/module.ts): ohne Modul keine Abfrage nach dem nächsten Termin.
  const naechster = !modulAn(praxis, "termine")
    ? null
    : await prisma.appointment.findFirst({
        where: { practiceId, ...terminFilter(await standortRechtVon(session!.user.id, practiceId)), patientId: patient.id, start: { gte: new Date(Date.now() - 2 * 3600e3) }, status: { not: "ABGESAGT" } },
        orderBy: { start: "asc" },
        select: { start: true, reason: true },
      });
  // Fragen vor dem Termin (Portal) sind ein Zusatzmodul (lib/module.ts): ohne Modul keine Karte.
  const mitKurzcheck = modulAn(praxis, "kurzcheck");
  const [anamnesis, briefing, entries, documents, kurzchecks, modellMarken] = await Promise.all([
    loadAnamnesis(practiceId, patient.id),
    loadBriefing(practiceId, patient.id, naechster ? `${naechster.reason}, ${naechster.start.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" })}` : null),
    prisma.patientEntry.findMany({ where: { practiceId, patientId: patient.id }, orderBy: [{ inaktiv: "asc" }, { createdAt: "desc" }] }),
    prisma.patientDocument.findMany({ where: { practiceId, patientId: patient.id }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, mime: true, size: true, createdAt: true, createdBy: true } }),
    !mitKurzcheck ? [] : prisma.kurzcheck.findMany({ where: { practiceId, patientId: patient.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, antworten: true, createdAt: true } }),
    prisma.modellMarkierung.findMany({ where: { practiceId, patientId: patient.id }, select: { modell: true, teil: true, notiz: true, befund: true }, orderBy: { createdAt: "asc" } }),
  ]);
  const de = (d: Date) => d.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" });
  const fach = praxis?.specialty ?? "andere";
  const w = fachWoerter(fach);
  const offenerVorschlag = patient.proposals.map((p) => ({ id: p.id, createdAt: p.createdAt, stand: vorschlagStand(p) })).find((p) => p.stand.offen) ?? null;

  return (
    <div>
      {patient.ohneAkte && <div className="mb-6"><AkteAnlegen patientId={patient.id} kuerzel={patient.lastName} /></div>}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-slate-900">
            {patient.ohneAkte ? `${patient.lastName} (ohne Akte)` : `${patient.firstName} ${patient.lastName}`}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {patient.birthDate
              ? `geb. ${patient.birthDate.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}`
              : "Kein Geburtsdatum hinterlegt"}
            {patient.geschlecht ? ` · ${{ W: "weiblich", M: "männlich", D: "divers" }[patient.geschlecht] ?? ""}` : ""}
            {patient.insuranceName ? ` · ${patient.insuranceName}` : ""}
          </p>
          <div className="mt-2">
            <BehandlerWahl patientId={patient.id} value={patient.behandlerId} team={team} meId={session!.user.id} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/proposals/new?patientId=${patient.id}`} className="btn-secondary">
            Nur Vorschlag
          </Link>
          <Link href={`/reports/new?patientId=${patient.id}`} className="btn-secondary">
            Nur Bericht
          </Link>
          <Link href={`/abschluss/new?patientId=${patient.id}`} className="btn-primary">
            {w.abschluss} abschließen
          </Link>
        </div>
      </div>

      {/* Jüngster offener Vorschlag als kompakte Stand-Zeile (lib/vorschlagStand.ts). */}
      {offenerVorschlag && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5" data-testid="akte-vorschlag-stand">
          <VorschlagStandZeile stand={offenerVorschlag.stand} basis={`/proposals/${offenerVorschlag.id}`} titel={`${w.vorschlag} vom ${de(offenerVorschlag.createdAt)}`} />
          <Link href={offenerVorschlag.stand.naechster ? `/proposals/${offenerVorschlag.id}${offenerVorschlag.stand.naechster.ziel}` : `/proposals/${offenerVorschlag.id}`} className="text-sm font-medium text-brand-700 underline">
            Vorschlag öffnen
          </Link>
        </div>
      )}

      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        {briefing && <TerminUeberblick patientId={patient.id} briefing={briefing} ki={kiVerfuegbar()} />}
        <PatientAkte
          patientId={patient.id}
          isAdmin={session!.user.role === "admin"}
          fach={fach}
          entries={entries.map((e) => ({ id: e.id, art: e.art, text: e.text, code: e.code, datum: e.datum ? de(e.datum) : null, inaktiv: e.inaktiv, createdBy: e.createdBy, createdAt: de(e.createdAt) }))}
          documents={documents.map((d) => ({ ...d, createdAt: de(d.createdAt) }))}
        />
      </div>

      {befundmodell(fach).length > 0 && <div className="mb-8">
        <BefundAuswahl
          patientId={patient.id}
          regionen={befundmodell(fach, { geschlecht: patient.geschlecht })}
          fach={fach}
          fachName={SPECIALTY_LABELS[fach] ?? "Allgemeinmedizin"}
          vorhanden={entries.filter((e) => !e.inaktiv && e.code).map((e) => e.code!)}
        />
      </div>}

      <section className="mb-8" aria-labelledby="am-modell" data-testid="patient-modell">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="am-modell" className="text-sm font-semibold uppercase tracking-wide text-slate-500">Am Modell zeigen</h2>
          <span className="text-xs text-slate-500">Stelle antippen, erklären und für den Link {w.fuerPerson} markieren</span>
        </div>
        <ModellWahl fach={fach} patientId={patient.id} markierungen={modellMarken} befunde={isDental(fach) ? MODELL_BEFUNDE : undefined} geschlecht={patient.geschlecht === "M" ? "M" : patient.geschlecht === "W" ? "W" : null} />
      </section>

      <div className="mb-8 scroll-mt-24" id="kontakt">
        <PatientKontakt praxisName={session!.user.practiceName} patientName={`${patient.firstName} ${patient.lastName}`} nachfassAm={patient.nachfassConsentAt ? de(patient.nachfassConsentAt) : null} vermerk={leseVermerk(patient.einwilligungVermerk)} patientId={patient.id} geburtsdatum={patient.birthDate ? patient.birthDate.toLocaleDateString("en-CA", { timeZone: "Europe/Berlin" }) : null} email={patient.email} phone={patient.phone} geschlecht={patient.geschlecht} einwilligungAm={patient.contactConsentAt ? de(patient.contactConsentAt) : null} />
      </div>

      {/* Anker für „Zeig mir wo“ hier am Rahmen: Anamnese und Kurzcheck selbst tragen keine (lib/hilfeAnker.test.ts) */}
      {mitKurzcheck && (
        <div className="mb-8" data-hilfe="patient-kurzcheck">
          <KurzcheckKarte eintraege={kurzchecks} />
        </div>
      )}

      <div className="mb-8" data-hilfe="patient-anamnese">
        <AnamnesisPanel patientId={patient.id} firstName={patient.firstName} summary={anamnesis} />
      </div>

      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Berichte
      </h2>
      {patient.reports.length === 0 ? (
        <div className="card text-sm text-slate-500">
          Noch kein Bericht erstellt.
        </div>
      ) : (
        <div className="card divide-y divide-slate-100 p-0">
          {patient.reports.map((r) => (
            <Link
              key={r.id}
              href={`/reports/${r.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-slate-50"
            >
              <div>
                <p className="font-medium text-slate-900">{REPORT_TYPE_LABELS[r.type]}</p>
                <p className="text-sm text-slate-500">
                  {r.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })} · von {r.author.name}
                </p>
              </div>
              <span
                className={
                  r.status === "FINAL"
                    ? "rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700"
                    : "rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700"
                }
              >
                {REPORT_STATUS_LABELS[r.status]}
              </span>
            </Link>
          ))}
        </div>
      )}

      <h2 className="mb-3 mt-8 text-sm font-semibold uppercase tracking-wide text-slate-500">
        {w.vorschlaege}
      </h2>
      {patient.proposals.length === 0 ? (
        <div className="card text-sm text-slate-500">
          Noch kein Vorschlag erstellt.
        </div>
      ) : (
        <div className="card divide-y divide-slate-100 p-0">
          {patient.proposals.map((p) => (
            <Link
              key={p.id}
              href={`/proposals/${p.id}`}
              className="flex items-center justify-between px-6 py-4 hover:bg-slate-50"
            >
              <div>
                <p className="font-medium text-slate-900">Eigenanteil {formatEuro(p.eigenanteilCent / 100)}</p>
                <p className="text-sm text-slate-500">{p.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-xs font-medium ${PROPOSAL_STATUS_BADGE[p.status]}`}>
                {PROPOSAL_STATUS_LABELS[p.status]}
              </span>
            </Link>
          ))}
        </div>
      )}
      {session!.user.role === "admin" && <PatientDatenschutz patientId={patient.id} lastName={patient.lastName} />}
    </div>
  );
}
