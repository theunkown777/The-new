import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildKosteninfoPdf } from "@/lib/pdf";
import { pdfDateiname } from "@/lib/pdfDatei";
import {
  ABGEWAEHLT,
  PLUS_ZUZAHLUNG,
  PROPOSAL_STATUS_LABELS,
  aufpreisGegenBasis,
  aufpreisText,
  buildProposal,
  chosenOption,
  eigenSpaeter,
  erstattungFalls,
  formatEuro,
  money,
  nurZuzahlung,
  resolvePrices,
  summarize,
  summeOhneZuzahlung,
  typeLabelOf,
  zuzahlungHinweisText,
  zuzahlungLage,
  zuzahlungSummeText,
} from "@/lib/proposals";
import { ZUZAHLUNG_TITEL } from "@/lib/zuzahlung";
import { istZahnVorschlag } from "@/lib/specialties";
import { choicesSchema, vorschlagLesen } from "@/lib/proposalSchema";
import { pruefVermerk } from "@/lib/portalPruefung";
import { istOhneAkte } from "@/lib/ohneAkte";

const TZ = "Europe/Berlin";
const zeit = (d: Date) => d.toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short", timeZone: TZ });

/** Die Beträge des Nachweises entstehen beim Erstellen neu, aus den Regeln und Preisen von heute. */
const berechnetHinweis = (d: Date) =>
  `Berechnet am ${d.toLocaleDateString("de-DE", { timeZone: TZ })} nach den heutigen Regeln und Preisen der Praxis. Was beim Speichern galt, steht im gespeicherten Schreiben.`;

// Nachweis „Kosteninformation“ als PDF für die Karteikarte (auch ohne digitale Bestätigung des Patienten).
export async function GET(_req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Nicht angemeldet" }, { status: 401 });
  const p = await prisma.treatmentProposal.findFirst({
    where: { id: params.id, practiceId: session.user.practiceId },
    include: { patient: true, practice: { select: { name: true, proposalPrices: true } } },
  });
  if (!p) return NextResponse.json({ error: "Vorschlag nicht gefunden" }, { status: 404 });
  const input = vorschlagLesen(p);
  const choices = choicesSchema.safeParse(p.choices);
  if (!input.success || !choices.success) return NextResponse.json({ error: "Die gespeicherten Befunddaten sind ungültig." }, { status: 422 });

  const items = buildProposal(input.data, resolvePrices(p.practice.proposalPrices));
  const pat = input.data.patient;
  const wahlPatient = choicesSchema.safeParse(p.agreedChoices ?? p.patientChoices).data ?? null;
  const name = (key: string, id: string) => {
    const it = items.find((x) => x.key === key);
    if (it && id === ABGEWAEHLT) return `${it.where}: ${it.title} nicht gewünscht`;
    const o = it?.options.find((x) => x.id === id);
    return it && o ? `${it.where}: ${o.name}` : null;
  };
  const entschieden = p.status === "ANGENOMMEN";
  const privat = pat.insurance === "PKV";
  const wort = privat ? "Gesamtbetrag" : "Eigenanteil";
  // Aufpreis gegenüber der Kassen- bzw. Basisleistung, dieselbe Regel wie in Ansicht und Schreiben
  const ctx = { zahn: istZahnVorschlag(input.data.fach), alle: items };
  const aufpreis = (it: (typeof items)[number], o: (typeof items)[number]["options"][number]) => {
    const a = aufpreisGegenBasis(it, o, pat, ctx);
    return a ? aufpreisText(a) : undefined;
  };
  // Gesetzliche Zuzahlung, für 2026 gerechnet: der höhere Betrag ab 1.1.2027 steht daneben
  const spaeter = (o: (typeof items)[number]["options"][number]) => {
    const s = eigenSpaeter(o, pat);
    return s ? `${s.bei} ca. ${formatEuro(s.eigen)}` : undefined;
  };
  const punkte = items
    .filter((it) => it.options.length)
    .map((it) => {
      const praxis = chosenOption(it, choices.data);
      return {
        wo: it.where,
        titel: it.title,
        optionen: it.options.map((o) => ({
          name: o.name,
          art: typeLabelOf(o, pat.insurance),
          eigen: nurZuzahlung(o, pat) ? "" : formatEuro(money(o, pat).eigen),
          eigenSpaeter: spaeter(o),
          wort,
          aufpreis: aufpreis(it, o),
          einordnung: o.einordnung,
          markierung: [
            // „vorgemerkt“ heißt nur, was die Praxis ausdrücklich angeklickt hat; das Regelwerk selbst hebt nichts hervor.
            o.id === praxis?.id && (entschieden || choices.data[it.key]) ? (entschieden ? "vereinbart" : "geplant") : "",
            wahlPatient?.[it.key] === o.id ? "vom Patienten gewählt" : "",
          ].filter(Boolean).join(", "),
        })),
      };
    });
  const verlauf = [
    p.shareCreatedAt && { was: "Persönlicher Link für den Patienten erzeugt", wann: zeit(p.shareCreatedAt) },
    p.patientViewedAt && { was: "Vom Patienten geöffnet", wann: zeit(p.patientViewedAt) },
    p.patientRespondedAt && { was: p.patientResponse === "RUECKRUF" ? "Patient bittet um Rückruf" : "Rückmeldung des Patienten mit Auswahl", wann: zeit(p.patientRespondedAt) },
    p.agreedGeprueftAt && { was: "Geburtsdatum im Portal bestätigt", wann: zeit(p.agreedGeprueftAt) },
    p.agreedAt && { was: `Kosteninformation digital bestätigt${p.agreedGeprueftAt ? "" : " (ohne Geburtsdatum-Prüfung)"}`, wann: zeit(p.agreedAt) },
    p.vereinbarungPapierAt && { was: `Schriftliche Vereinbarung auf Papier vermerkt${p.vereinbarungPapierVon ? ` (${p.vereinbarungPapierVon})` : ""}`, wann: zeit(p.vereinbarungPapierAt) },
  ].filter((x): x is { was: string; wann: string } => !!x);

  const summe = summarize(items, choices.data, pat);
  const plus = summeOhneZuzahlung(items, choices.data, pat) ? PLUS_ZUZAHLUNG : "";
  const zz = zuzahlungLage(items, choices.data, pat);
  const pdf = await buildKosteninfoPdf({
    practiceName: p.practice.name,
    patientName: istOhneAkte(p.patient) ? `Kürzel ${p.patient.lastName} (ohne Akte)` : `${p.patient.firstName} ${p.patient.lastName}`,
    patientBirthDate: p.patient.birthDate ? p.patient.birthDate.toLocaleDateString("de-DE", { timeZone: TZ }) : null,
    proposalDate: p.createdAt.toLocaleDateString("de-DE", { timeZone: TZ }),
    status: PROPOSAL_STATUS_LABELS[p.status] ?? p.status,
    punkte,
    summe: `${formatEuro(summe.eigen)}${plus}`,
    summeSpaeter: zuzahlungSummeText(zz, plus),
    zuzahlungHinweis: zz && `${ZUZAHLUNG_TITEL}: ${zuzahlungHinweisText(zz)}`,
    summeHinweis: entschieden ? `${wort} der vereinbarten Versorgung` : `${wort} nach Planung der Praxis; wo nichts vorgemerkt ist, mit der Kassen- bzw. Regelleistung gerechnet`,
    erstattungHinweis: erstattungFalls(pat, summe.erstattet) ?? (privat ? "Wie viel die Versicherung erstattet, hängt vom Tarif ab." : null),
    berechnetHinweis: berechnetHinweis(new Date()),
    verlauf,
    patientWahl: wahlPatient ? Object.entries(wahlPatient).map(([k, v]) => name(k, v)).filter(Boolean).join(" · ") || null : null,
    patientNotiz: p.patientNote,
    signed: p.agreedAt
      ? {
          at: zeit(p.agreedAt),
          name: p.agreedName ?? "",
          text: p.agreedText ?? "",
          pruefung: pruefVermerk(p.agreedGeprueftAt),
          png: p.agreedSignature?.startsWith("data:image/png;base64,") ? Buffer.from(p.agreedSignature.split(",")[1], "base64") : null,
        }
      : null,
    erstelltAm: zeit(new Date()),
    erstelltVon: session.user.name ?? "Praxis",
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${pdfDateiname("kosteninformation", p.id)}"`, "Cache-Control": "no-store" },
  });
}
