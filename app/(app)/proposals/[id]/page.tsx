import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PROPOSAL_STATUS_LABELS, buildProposal, resolvePrices } from "@/lib/proposals";
import { choicesSchema, proposalInputSchema } from "@/lib/proposalSchema";
import { PROPOSAL_STATUS_BADGE } from "@/lib/proposalLabels";
import { ProposalEditor } from "@/components/ProposalEditor";
import { PatientLinkPanel } from "@/components/PatientLinkPanel";
import { leseLinkVermerk } from "@/lib/leseLink";
import { patientLinkState } from "@/lib/patientLink";
import { pruefVermerk } from "@/lib/portalPruefung";
import { fachWoerter, vereinbarungFuer } from "@/lib/fachprofile";
import { vereinbarungStand, vermerkZeit } from "@/lib/vereinbarung";
import { VorschlagAnnehmen, VorschlagVermerk } from "@/components/VorschlagVermerk";
import { VereinbarungDruckenLink } from "@/components/VereinbarungDruckenLink";
import { modulAn } from "@/lib/module";
import { istEndgueltig, patientWahlGueltig, vorschlagStand, wahlWeichtAb } from "@/lib/vorschlagStand";
import { eingangNochOffen } from "@/lib/eingang";
import { VorschlagStandZeile } from "@/components/VorschlagStandZeile";

import { praxisText } from "@/lib/praxisFach";
export default async function ProposalDetailPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ qr?: string }> }) {
  const ft = await praxisText();
  const params = await props.params;
  const qrSofort = (await props.searchParams).qr === "1";
  const session = await getServerSession(authOptions);

  const proposal = await prisma.treatmentProposal.findFirst({
    where: { id: params.id, practiceId: session!.user.practiceId },
    include: {
      patient: { select: { id: true, firstName: true, lastName: true, insuranceType: true, birthDate: true, externalId: true, geschlecht: true, ohneAkte: true } },
      author: { select: { name: true } },
      practice: { select: { name: true, proposalPrices: true, specialty: true, zusatzmodule: true } },
      // Nur, was die Patientin bzw. der Patient ausdrücklich geteilt hat.
      zweitmeinungen: { where: { geteiltAt: { not: null } }, orderBy: { createdAt: "asc" } },
      // Lese-Links für Vertrauenspersonen: nur, dass es sie gibt (nie für wen).
      leseLinks: { select: { expiresAt: true, revokedAt: true } },
    },
  });
  if (!proposal) notFound();

  const input = proposalInputSchema.safeParse(proposal.input);
  const choices = choicesSchema.safeParse(proposal.choices);
  const p = proposal.patient;
  const w = fachWoerter(proposal.practice.specialty);
  const stand = vereinbarungStand(proposal);
  // Geteilte Zweitmeinungen nur mit dem Modul „zweitmeinung“: Ohne Modul kann der Patient die Freigabe im Portal nicht zurücknehmen,
  // darum zeigt die Praxis sie dann auch nicht (die Daten bleiben gespeichert).
  const zweitmeinungen = modulAn(proposal.practice, "zweitmeinung") ? proposal.zweitmeinungen : [];
  // Etiketten: Salbei nur für Erledigt.
  const erledigtEtikett = <span className="shrink-0 rounded-full bg-salbei-100 px-2.5 py-0.5 text-xs font-medium text-salbei-800">✓ Erledigt</span>;
  const offenEtikett = <span className="shrink-0 rounded-full bg-papier-2 px-2.5 py-0.5 text-xs font-medium text-tinte">Offen</span>;
  const items = input.success ? buildProposal(input.data, resolvePrices(proposal.practice.proposalPrices)) : [];
  const linkState = patientLinkState(proposal, items);
  const offen = proposal.status === "ENTWURF" || proposal.status === "BESPROCHEN";
  // Annehmen direkt unter dem Papier-Vermerk nur, wenn Planung und Wahl des Patienten übereinstimmen. Sonst entscheidet
  // die Praxis oben im Vorschlag („Wahl … annehmen“ oder „Mit Ihrer Planung annehmen“): Das Blatt zeigt die Wahl des Patienten.
  const wahlAbweichend =
    choices.success &&
    wahlWeichtAb(items, choices.data, patientWahlGueltig(items, choicesSchema.safeParse(proposal.agreedChoices).data, choicesSchema.safeParse(proposal.patientChoices).data));
  // Angenommen oder abgelehnt hakt „Möchte besprechen“ im Eingang ab, einen Rückruf-Wunsch nicht (lib/eingang.ts).
  const rueckrufOffen = istEndgueltig(proposal.status) && (await eingangNochOffen(session!.user.practiceId, ["VORSCHLAG_RUECKRUF"], proposal.id));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-slate-900">
            {p.ohneAkte ? "Schnellvorschlag" : "Vorschlag für"}{" "}
            <Link href={`/patients/${p.id}`} className="hover:underline">
              {p.ohneAkte ? `${p.lastName} (ohne Akte)` : `${p.firstName} ${p.lastName}`}
            </Link>
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {proposal.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })} · von {proposal.author.name} · zuletzt geändert{" "}
            {proposal.updatedAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-medium ${PROPOSAL_STATUS_BADGE[proposal.status]}`}>
          {PROPOSAL_STATUS_LABELS[proposal.status]}
        </span>
      </div>

      {/* Stand auf einen Blick: was erledigt ist und wohin der nächste Schritt führt (nur Pilot-Kern, keine Zusatzmodule). */}
      {proposal.status !== "ABGELEHNT" && (
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white px-4 py-2.5">
          <VorschlagStandZeile stand={vorschlagStand(proposal)} />
        </div>
      )}

      {rueckrufOffen && (
        <p className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900" role="status" data-testid="rueckruf-offen">
          Rückruf noch offen im <Link href="/eingang" className="font-medium underline">Eingang</Link>.
        </p>
      )}

      {input.success && choices.success ? (
        <ProposalEditor
          patients={[{ ...p, birthDate: p.birthDate?.toISOString() ?? null }]}
          prices={resolvePrices(proposal.practice.proposalPrices)}
          practiceName={proposal.practice.name}
          existing={{
            id: proposal.id,
            patientId: p.id,
            status: proposal.status,
            input: input.data,
            choices: choices.data,
            patientChoices: choicesSchema.safeParse(proposal.patientChoices).data,
            agreedChoices: choicesSchema.safeParse(proposal.agreedChoices).data,
            patientFirstName: p.firstName,
          }}
        />
      ) : (
        <div className="card text-sm text-red-700">Die gespeicherten Befunddaten sind ungültig.</div>
      )}

      <div className="mt-6">
        {input.success && <PatientLinkPanel proposalId={proposal.id} state={linkState} firstName={p.firstName} sofort={qrSofort && !linkState.active} />}
        {proposal.leseLinks.length > 0 && (
          <p className="mt-2 text-xs text-slate-500" data-testid="lese-link-vermerk">{leseLinkVermerk(proposal.leseLinks)}</p>
        )}
      </div>

      {input.success && (
        <section className="card mt-6 flex flex-wrap items-center justify-between gap-3" data-testid="nachweis">
          <div className="max-w-2xl">
            <h2 className="font-medium text-slate-900">Nachweis für die Karteikarte</h2>
            <p className="mt-1 text-sm text-slate-600">
              {ft("Ein Blatt mit allen gezeigten Möglichkeiten und Eigenanteilen, wann der Patient sie gesehen und was er gewählt hat. Als PDF in Ihre Praxissoftware ablegen, auch ohne Anbindung.")}
            </p>
          </div>
          <a href={`/api/proposals/${proposal.id}/nachweis`} className="btn-secondary" data-testid="nachweis-pdf">
            Kosteninformation als PDF
          </a>
        </section>
      )}

      {zweitmeinungen.length > 0 && (
        <section className="card mt-6" data-testid="zweitmeinung-praxis">
          <h2 className="font-display text-2xl text-slate-900">Zweitmeinung, {w.vonPerson} geteilt</h2>
          <p className="mt-1 text-sm text-slate-600">
            {p.firstName} hat ein anderes Angebot neben diesen Vorschlag gelegt und mit Ihnen geteilt. Ein guter Anlass für ein kurzes Gespräch über Umfang, Material und
            Nachsorge, nicht nur über den Preis.
          </p>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {zweitmeinungen.map((z) => (
              <li key={z.id} className="flex flex-wrap items-start justify-between gap-3 py-2">
                <span>
                  <span className="block text-slate-900">{z.praxis || ft("Andere Praxis")}: {z.leistung}</span>
                  {z.notiz && <span className="block text-xs italic text-slate-500">„{z.notiz}“</span>}
                  <span className="block text-xs text-slate-500">geteilt am {z.geteiltAt!.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}</span>
                </span>
                <span className="text-right tabular-nums">
                  <span className="block font-medium text-slate-900">Eigenanteil {(z.eigenanteilCent / 100).toLocaleString("de-DE", { maximumFractionDigits: 0 })} €</span>
                  {z.gesamtCent != null && <span className="block text-xs text-slate-500">gesamt {(z.gesamtCent / 100).toLocaleString("de-DE", { maximumFractionDigits: 0 })} €</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {proposal.status !== "ABGELEHNT" && (
        // Kosteninformation und Vereinbarung (F1): digitale Bestätigung des Patienten und schriftliche Vereinbarung
        // auf Papier getrennt. Den Papier-Vermerk setzt die Praxis von Hand; Sorrida prüft das Papier nicht.
        <section id="vereinbarung" className="card mt-6" data-testid="vereinbarung-karte">
          <h2 className="font-display text-2xl text-slate-900">Kosteninformation und Vereinbarung</h2>
          <ul className="mt-3 divide-y divide-linie">
            <li className="flex flex-wrap items-start gap-3 py-3" data-testid="zeile-digital">
              {stand.digital ? erledigtEtikett : offenEtikett}
              <div className="min-w-0 flex-1 text-sm text-slate-800">
                {stand.digital ? (
                  <>
                    <p className="font-semibold text-slate-900">Kosteninformation bestätigt (digital)</p>
                    <p className="mt-0.5">
                      am {vermerkZeit(stand.digital.am)} von <b>{stand.digital.name}</b>{" "}
                      {stand.digital.weg === "TABLET" ? "am Empfangs-Tablet" : ft("auf dem Behandlungsweg (Patientenseite)")}.
                    </p>
                    {/* Geburtsdatum-Prüfung im Portal (S5): Die Praxis sieht, ob vor der Bestätigung geprüft wurde. Am Tablet steht die Person in der Praxis. */}
                    {stand.digital.geprueftAm ? (
                      <p className="mt-1 text-slate-700" data-testid="einverstaendnis-pruefung">✓ {pruefVermerk(stand.digital.geprueftAm)}.</p>
                    ) : stand.digital.weg !== "TABLET" ? (
                      <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900" data-testid="einverstaendnis-pruefung">
                        <b>Ohne Geburtsdatum-Prüfung bestätigt.</b> Wer den persönlichen Link hatte, konnte bestätigen. Prüfen Sie beim Unterschreiben auf Papier, wer unterschreibt.{" "}
                        {!proposal.patient.birthDate && (
                          <>
                            Bitte das <Link href={`/patients/${proposal.patient.id}#kontakt`} className="underline">Geburtsdatum in der Akte nachtragen</Link>, dann wird es künftig vor jeder Bestätigung abgefragt.
                          </>
                        )}
                      </p>
                    ) : null}
                    {proposal.agreedSignature?.startsWith("data:image/png;base64,") && (
                      <figure className="mt-3">
                        <figcaption className="text-xs text-slate-600">Gezeichnet (frühere Version)</figcaption>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={proposal.agreedSignature} alt={`Gezeichnet von ${proposal.agreedName}`} className="mt-1 h-24 rounded-xl border border-linie bg-white p-2" />
                      </figure>
                    )}
                  </>
                ) : (
                  <>
                    <p className="font-semibold text-slate-900">Kosteninformation bestätigt (digital): noch nicht</p>
                    <p className="mt-0.5 text-xs text-slate-600">Geht über den Patienten-Link im Portal oder am Empfangs-Tablet.</p>
                  </>
                )}
              </div>
            </li>
            <li className="flex flex-wrap items-start gap-3 py-3" data-testid="zeile-papier">
              {stand.papier ? erledigtEtikett : stand.noetig ? offenEtikett : null}
              <div className="min-w-0 flex-1 space-y-2 text-sm text-slate-800">
                {stand.papier ? (
                  <>
                    <p className="font-semibold text-slate-900">Schriftliche Vereinbarung: auf Papier vermerkt</p>
                    <VorschlagVermerk proposalId={proposal.id} vermerk="papier" am={stand.papier.am.toISOString()} von={stand.papier.von} />
                    {offen && !wahlAbweichend && <VorschlagAnnehmen proposalId={proposal.id} />}
                    {offen && wahlAbweichend && (
                      <p className="text-xs text-slate-600" data-testid="vorschlag-annehmen-oben">
                        Ihre Planung weicht von der Wahl {w.desPerson} ab. Bitte oben im Vorschlag entscheiden, womit Sie annehmen.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div>
                      <p className="font-semibold text-slate-900">Schriftliche Vereinbarung: offen</p>
                      <p className="mt-0.5">{ft("Vor der Behandlung auf Papier unterschreiben lassen. Danach hier vermerken.")}</p>
                      {!stand.noetig && (
                        <p className="mt-0.5 text-xs text-slate-600">
                          Gewählt ist nur die Kassen- oder Basisleistung. Wählt {w.derPerson} mehr, ist vorher meist eine schriftliche Vereinbarung nötig.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-start gap-3">
                      <VereinbarungDruckenLink proposalId={proposal.id} />
                      <VorschlagVermerk proposalId={proposal.id} vermerk="papier" am={null} von={null} />
                    </div>
                    <p className="text-xs text-slate-600">Prüfen Sie, ob das Blatt alle Angaben Ihrer {vereinbarungFuer(proposal.practice.specialty)} enthält.</p>
                  </>
                )}
              </div>
            </li>
          </ul>
          <p className="mt-3 border-t border-linie pt-3 text-sm text-slate-700">
            {ft("Die digitale Bestätigung ersetzt nicht die schriftliche Vereinbarung. Diese vor der Behandlung in der Praxis auf Papier unterschreiben lassen.")}
          </p>
          {proposal.status === "ANGENOMMEN" && proposal.patient.externalId && (
            <a href={`/api/gdt?art=vorschlag&id=${proposal.id}`} className="btn-secondary mt-3 inline-block" data-testid="gdt-export">
              {ft("Als GDT-Datei für die Praxissoftware")}
            </a>
          )}
        </section>
      )}

      {proposal.status === "ANGENOMMEN" && proposal.eigenanteilCent > 0 && (
        // Haken „In der Praxissoftware abgerechnet“ (F5): zählt für die Abrechnungsprüfung wie eine Rechnung in Sorrida.
        <section id="abgerechnet" className="card mt-6" data-testid="vorschlag-abgerechnet">
          <h2 className="font-medium text-slate-900">Abrechnung</h2>
          <div className="mt-2">
            <VorschlagVermerk
              proposalId={proposal.id}
              vermerk="pvs"
              am={proposal.pvsAbgerechnetAt ? proposal.pvsAbgerechnetAt.toISOString() : null}
              von={proposal.pvsAbgerechnetVon}
            />
          </div>
        </section>
      )}

      {(proposal.status === "ANGENOMMEN" || proposal.status === "ABGELEHNT") && (
        <div className="card mt-6 space-y-2">
          <h2 className="font-medium text-slate-900">{ft("Gespeichertes Patientenschreiben")}</h2>
          <p className="text-xs text-slate-500">Stand beim letzten Speichern, als Nachweis der wirtschaftlichen Aufklärung.</p>
          <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-slate-800">
            {proposal.letterText}
          </pre>
        </div>
      )}
    </div>
  );
}
