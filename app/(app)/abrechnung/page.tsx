import { nurMitModul } from "@/lib/moduleServer";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { abrechnungsStelle, artenFuer, gebuehrenwerkeFuer } from "@/lib/abrechnungsarten";
import { SPECIALTY_LABELS } from "@/lib/specialties";
import { Gebuehrenrechner } from "@/components/Gebuehrenrechner";
import { canSeeAnalytics } from "@/lib/permissions";
import { loadBillingCheckMitErledigt, terminDokuGeprueft } from "@/lib/billingCheckLoad";
import { modulAn } from "@/lib/module";
import { formatCent, invoiceView } from "@/lib/invoices";

import { praxisText } from "@/lib/praxisFach";
export const dynamic = "force-dynamic";
export const metadata = { title: "Abrechnung" };

export default async function AbrechnungPage() {
  await nurMitModul("abrechnung");
  const ft = await praxisText();
  const session = await getServerSession(authOptions);
  const practice = await prisma.practice.findUnique({ where: { id: session!.user.practiceId }, select: { specialty: true, gozPunktwertCent: true, bemaPunktwertCent: true, zusatzmodule: true } });
  const fach = practice?.specialty ?? "andere";
  const practiceId = session!.user.practiceId;
  const darf = await canSeeAnalytics(session!.user.id);
  const rechnungenAn = modulAn(practice, "rechnungen");
  // „Was gerade offen ist“: für alle sichtbar, Eurobeträge nur mit Recht auf Auswertungen.
  const [pruefung, offeneRechnungen, wartend] = await Promise.all([
    loadBillingCheckMitErledigt(practiceId),
    darf && rechnungenAn
      ? prisma.invoice.findMany({ where: { practiceId, status: { in: ["OFFEN", "GEMELDET"] } }, select: { status: true, dueDate: true, amountCent: true } })
      : Promise.resolve([]),
    prisma.treatmentProposal.count({ where: { practiceId, status: { in: ["ENTWURF", "BESPROCHEN"] }, createdAt: { gte: new Date(Date.now() - 180 * 864e5) } } }),
  ]);
  const { offen, ueberPvs } = pruefung;
  const ohneRechnung = offen.filter((b) => b.art === "ohne_rechnung");
  const ueber = offeneRechnungen.filter((i) => invoiceView(i).key === "ueberfaellig");
  const kacheln: { label: string; wert: string; text: string; href: string; testid: string }[] = [
    {
      label: "Vereinbarung nicht vermerkt",
      wert: String(offen.filter((b) => b.art === "ohne_vereinbarung").length),
      text: "Papier noch nicht als unterschrieben eingetragen",
      href: "/abrechnungspruefung#ohne_vereinbarung",
      testid: "offen-vereinbarung",
    },
    {
      label: ueberPvs ? "Noch nicht als abgerechnet vermerkt" : "Nicht in Rechnung gestellt",
      wert: darf ? formatCent(ohneRechnung.reduce((a, b) => a + (b.betragCent ?? 0), 0)) : String(ohneRechnung.length),
      text: `${ohneRechnung.length} angenommene ${ohneRechnung.length === 1 ? "Vorschlag" : "Vorschläge"}`,
      href: "/abrechnungspruefung#ohne_rechnung",
      testid: "offen-abgerechnet",
    },
    ...(darf && rechnungenAn
      ? [{
          label: "Überfällig",
          wert: formatCent(ueber.reduce((a, i) => a + i.amountCent, 0)),
          text: `${ueber.length} ${ueber.length === 1 ? "Rechnung" : "Rechnungen"}, Erinnerung fällig`,
          href: "/zahlungen?f=ueberfaellig",
          testid: "offen-ueberfaellig",
        }]
      : []),
    {
      label: "Wartet auf Entscheidung (Bedenkzeit)",
      wert: String(wartend),
      text: "offene Vorschläge der letzten 6 Monate",
      href: "/proposals",
      testid: "offen-entscheidung",
    },
    // Nur wo Sorrida die Dokumentation der Termine prüft (lib/billingCheckLoad.ts), sonst stünde hier immer 0.
    ...(terminDokuGeprueft(fach)
      ? [{ label: "Termine ohne Dokumentation", wert: String(offen.filter((b) => b.art === "ohne_doku").length), text: "Leistungen evtl. nicht erfasst", href: "/abrechnungspruefung#ohne_doku", testid: "offen-doku" }]
      : []),
  ];
  const arten = artenFuer(fach);
  // Rechner nur mit den Gebührenwerken, die das Fach wirklich nutzt; Apotheke, Pflege, Heilmittel & Co. sehen keinen.
  const alleWerke = gebuehrenwerkeFuer(fach);
  // KZV nur für Zahnmedizin, KV nur für Vertragsärzte; Heilmittel, Pflege, Apotheke & Co. rechnen anders ab.
  const stelle = abrechnungsStelle(fach);

  return (
    <div className="mx-auto max-w-5xl space-y-6" data-testid="abrechnung">
      <div>
        <h1 className="font-display text-3xl text-slate-900">Abrechnung</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Alle Abrechnungsarten für {SPECIALTY_LABELS[fach] ?? "Ihr Fach"}{ft(": wer zahlt, wie gerechnet wird, die Fachbegriffe und worauf zu achten ist. Abgerechnet wird weiter über Ihre Praxissoftware")}{stelle ? ` bzw. ${stelle.ueber}` : ""}.
        </p>
      </div>

      <section className="card" data-testid="potenzial">
        <h2 className="font-semibold text-slate-900">Was gerade offen ist</h2>
        <p className="mt-1 text-sm text-slate-600">Aus Ihren Daten in Sorrida, heute. Jeder Wert führt zur Liste, in der Sie ihn bearbeiten.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {kacheln.map((p) => (
            <Link key={p.label} href={p.href} className="rounded-xl bg-[#FBFAF8] p-4 hover:bg-slate-100" data-testid={p.testid}>
              <p className="text-xs text-slate-500">{p.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">{p.wert}</p>
              <p className="mt-1 text-xs text-slate-600">{p.text}</p>
            </Link>
          ))}
        </div>
      </section>

      {alleWerke.length > 0 && <Gebuehrenrechner werke={alleWerke} fach={practice?.specialty} punktwerte={{ ...(practice?.bemaPunktwertCent ? { BEMA: practice.bemaPunktwertCent } : {}) }} />}

      <div className="space-y-4">
        {arten.map((a) => (
          <details key={a.id} className="card group" open={a === arten[0]} data-testid="abrechnungsart">
            <summary className="flex cursor-pointer list-none items-start justify-between gap-3">
              <span>
                <span className="block font-semibold text-slate-900">{a.name}</span>
                <span className="block text-sm text-slate-600">{ft(a.zahler)}</span>
              </span>
              <span className="text-slate-400 transition group-open:rotate-90" aria-hidden="true">›</span>
            </summary>
            <div className="mt-4 grid gap-5 lg:grid-cols-2">
              <div className="space-y-3 text-sm">
                <p><b className="text-slate-800">Rechenweg:</b> <span className="text-slate-600">{ft(a.rechenweg)}</span></p>
                <div>
                  <p className="font-semibold text-slate-800">Regeln und Fristen</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-slate-600">{a.regeln.map((r) => <li key={r}>{ft(r)}</li>)}</ul>
                </div>
                <div>
                  <p className="font-semibold text-slate-800">Fachbegriffe</p>
                  <dl className="mt-1 space-y-1">{a.begriffe.map(([b, e]) => <div key={b}><dt className="inline font-medium text-slate-800">{b}: </dt><dd className="inline text-slate-600">{ft(e)}</dd></div>)}</dl>
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">Worauf zu achten ist</p>
                <ul className="mt-2 space-y-2">
                  {a.geldhebel.map((g) => (
                    <li key={g.problem} className="rounded-xl bg-[#FBFAF8] p-3 text-sm">
                      <p className="text-slate-800">{ft(g.problem)}</p>
                      <p className="mt-1 text-slate-600"><b>Was hilft:</b> {ft(g.massnahme)}</p>
                      {g.inSorrida && <p className="mt-1 text-xs text-brand-700">In Sorrida: {g.inSorrida}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </details>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        Nachschlagewerk ohne Gewähr; verbindlich sind die jeweiligen Gebührenordnungen, Verträge und Richtlinien. {stelle ? `Fragen zur Abrechnung beantwortet ${stelle.wer}. ` : ""}
        Weiter zur <Link href="/abrechnungspruefung" className="underline">Abrechnungsprüfung</Link>.
      </p>
    </div>
  );
}
