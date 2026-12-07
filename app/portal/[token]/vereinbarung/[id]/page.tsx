import { PraxisFussLaden } from "@/components/PraxisFussLaden";
import { PortalUngueltig } from "@/components/PortalUngueltig";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { portalPatient, portalProposalWhere } from "@/lib/portalAuth";
import { agreementContext } from "@/lib/agreementContext";
import { SignAgreement } from "@/components/SignAgreement";
import { KassenSockel } from "@/components/KassenSockel";
import { pickPortalLang } from "@/lib/portalI18n";
import { pruefLage } from "@/lib/portalPruefungServer";
import { PraxisBand } from "@/components/PraxisKennung";
import { portalKennung, portalSymbole } from "@/lib/portalKopf";
import { fachText } from "@/lib/fachText";

export const dynamic = "force-dynamic";
export async function generateMetadata(props: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const k = await portalKennung((await props.params).token);
  return { title: k ? `Wahl bestätigen · ${k.name}` : "Wahl bestätigen", icons: k ? portalSymbole(k) : undefined, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function Vereinbarung(props: { params: Promise<{ token: string; id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  const patient = await portalPatient(params.token);
  const back = `/portal/${params.token}`;
  const kennung = await portalKennung(params.token);
  // Deutsche Texte in den Wörtern des Fachs („Ihre Apotheke“, „vor der Beratung“), lib/fachText.ts
  const ft = (s: string) => fachText(s, kennung?.fach);
  const proposal = patient
    ? await prisma.treatmentProposal.findFirst({
        where: { id: params.id, ...portalProposalWhere(patient.id), status: { in: ["ENTWURF", "BESPROCHEN", "ANGENOMMEN"] } },
        include: { practice: { select: { name: true, proposalPrices: true } } },
      })
    : null;
  if (!patient) return <PortalUngueltig token={params.token} lang={searchParams.lang} />;
  if (!proposal || !agreementContext(proposal)) {
    return (
      <main className="min-h-screen bg-[#F5F2EE] px-4 py-16 text-center">
        <h1 className="font-display text-3xl text-slate-900">Nicht verfügbar</h1>
        <p className="mt-3 text-slate-600">{ft("Bitte fragen Sie in Ihrer Praxis nach.")}</p>
      </main>
    );
  }
  const ctx = agreementContext(proposal);
  if (!ctx) return null;
  const { text, kasse, eigen, privat } = ctx;
  // Geburtsdatum-Prüfung vor der Bestätigung (S5). Das Geburtsdatum selbst geht nie an den Browser;
  // nur in Demo-Praxen (erfundene Patienten) steht es als Hinweis dabei, sonst käme dort niemand weiter.
  const stamm = await prisma.patient.findUnique({ where: { id: patient.id }, select: { id: true, birthDate: true, practice: { select: { isDemo: true } } } });
  const lage = stamm ? await pruefLage(params.token, stamm) : { status: "noetig" as const };
  const pruefung = {
    status: lage.status,
    url: `/api/portal/${params.token}/pruefung`,
    lang: pickPortalLang(searchParams.lang, (await headers()).get("accept-language")),
    demoDatum: stamm?.practice.isDemo && stamm.birthDate ? stamm.birthDate.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric" }) : null,
  };

  return (
    <main className="min-h-screen bg-[#F5F2EE]" data-testid="vereinbarung">
      {kennung && <PraxisBand k={kennung} />}
      <div className="mx-auto max-w-xl px-4 pb-16 pt-6 sm:pt-10">
        <a href={back} className="ziel min-h-[44px] text-sm text-brand-700 underline">{ft("← Zurück zu Ihrem Behandlungsweg")}</a>
        <h1 className="font-display mt-6 text-4xl leading-tight text-slate-900">Ihre Wahl bestätigen</h1>
        <p className="mt-2 text-slate-600">{ft("Bestätigen Sie hier, dass Sie die Kosteninformation gelesen haben, und welche Möglichkeit Sie wählen. Ihre Praxis sieht Ihre Bestätigung.")}</p>
        <KassenSockel className="mt-5" kasse={kasse} eigen={eigen} kasseZeigen={!privat} labels={{ kasse: "Kasse zahlt", eigen: privat ? "Gesamtbetrag" : "Ihr Anteil" }} />
        <div className="mt-6">
          {proposal.agreedAt ? (
            <div className="rounded-3xl bg-white p-6" data-testid="vereinbarung-fertig">
              <p className="font-display text-2xl text-slate-900">Kosteninformation digital bestätigt</p>
              <p className="mt-2 text-sm text-slate-600">
                Am {proposal.agreedAt.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" })} von {proposal.agreedName}.
              </p>
            </div>
          ) : (
            <SignAgreement postUrl={`/api/portal/${params.token}/vereinbarung/${proposal.id}`} backHref={back} text={text} defaultName={`${patient.firstName} ${patient.lastName}`} pruefung={pruefung} fach={kennung?.fach} />
          )}
        </div>
        <PraxisFussLaden patientId={patient.id} className="mt-8" />
      </div>
    </main>
  );
}
