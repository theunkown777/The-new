import { PraxisFussLaden } from "@/components/PraxisFussLaden";
import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/tokens";
import { buildProposal, resolvePrices, showsJahresvergleich, tageBisStichtag } from "@/lib/proposals";
import { choicesSchema, proposalInputSchema } from "@/lib/proposalSchema";
import { PatientProposalView } from "@/components/PatientProposalView";
import { resolveInstallments } from "@/lib/installments";
import { UI, empfehlungJe, langDir, pickLang, uiFuer, type PatientLang } from "@/lib/patientI18n";
import { uebersetzungsWoerterbuch } from "@/lib/eigeneLeistung";
import { fachText } from "@/lib/fachText";
import { alsEintrag, vergleichsFragen, zweitmeinungHinweis, anspruchAufZweitmeinung } from "@/lib/zweitmeinung";
import { isTherapie, istZahnVorschlag, specialty } from "@/lib/specialties";
import { LESE_LINK_MAX, leseLinksAktiv } from "@/lib/leseLink";
import { erinnernMoeglich } from "@/lib/erinnerungWunsch";
import { moduleSet } from "@/lib/module";

export const dynamic = "force-dynamic";
const BASIS_META: Metadata = {
  title: "Ihr Behandlungsvorschlag",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  // Vorschau beim Teilen per SMS oder E-Mail: neutral, ohne Patienten- oder Praxisdaten.
  openGraph: { title: "Ihr Behandlungsvorschlag", description: "Ihre Möglichkeiten und Ihr Eigenanteil, von Ihrer Praxis.", images: [{ url: "/og/vorschlag.png", width: 1200, height: 630 }] },
};
/** Fach des Vorschlags zu einem gültigen Link (input.fach), für den Seitentitel. Je Aufruf eine kleine Abfrage. */
const fachZumLink = cache(async (token: string): Promise<string | null> => {
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(token)) return null;
  const p = await prisma.treatmentProposal.findUnique({ where: { shareTokenHash: hashToken(token) }, select: { input: true, shareExpiresAt: true } });
  if (!p || !p.shareExpiresAt || p.shareExpiresAt < new Date()) return null;
  const fach = (p.input as { fach?: unknown } | null)?.fach;
  return typeof fach === "string" ? fach : null;
});
// Titel im Browser in der Sprache der Ansicht; die Vorschau beim Teilen bleibt deutsch und ohne Patienten- oder
// Praxisdaten. Beides in den Wörtern des Fachs („Ihr Beratungsvorschlag“, „von Ihrer Apotheke“), lib/fachText.ts.
export async function generateMetadata(props: { params: Promise<{ token: string }>; searchParams: Promise<{ lang?: string }> }): Promise<Metadata> {
  const searchParams = await props.searchParams;
  const lang = pickLang(searchParams.lang, (await headers()).get("accept-language"));
  const fach = await fachZumLink((await props.params).token);
  return {
    ...BASIS_META,
    title: uiFuer(lang, false, fach).pageTitle,
    openGraph: { ...BASIS_META.openGraph, title: fachText("Ihr Behandlungsvorschlag", fach), description: fachText("Ihre Möglichkeiten und Ihr Eigenanteil, von Ihrer Praxis.", fach) },
  };
}

function Expired({ lang }: { lang: PatientLang }) {
  const t = UI[lang];
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center" lang={lang} dir={langDir(lang)}>
      <h1 className="text-xl font-semibold text-slate-900">{t.expiredTitle}</h1>
      <p className="mt-3 text-slate-600">{t.expiredText}</p>
    </main>
  );
}

// Öffentliche Ansicht für den Patienten. Gezeigt werden nur Vorname,
// Praxisname und die Optionen, keine Geburtsdaten oder Kassendaten.
export default async function PatientLinkPage(props: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const params = await props.params;
  const searchParams = await props.searchParams;
  // Sprache: `?lang=`, sonst die bevorzugte Sprache des Browsers, sonst Deutsch.
  const lang = pickLang(searchParams.lang, (await headers()).get("accept-language"));
  if (!/^[A-Za-z0-9_-]{20,128}$/.test(params.token)) return <Expired lang={lang} />;
  const proposal = await prisma.treatmentProposal.findUnique({
    where: { shareTokenHash: hashToken(params.token) },
    include: {
      patient: { select: { firstName: true } },
      practice: { select: { name: true, proposalPrices: true, installments: true, zusatzmodule: true } },
    },
  });
  if (!proposal || !proposal.shareExpiresAt || proposal.shareExpiresAt < new Date()) return <Expired lang={lang} />;

  const input = proposalInputSchema.safeParse(proposal.input);
  const saved = choicesSchema.safeParse(proposal.choices);
  if (!input.success) return <Expired lang={lang} />;

  if (!proposal.patientViewedAt) {
    await prisma.treatmentProposal.update({ where: { id: proposal.id }, data: { patientViewedAt: new Date() } });
  }

  const items = buildProposal(input.data, resolvePrices(proposal.practice.proposalPrices)).filter((i) => i.options.length > 0);
  const dental = istZahnVorschlag(input.data.fach);
  const texte = items.flatMap((i) => [i.title, ...i.options.map((o) => o.name)]);
  // Pilot-Kern (F7): Zweitmeinung und Lese-Link nur mit dem passenden Zusatzmodul (lib/module.ts). Die Bedenkzeit-Erinnerung ist Kern.
  const m = moduleSet(proposal.practice);
  const zweitmeinungen = m.has("zweitmeinung") ? await prisma.zweitmeinung.findMany({ where: { proposalId: proposal.id }, orderBy: { createdAt: "asc" } }) : [];
  // Die Sprachwahl gibt es für jedes Fach. Bezeichnungen, die nur auf Deutsch vorliegen (Angebote der
  // Arztpraxen), bleiben deutsch; die Ansicht weist dann selbst darauf hin.
  const patientChoices = choicesSchema.safeParse(proposal.patientChoices);
  const now = new Date();
  // Ohne Modul „leselink“ keine neuen Lese-Links; vorhandene aktive Links bleiben sichtbar und widerrufbar (lib/module.ts, Ausnahme).
  const leseLinks = await leseLinksAktiv(proposal.id, now);
  const leselinkAn = m.has("leselink");

  return (
    <>
    <PatientProposalView
      token={params.token}
      practiceName={proposal.practice.name}
      firstName={proposal.patient.firstName}
      items={items}
      patient={input.data.patient}
      initialChoices={patientChoices.success ? patientChoices.data : {}}
      empfehlung={empfehlungJe(items, saved.success ? saved.data : {})}
      alreadyResponded={proposal.patientResponse}
      showJahresvergleich={showsJahresvergleich(now)}
      tageBisStichtag={tageBisStichtag(now)}
      expiresAt={proposal.shareExpiresAt.toISOString()}
      installments={resolveInstallments(proposal.practice.installments)}
      lang={lang}
      dental={dental}
      zusatz={uebersetzungsWoerterbuch(input.data.med?.custom, lang)}
      therapie={isTherapie(specialty(input.data.fach))}
      fach={input.data.fach}
      arztDativ={specialty(input.data.fach)?.arztDativ}
      zweitmeinung={
        m.has("zweitmeinung")
          ? {
              apiUrl: `/api/p/${params.token}/zweitmeinung`,
              eintraege: zweitmeinungen.map(alsEintrag),
              hinweis: zweitmeinungHinweis(texte, dental, input.data.fach),
              anspruch: !!anspruchAufZweitmeinung(texte),
              fragen: vergleichsFragen(dental, input.data.fach),
            }
          : undefined
      }
      pdfUrl={`/api/p/${params.token}/pdf`}
      share={leselinkAn || leseLinks.length > 0 ? { apiUrl: `/api/p/${params.token}/lesen`, links: leseLinks, max: LESE_LINK_MAX, neuErlaubt: leselinkAn } : undefined}
      remind={erinnernMoeglich(proposal.status) ? { apiUrl: `/api/p/${params.token}/erinnern`, am: proposal.erinnernAm?.toISOString() ?? null } : undefined}
    />
    <PraxisFussLaden practiceId={proposal.practiceId} className="mx-auto max-w-xl px-4 pb-10 pt-2" />
    </>
  );
}
