import { abschlussWort, fachWoerter, fachprofil } from "@/lib/fachprofile";
import Link from "next/link";
import { Einrichtung } from "@/components/Einrichtung";
import { einrichtungStand } from "@/lib/einrichtung";
import { NachfassHinweis } from "@/components/NachfassHinweis";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { REPORT_TYPE_LABELS, REPORT_STATUS_LABELS } from "@/lib/reportLabels";
import { PROPOSAL_STATUS_LABELS } from "@/lib/proposals";
import { kasseGewaehlt, kasseGewaehltText } from "@/lib/proposalStats";
import { zahlOhneVereinbarung } from "@/lib/billingCheckLoad";
import { isDental } from "@/lib/specialties";
import { journey, STATIONEN } from "@/lib/journey";
import { loadTermineHeute } from "@/lib/termineLoad";
import { standortRechtVon, terminFilter } from "@/lib/standortRechte";
import { ausfallquote, uhrzeit, STATUS_LABEL, type TerminStatus } from "@/lib/termine";
import { veraenderung, vergleichSatz, wochenSummen, zeitraumDavor } from "@/lib/analytics";
import { verlaufText } from "@/lib/verlauf";
import { Verlauf } from "@/components/Verlauf";
import { Leer } from "@/components/Leer";
import { canSeeAnalytics } from "@/lib/permissions";
import { formatCent } from "@/lib/invoices";
import { Behandlungsweg, Laechelbogen } from "@/components/Behandlungsweg";
import { eingangOffen } from "@/lib/eingang";
import { ungeoeffnetTun } from "@/lib/nachfassen";
import { RundgangHinweis } from "@/components/RundgangHinweis";
import { PatientSuche } from "@/components/PatientSuche";
import { rueckmeldungTitel } from "@/lib/patientLink";
import { ZUSATZMODULE, istZusatzmodul, modulAn } from "@/lib/module";

import { praxisText } from "@/lib/praxisFach";
/** Spalten der unteren Zeile ab „lg“ je nach Zahl der Karten (feste Klassen, damit Tailwind sie findet). */
const UNTERE_SPALTEN: Record<number, string> = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" };

export default async function DashboardPage(props: { searchParams?: Promise<{ ausgeblendet?: string }> }) {
  const ft = await praxisText();
  // Ausgeblendete Seite direkt aufgerufen (lib/moduleServer.ts nurMitModul): freundlicher Hinweis oben.
  const ausgeblendetWert = (await props.searchParams)?.ausgeblendet;
  const ausgeblendet = istZusatzmodul(ausgeblendetWert) ? ausgeblendetWert : null;
  const session = await getServerSession(authOptions);
  const practiceId = session!.user.practiceId;

  const unopenedSince = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  const practice = await prisma.practice.findUnique({ where: { id: practiceId }, select: { specialty: true, zusatzmodule: true } });
  // Zusatzmodule (lib/module.ts): Was aus ist, zeigt und lädt die Übersicht nicht.
  const mitTerminen = modulAn(practice, "termine");
  const mitRechnungen = modulAn(practice, "rechnungen");
  const mitAnalyse = modulAn(practice, "analyse");
  const mitManager = modulAn(practice, "praxismanager");
  // Arzt- und Therapiepraxen arbeiten ohne die zahnärztlichen KI-Berichte.
  const dental = isDental(practice?.specialty);
  const P = fachprofil(practice?.specialty).person;
  const [anamnesen30, anamnesenDavor, recentProposals] = dental
    ? [0, 0, []]
    : await Promise.all([
        prisma.anamnesisForm.count({ where: { practiceId, submittedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
        // Vergleich: die 30 Tage davor
        prisma.anamnesisForm.count({ where: { practiceId, submittedAt: { gte: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000), lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } } }),
        prisma.treatmentProposal.findMany({
          where: { practiceId },
          orderBy: { createdAt: "desc" },
          take: 8,
          select: { id: true, status: true, createdAt: true, patient: { select: { firstName: true, lastName: true } } },
        }),
      ]);
  const jetztKern = new Date();
  const [patientCount, draftCount, recentReports, openProposals, accepted, responses, unopened, kosteninfoUngeoeffnet, rueckmeldungOffen, ohneVereinbarung] = await Promise.all([
    prisma.patient.count({ where: { practiceId } }),
    prisma.report.count({ where: { practiceId, status: "ENTWURF" } }),
    prisma.report.findMany({
      where: { practiceId },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { patient: true },
    }),
    prisma.treatmentProposal.count({ where: { practiceId, status: { in: ["ENTWURF", "BESPROCHEN"] } } }),
    prisma.treatmentProposal.findMany({
      where: { practiceId, status: "ANGENOMMEN" },
      select: { status: true, baseTotalCent: true, planTotalCent: true },
    }),
    prisma.treatmentProposal.findMany({
      where: { practiceId, patientResponse: { not: null }, status: { in: ["ENTWURF", "BESPROCHEN"] } },
      orderBy: { patientRespondedAt: "desc" },
      take: 10,
      select: { id: true, patientResponse: true, patientRespondedAt: true, patientNote: true, patientWantsInstallments: true, patient: { select: { firstName: true, lastName: true } } },
    }),
    prisma.treatmentProposal.findMany({
      where: {
        practiceId,
        status: { in: ["ENTWURF", "BESPROCHEN"] },
        shareTokenHash: { not: null },
        shareExpiresAt: { gt: new Date() },
        shareCreatedAt: { lt: unopenedSince },
        patientViewedAt: null,
      },
      orderBy: { shareCreatedAt: "asc" },
      take: 10,
      select: { id: true, shareCreatedAt: true, patient: { select: { firstName: true, lastName: true, nachfassConsentAt: true } } },
    }),
    // „Was gerade offen ist“ (F9): Link gesendet, Kosteninformation noch nicht angesehen.
    prisma.treatmentProposal.count({
      where: { practiceId, status: { in: ["ENTWURF", "BESPROCHEN"] }, shareTokenHash: { not: null }, shareExpiresAt: { gt: jetztKern }, patientViewedAt: null },
    }),
    // Rückmeldungen zu Vorschlägen, die im Eingang noch nicht erledigt sind.
    prisma.eingang.count({ where: { practiceId, erledigtAt: null, art: { in: ["VORSCHLAG_INTERESSE", "VORSCHLAG_RUECKRUF"] } } }),
    // Vorschläge, bei denen die schriftliche Vereinbarung auf Papier noch nicht vermerkt ist (wie in der Abrechnungsprüfung).
    zahlOhneVereinbarung(practiceId, jetztKern).catch(() => 0),
  ]);
  const monatsStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const standortRecht = await standortRechtVon(session!.user.id, practiceId);
  const ohneTermine = { liste: [], heute: 0, auslastungHeute: 0, kapazitaetAngenommen: false, morgenUnbestaetigt: 0, ausfallquote: null };
  const [termine, darfUmsatz] = await Promise.all([
    mitTerminen ? loadTermineHeute(practiceId, new Date(), standortRecht) : ohneTermine,
    canSeeAnalytics(session!.user.id),
  ]);
  // Vergleiche zum Zeitraum davor: nur Zahl und Richtung, keine Wertung (lib/analytics.ts).
  const jetzt = new Date();
  const TAG = 24 * 60 * 60 * 1000;
  const vormonatStart = new Date(monatsStart.getFullYear(), monatsStart.getMonth() - 1, 1);
  // Vormonat bis zum gleichen Tag und zur gleichen Uhrzeit, höchstens bis zum Monatsende
  const vormonatBis = new Date(Math.min(vormonatStart.getTime() + (jetzt.getTime() - monatsStart.getTime()), monatsStart.getTime()));
  const [termineDavor, bezahltMonat, bezahltVormonat, bezahltWochen] = await Promise.all([
    mitTerminen ? prisma.appointment.findMany({ where: { practiceId, ...terminFilter(standortRecht), start: { gte: new Date(jetzt.getTime() - 120 * TAG), lt: new Date(jetzt.getTime() - 60 * TAG) } }, select: { status: true } }) : [],
    // Geldbeträge lädt die Übersicht nur mit Freigabe für die Analyse und mit dem Modul Rechnungen.
    darfUmsatz && mitRechnungen ? prisma.invoice.aggregate({ where: { practiceId, status: "BEZAHLT", paidAt: { gte: monatsStart } }, _sum: { amountCent: true } }) : { _sum: { amountCent: 0 } },
    darfUmsatz && mitRechnungen ? prisma.invoice.aggregate({ where: { practiceId, status: "BEZAHLT", paidAt: { gte: vormonatStart, lt: vormonatBis } }, _sum: { amountCent: true } }) : null,
    darfUmsatz && mitRechnungen ? prisma.invoice.findMany({ where: { practiceId, status: "BEZAHLT", paidAt: { gte: new Date(jetzt.getTime() - 56 * TAG) } }, select: { paidAt: true, amountCent: true } }) : [],
  ]);
  const ausfallVergleich = !mitTerminen ? null : vergleichSatz(veraenderung(termine.ausfallquote, ausfallquote(termineDavor)), "Punkte", zeitraumDavor(60));
  const eingangVergleich = bezahltVormonat ? vergleichSatz(veraenderung(Math.round((bezahltMonat._sum.amountCent ?? 0) / 100), Math.round((bezahltVormonat._sum.amountCent ?? 0) / 100)), "€", "dem Vormonat zum gleichen Tag") : null;
  const eingangWochen = wochenSummen(bezahltWochen.map((r) => ({ datum: r.paidAt, betrag: r.amountCent / 100 })), jetzt, 8);
  const anamnesenVergleich = dental ? null : vergleichSatz(veraenderung(anamnesen30, anamnesenDavor), "", zeitraumDavor(30));
  const aufgaben = draftCount + termine.morgenUnbestaetigt;
  // Statt einer Umsatzkennzahl: wie oft blieb es bei der Kassenleistung (F9).
  const kasse = kasseGewaehlt(accepted);

  // Wege der letzten 90 Tage: wie viele Patienten stehen an welcher Station?
  const wege = await prisma.treatmentProposal.findMany({
    where: { practiceId, createdAt: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } },
    orderBy: { createdAt: "desc" },
    distinct: ["patientId"],
    take: 2000,
    select: {
      status: true, shareCreatedAt: true, patientViewedAt: true, patientResponse: true, patientRespondedAt: true, eigenanteilCent: true,
      agreedAt: true, baseTotalCent: true, planTotalCent: true, vereinbarungPapierAt: true,
      invoices: { where: { status: { not: "STORNIERT" } }, select: { status: true, dueDate: true } },
    },
  });
  const now = new Date();
  const proStation = [0, 0, 0, 0, 0];
  let heute = 0;
  for (const w of wege) {
    const j = journey({ proposal: w, invoices: w.invoices, rechnungenAn: mitRechnungen }, now);
    if (j.abgelehnt) continue;
    // Fertig ohne offene Station: an der letzten erreichten zählen (ohne Rechnungen ist das „Vereinbart“).
    proStation[j.aktuell ?? Math.max(0, Math.min(4, j.erreicht - 1))]++;
    if (j.praxis.tone === "achtung") heute++;
  }

  // Untere Zeile: Patienten, (Anamnesen), Wartet auf Entscheidung, Kassenleistung gewählt und höchstens eine Geld-Karte.
  const geldKarte = !darfUmsatz || mitRechnungen;
  const untereKarten = 3 + (dental ? 0 : 1) + (geldKarte ? 1 : 0);

  const eingangZahl = await eingangOffen(session!.user.practiceId).catch(() => 0);
  // Erste Schritte (lib/einrichtung.ts): nur für die Praxisleitung, nie in Demo-Praxen. Solange ein Kernschritt offen ist,
  // führt die Liste; es läuft immer nur eine Führung, der Rundgang-Hinweis wartet so lange.
  const einrichtung = await einrichtungStand(practiceId, session!.user.role === "admin");
  const einrichtungOffen = !!einrichtung?.kernOffen;
  // Noch kein Patient: Zahlen, Wege und der Abschluss-Knopf wären leer. Die Übersicht zeigt dann nur die ersten Schritte.
  const einfach = einrichtungOffen && patientCount === 0;
  return (
    <div>
      {ausgeblendet && (
        <p role="status" data-testid="ausgeblendet-hinweis" className="mb-6 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          „{ZUSATZMODULE[ausgeblendet].name}“ ist in Ihrer Praxis zurzeit ausgeblendet. Sie sind jetzt auf der Übersicht. Braucht Ihre Praxis diesen Bereich, sprechen Sie uns an.
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-slate-900">{ft("Heute in Ihrer Praxis")}</h1>
          <p className="mt-0.5 flex items-center gap-2 text-sm text-slate-500">
            <Laechelbogen className="h-2 w-8 text-brand-600" />
            {heute ? `${heute} ${heute === 1 ? `${P.sg} braucht` : `${P.pl} brauchen`} heute Ihre Aufmerksamkeit` : "Heute braucht niemand dringend Ihre Aufmerksamkeit"}
          </p>
        </div>
        {/* Höchstens ein Hauptknopf. Der Hauptweg ist die Namenssuche „Neuer Vorschlag“ darunter; dieser Knopf ist ein zweiter Weg. */}
        {!einfach && <Link href="/abschluss/new" className="btn-secondary" data-hilfe="uebersicht-abschluss">{abschlussWort(practice?.specialty)} abschließen</Link>}
      </div>

      {!einrichtungOffen && <RundgangHinweis userId={session!.user.id} practiceId={practiceId} />}
      <Einrichtung stand={einrichtung} />
      {/* Hauptweg für das Team: Namen eingeben, Treffer antippen, im Vorschlag Anlass wählen und speichern.
          Ohne Patienten (einfach) zeigt die Übersicht nur die ersten Schritte. Der Kasten hat keinen Hauptknopf. */}
      {!einfach && (
        <section className="card mb-6 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] md:items-start" aria-labelledby="neuer-vorschlag-titel" data-testid="neuer-vorschlag">
          <div>
            <h2 id="neuer-vorschlag-titel" className="font-semibold text-slate-900">Neuer {fachWoerter(practice?.specialty).vorschlag}</h2>
            <p className="mt-1 text-sm text-slate-600">{ft(`Namen eingeben und antippen. Sie kommen direkt in den Vorschlag, dort ${dental ? "tragen Sie den Befund ein" : "wählen Sie den Anlass"} und speichern. Danach geben Sie den Link mit oder drucken die Vereinbarung.`)}</p>
          </div>
          <PatientSuche ziel="/proposals/new?patientId=" />
        </section>
      )}
      <NachfassHinweis practiceId={practiceId} />

      {eingangZahl > 0 && (
        <Link href="/eingang" className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900 hover:border-brand-400" data-testid="eingang-hinweis">
          <span><b>{eingangZahl} {eingangZahl === 1 ? "neue Rückmeldung" : "neue Rückmeldungen"}</b> von {P.pl} im Eingang (Anamnese, Vorschläge{mitRechnungen ? ", Zahlungen" : ""}{mitTerminen ? ", Termine" : ""})</span>
          <span aria-hidden="true">Ansehen →</span>
        </Link>
      )}

      {/* Was gerade offen ist (F9): vier Zahlen aus dem Kern, jede führt zur passenden Liste. Kein Eurobetrag. */}
      {!einfach && (<>
      <section className="mb-8" data-testid="kern-zahlen" data-hilfe="heute-kern">
        <h2 className="mb-3 font-semibold text-slate-900">Was gerade offen ist</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link href="/proposals/nachfassen" className="card hover:bg-slate-50" data-testid="kern-ungeoeffnet">
            <p className="text-sm text-slate-500">Kosteninformation noch nicht geöffnet</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{kosteninfoUngeoeffnet}</p>
            <p className="text-xs text-slate-500">Link gesendet, noch nicht angesehen</p>
          </Link>
          <Link href="/eingang" className="card hover:bg-slate-50" data-testid="kern-rueckmeldung">
            <p className="text-sm text-slate-500">Rückmeldung offen</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{rueckmeldungOffen}</p>
            <p className="text-xs text-slate-500">{`von ${P.pl}, im Eingang`}</p>
          </Link>
          <Link href="/abrechnungspruefung#ohne_vereinbarung" className="card hover:bg-slate-50" data-testid="kern-vereinbarung">
            <p className="text-sm text-slate-500">Vereinbarung nicht vermerkt</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{ohneVereinbarung}</p>
            <p className="text-xs text-slate-500">Papier noch nicht als unterschrieben eingetragen</p>
          </Link>
          <Link href="/reports?status=ENTWURF" className="card hover:bg-slate-50" data-testid="kern-berichte">
            <p className="text-sm text-slate-500">Berichte zur Freigabe</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{draftCount}</p>
            <p className="text-xs text-slate-500">Entwürfe, noch nicht freigegeben</p>
          </Link>
        </div>
      </section>

      {/* Sorrida-Signatur: Wege der letzten 90 Tage auf dem Lächelbogen */}
      <section className="mb-8 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6" data-testid="wege-trichter">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-slate-900">{ft("Wo Ihre Patienten gerade stehen")}</h2>
          <Link href="/patients" className="ziel text-sm text-brand-700 underline">Zur Arbeitsliste</Link>
        </div>
        <div className="mx-auto mt-4 max-w-2xl">
          <Behandlungsweg erreicht={5} aktuell={null} size="gross" labels={STATIONEN.map((st, i) => `${st} · ${proStation[i]}`)} animate />
        </div>
        <p className="mt-1 text-xs text-slate-500">Je {P.sg} der jüngste Vorschlag der letzten 90 Tage, abgelehnte nicht mitgezählt.</p>
      </section>
      </>)}

      {/* Termine nur, wenn die Praxis Termine in Sorrida nutzt (Modul termine). */}
      {mitTerminen && (
      <section className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]" data-testid="heute" data-hilfe="heute-termine">
        <div className={`card p-0 ${termine.liste.length === 0 ? "self-start" : ""}`}>
          <div className="flex items-baseline justify-between px-5 pt-4">
            <h2 className="font-semibold text-slate-900">Termine heute</h2>
            <Link href="/termine" className="ziel text-sm text-brand-700 underline">Tagesplan</Link>
          </div>
          {termine.liste.length === 0 ? (
            <Leer symbol="kalender" eng>Für heute ist kein Termin in Sorrida eingetragen. <Link href="/termine" className="text-brand-700 underline">Termin eintragen</Link></Leer>
          ) : (
            <ul className="mt-2 divide-y divide-slate-100">
              {termine.liste.slice(0, 6).map((t) => (
                <li key={t.id} className="flex items-center gap-4 px-5 py-2.5 text-sm">
                  <span className="w-12 font-semibold tabular-nums text-slate-900">{uhrzeit(t.start)}</span>
                  <Link href={`/patients/${t.patient.id}`} className="min-w-0 flex-1 truncate text-slate-800 hover:text-brand-700">
                    {t.patient.lastName}, {t.patient.firstName} <span className="text-slate-500">· {t.reason}</span>
                  </Link>
                  <span className="text-xs text-slate-500">{STATUS_LABEL[t.status as TerminStatus]}</span>
                </li>
              ))}
              {termine.liste.length > 6 && <li className="px-5 py-2 text-xs text-slate-500">und {termine.liste.length - 6} weitere</li>}
            </ul>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 self-start">
          <Link href="/termine" className="card hover:bg-slate-50">
            <p className="text-xs text-slate-500">Auslastung</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{termine.auslastungHeute} %</p>
            <p className="text-xs text-slate-500"><span data-testid="termine-heute-zahl">{termine.heute}</span> {termine.heute === 1 ? "Termin" : "Termine"}</p>
          </Link>
          <Link href={mitManager ? "/praxismanager" : "/eingang"} className="card hover:bg-slate-50" data-testid="aufgaben">
            <p className="text-xs text-slate-500">Aufgaben</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{aufgaben}</p>
            <p className="text-xs text-slate-500">Freigaben, Bestätigungen</p>
          </Link>
          <Link href="/termine" className="card hover:bg-slate-50" data-testid="ausfallquote">
            <p className="text-xs text-slate-500">Ausfallquote</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">{termine.ausfallquote == null ? "–" : `${termine.ausfallquote} %`}</p>
            <p className="text-xs text-slate-500">60 Tage</p>
            {ausfallVergleich && <p className="mt-1 text-xs text-slate-600" data-testid="vergleich-ausfall">{ausfallVergleich}</p>}
          </Link>
        </div>
      </section>
      )}

      <div className={`mb-8 grid grid-cols-2 gap-4 ${UNTERE_SPALTEN[untereKarten]}`} data-testid="untere-zahlen">
        <div className="card">
          <p className="text-sm text-slate-500">{P.pl}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{patientCount.toLocaleString("de-DE")}</p>
        </div>
        {!dental && (
          <div className="card">
            <p className="text-sm text-slate-500">Anamnesen (30 Tage)</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{anamnesen30}</p>
            {anamnesenVergleich && <p className="mt-1 text-xs text-slate-600" data-testid="vergleich-anamnesen">{anamnesenVergleich}</p>}
          </div>
        )}
        <Link href="/proposals" className="card hover:bg-slate-50">
          <p className="text-sm text-slate-500">Wartet auf Entscheidung</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{openProposals}</p>
          <p className="text-xs text-slate-500">offene Vorschläge (Bedenkzeit)</p>
        </Link>
        <Link href="/proposals" className="card hover:bg-slate-50">
          <p className="text-sm text-slate-500">Kassenleistung gewählt</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900" data-testid="kasse-gewaehlt">{kasseGewaehltText(kasse)}</p>
          <p className="text-xs text-slate-500">angenommenen Vorschlägen</p>
        </Link>
        {/* Geldbeträge nur mit Freigabe für die Analyse; Eingang des Monats nur mit dem Modul Rechnungen. */}
        {mitRechnungen && darfUmsatz && (() => {
          const inhalt = (
            <>
              <p className="text-sm text-slate-500">Eingang Monat</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{formatCent(bezahltMonat._sum.amountCent ?? 0)}</p>
              <p className="text-xs text-slate-500">bezahlte Rechnungen</p>
              {eingangVergleich && <p className="mt-1 text-xs text-slate-600" data-testid="vergleich-eingang">{eingangVergleich}</p>}
              {eingangWochen.some((w) => w > 0) && <Verlauf werte={eingangWochen} beschreibung={verlaufText("bezahlte Rechnungen je Woche", eingangWochen, "€")} className="mt-1" testid="verlauf-eingang" />}
            </>
          );
          return mitAnalyse ? <Link href="/analyse" className="card hover:bg-slate-50">{inhalt}</Link> : <div className="card">{inhalt}</div>;
        })()}
        {!darfUmsatz && (
          <div className="card" data-testid="geld-ohne-freigabe">
            <p className="text-sm text-slate-500">Geldbeträge</p>
            <p className="mt-1 text-sm text-slate-500">nur mit Freigabe für die Analyse</p>
          </div>
        )}
      </div>

      <div className="grid gap-8 xl:grid-cols-2">
        <div className="min-w-0">
      {responses.length > 0 && (
        <section className="mb-8" data-testid="patient-responses">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Rückmeldungen von {P.pl}</h2>
          <div className="card divide-y divide-slate-100 p-0">
            {responses.map((r) => (
              <Link key={r.id} href={`/proposals/${r.id}`} className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 hover:bg-brand-50">
                <div>
                  <p className="font-medium text-slate-900">
                    {r.patient.firstName} {r.patient.lastName}
                  </p>
                  {r.patientNote && <p className="text-sm italic text-slate-600">„{r.patientNote}“</p>}
                </div>
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                  {rueckmeldungTitel(r.patientResponse)}
                  {mitRechnungen && r.patientWantsInstallments && " · Ratenzahlung"}
                  {r.patientRespondedAt && ` · ${r.patientRespondedAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}`}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {unopened.length > 0 && (
        <section className="mb-8" data-testid="unopened-links">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Seit 3 Tagen nicht geöffnet</h2>
          <div className="card divide-y divide-slate-100 p-0">
            {unopened.map((u) => (
              <Link key={u.id} href={`/proposals/${u.id}`} className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 hover:bg-slate-50">
                <span className="font-medium text-slate-900">
                  {u.patient.firstName} {u.patient.lastName}
                </span>
                <span className="text-sm text-slate-500">
                  Link vom {u.shareCreatedAt?.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })} · {ungeoeffnetTun(!!u.patient.nachfassConsentAt)}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

        </div>
        <div className="min-w-0">
      {!dental && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Neueste Vorschläge</h2>
          <div className="card divide-y divide-slate-100 p-0">
            {recentProposals.length === 0 ? (
              <Leer symbol="blatt" eng>
                Noch keine Vorschläge. <Link href="/abschluss/new" className="font-medium text-brand-600 hover:underline">Ersten Vorschlag erstellen</Link>
              </Leer>
            ) : (
              recentProposals.map((r) => (
                <Link key={r.id} href={`/proposals/${r.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 sm:px-6">
                  <span className="min-w-0 truncate font-medium text-slate-900">
                    {r.patient.firstName} {r.patient.lastName}
                  </span>
                  <span className="shrink-0 text-right text-sm text-slate-500">
                    {PROPOSAL_STATUS_LABELS[r.status]} · {r.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}
                  </span>
                </Link>
              ))
            )}
          </div>
        </section>
      )}

      {dental && (<>
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Zuletzt erstellte Berichte
      </h2>
      {recentReports.length === 0 ? (
        <div className="card p-0">
          <Leer symbol="blatt" eng>
            Noch keine Berichte vorhanden.{" "}
            <Link href="/reports/new" className="font-medium text-brand-600 hover:underline">
              Ersten Bericht erstellen
            </Link>
          </Leer>
        </div>
      ) : (
        <div className="card divide-y divide-slate-100 p-0">
          {recentReports.map((r) => (
            <Link
              key={r.id}
              href={`/reports/${r.id}`}
              className="flex items-center justify-between gap-3 px-4 py-4 hover:bg-slate-50 sm:px-6"
            >
              <div className="min-w-0">
                <p className="font-medium text-slate-900">
                  {r.patient.firstName} {r.patient.lastName} · {REPORT_TYPE_LABELS[r.type]}
                </p>
                <p className="text-sm text-slate-500">{r.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}</p>
              </div>
              <span
                className={
                  r.status === "FINAL"
                    ? "shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700"
                    : "shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700"
                }
              >
                {REPORT_STATUS_LABELS[r.status]}
              </span>
            </Link>
          ))}
        </div>
      )}
      </>)}
        </div>
      </div>
    </div>
  );
}
