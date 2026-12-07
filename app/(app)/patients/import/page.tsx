import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { kontoDarf } from "@/lib/permissions";
import { fachprofil } from "@/lib/fachprofile";
import { PatientenImport } from "@/components/PatientenImport";
import { MAX_ZEILEN } from "@/lib/patientenImport";

import { praxisText } from "@/lib/praxisFach";
export const dynamic = "force-dynamic";
export const metadata = { title: "Liste einlesen" };

export default async function PatientenImportPage() {
  const ft = await praxisText();
  const session = await getServerSession(authOptions);
  const practiceId = session!.user.practiceId;
  const [darf, practice] = await Promise.all([
    kontoDarf(session!.user.id, "patienten.import", practiceId),
    prisma.practice.findUnique({ where: { id: practiceId }, select: { isDemo: true, specialty: true, nurTestdaten: true } }),
  ]);
  const P = fachprofil(practice?.specialty).person;
  // Pilot mit erfundenen Daten (F3): Listen einlesen ist gesperrt, bis Sorrida den Tag für echte Daten bestätigt hat.
  const testdatenSperre = !!practice?.nurTestdaten && !practice.isDemo;

  return (
    <div className="mx-auto max-w-4xl space-y-5" data-testid="patienten-import-seite">
      <Link href="/patients" className="ziel text-sm text-slate-500 hover:text-brand-700">← {P.pl}</Link>
      <div>
        <h1 className="font-display text-3xl text-slate-900">Liste einlesen</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          {ft("Übernehmen Sie Ihre Patienten aus Ihrer bisherigen Software:")} Liste dort als CSV-Datei speichern und hier hochladen. Sorrida erkennt die Spalten, zeigt Ihnen eine Vorschau und speichert erst nach Ihrem Klick.
          Höchstens {MAX_ZEILEN.toLocaleString("de-DE")} Zeilen je Datei.
        </p>
      </div>
      {testdatenSperre ? (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900" role="note" data-testid="import-testdaten-sperre">
          <p>{ft("Liste einlesen ist im Pilot gesperrt. Bis Sorrida Ihnen den Tag für echte Patientendaten schriftlich bestätigt, arbeiten Sie mit erfundenen Testdaten. Legen Sie dafür einzelne Testpatienten an.")}</p>
          <Link href="/patients/new" className="btn-primary mt-3 inline-block" data-testid="import-testpatient-anlegen">{ft("Testpatient anlegen")}</Link>
        </div>
      ) : !darf ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800" data-testid="import-kein-recht">{ft("Listen einlesen kann nur die Praxisleitung (Geschäftsführung).")}</p>
      ) : (
        <>
          {practice?.isDemo && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900" role="note" data-testid="import-demo-hinweis">
              <b>Gastzugang:</b> Bitte keine echten Daten in die Demo einlesen. Nehmen Sie zum Ausprobieren eine Liste mit erfundenen Namen. Die Demo wird nach Ablauf gelöscht.
            </p>
          )}
          <PatientenImport personPl={P.pl} personSg={P.sg} demo={!!practice?.isDemo} />
        </>
      )}
    </div>
  );
}
