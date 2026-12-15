import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolvePrices } from "@/lib/proposals";
import { ProposalEditor } from "@/components/ProposalEditor";
import { resolveMed } from "@/lib/practiceMed";
import { favoritenLesen } from "@/lib/favoriten";
import Link from "next/link";
import { fachWoerter } from "@/lib/fachprofile";
import { loadAnamnesis } from "@/lib/anamnesisView";
import { MODELLE, MODELL_BEFUNDE, istBleibenderZahn, teilBezeichnung, teilGueltig, type Modell } from "@/lib/modelle/markierung";

import { praxisText } from "@/lib/praxisFach";
export default async function NewProposalPage(props: {
  searchParams: Promise<{ patientId?: string; modell?: string }>;
}) {
  const ft = await praxisText();
  const searchParams = await props.searchParams;
  const session = await getServerSession(authOptions);

  const [patients, practice] = await Promise.all([
    prisma.patient.findMany({
      where: { practiceId: session!.user.practiceId },
      orderBy: { lastName: "asc" },
      select: { id: true, firstName: true, lastName: true, insuranceType: true, birthDate: true, geschlecht: true },
    }),
    prisma.practice.findUnique({
      where: { id: session!.user.practiceId },
      select: { name: true, proposalPrices: true, specialty: true, medPrices: true, customOffers: true, vorschlagFavoriten: true },
    }),
  ]);

  const anamnesis =
    searchParams.patientId && patients.some((p) => p.id === searchParams.patientId)
      ? await loadAnamnesis(session!.user.practiceId, searchParams.patientId)
      : null;

  // Im Modell markierte Stellen des Patienten: Zähne mit Befund füllen das Zahnschema vor, alles andere steht als Hinweis dabei.
  const marken = searchParams.patientId && patients.some((p) => p.id === searchParams.patientId)
    ? await prisma.modellMarkierung.findMany({ where: { practiceId: session!.user.practiceId, patientId: searchParams.patientId }, orderBy: { createdAt: "asc" }, select: { modell: true, teil: true, notiz: true, befund: true } })
    : [];
  const ausModell = marken
    .filter((m): m is typeof m & { modell: Modell } => (MODELLE as readonly string[]).includes(m.modell) && teilGueltig(m.modell as Modell, m.teil))
    .map((m) => ({
      name: teilBezeichnung(m.modell, m.teil),
      notiz: m.notiz,
      zahn: m.modell === "gebiss" && istBleibenderZahn(m.teil) ? Number(m.teil) : null,
      befund: m.modell === "gebiss" && m.befund && Object.prototype.hasOwnProperty.call(MODELL_BEFUNDE, m.befund) ? m.befund : null,
    }));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-3xl text-slate-900">Neuer {fachWoerter(practice?.specialty).vorschlag}</h1>
        <Link href="/proposals/schnell" className="text-sm text-brand-700 underline" data-testid="link-schnell">Schnellvorschlag ohne Akte</Link>
      </div>
      {/* key: Wählt die Namenssuche eine andere Person, beginnt der Editor neu mit deren Anamnese und Modell-Marken. */}
      <ProposalEditor
        key={searchParams.patientId ?? "ohne"}
        patientSuche
        patients={patients.map((p) => ({ ...p, birthDate: p.birthDate?.toISOString() ?? null }))}
        initialPatientId={searchParams.patientId}
        prices={resolvePrices(practice?.proposalPrices)}
        practiceName={practice?.name ?? ft("Ihre Praxis")}
        initialGlobals={anamnesis?.globals}
        ausModell={ausModell}
        favoriten={favoritenLesen(practice?.vorschlagFavoriten)}
        {...resolveMed(practice ?? {})}
      />
    </div>
  );
}
