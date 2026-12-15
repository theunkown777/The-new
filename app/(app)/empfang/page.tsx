import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Empfang } from "@/components/Empfang";
import { LEERLAUF_MINUTEN, UEBERGABE_MINUTEN } from "@/lib/empfang";
import { fachWoerter } from "@/lib/fachprofile";
import { modulAn } from "@/lib/module";

export const dynamic = "force-dynamic";
export const metadata = { title: "Empfang" };

// Empfang: Praxis-Tablet für das Wartezimmer. Die Mitarbeiterin wählt einen Patienten und übergibt das
// Tablet; danach zeigt es unter /uebergabe nur noch die Schritte für diesen Patienten.
export default async function EmpfangPage(props: { searchParams: Promise<{ patientId?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session) redirect("/login?callbackUrl=/empfang");
  const practiceId = session.user.practiceId;
  // ?patientId=…: nach „Neu anlegen“ (lib/weiterZiel.ts) ist die Person gleich gewählt. Nur aus dieser Praxis.
  const patientId = (await props.searchParams).patientId;
  const [praxis, vorwahl] = await Promise.all([
    prisma.practice.findUnique({ where: { id: practiceId }, select: { empfangPinHash: true, isDemo: true, specialty: true, zusatzmodule: true } }),
    typeof patientId === "string" && patientId
      ? prisma.patient.findFirst({ where: { id: patientId, practiceId, ohneAkte: false }, select: { id: true, firstName: true, lastName: true, birthDate: true } })
      : null,
  ]);
  const einePerson = fachWoerter(praxis?.specialty).einePerson;
  return (
    <div className="mx-auto max-w-2xl" data-testid="empfang" data-hilfe="empfang-uebergabe">
      <h1 className="font-display text-3xl text-slate-900">Empfang</h1>
      <p className="mt-1 text-sm text-slate-600">Tablet an {einePerson} übergeben: Anamnesebogen ausfüllen, Wahl bestätigen, Kontaktdaten prüfen.</p>
      <div className="mt-5">
        <Empfang
          pinGesetzt={!!praxis?.empfangPinHash}
          admin={session.user.role === "admin"}
          minuten={UEBERGABE_MINUTEN}
          leerlauf={LEERLAUF_MINUTEN}
          fach={praxis?.specialty}
          mitTerminen={modulAn(praxis, "termine")}
          vorwahl={vorwahl ? { ...vorwahl, birthDate: vorwahl.birthDate?.toISOString() ?? null } : null}
        />
      </div>
    </div>
  );
}
