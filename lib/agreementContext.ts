import type { Prisma } from "@prisma/client";
import { aufpreisGegenBasis, aufpreisText, buildProposal, chosenOption, erstattungSatz, patientAnteile, resolvePrices, summeOhneZuzahlung, zuzahlungLage } from "@/lib/proposals";
import { zuzahlungBei } from "@/lib/zuzahlung";
import { istZahnVorschlag } from "@/lib/specialties";
import { choicesSchema, vorschlagLesen } from "@/lib/proposalSchema";
import { agreementText } from "@/lib/agreement";

/** Erklärung, Kassenanteil und Betrag, den die Praxis berechnet, für die digitale Bestätigung eines Vorschlags. */
export function agreementContext(p: {
  id: string;
  status: string;
  createdAt: Date;
  input: Prisma.JsonValue;
  choices: Prisma.JsonValue;
  patientChoices: Prisma.JsonValue | null;
  practice: { name: string; proposalPrices: Prisma.JsonValue | null };
}) {
  const input = vorschlagLesen(p);
  if (!input.success) return null;
  const items = buildProposal(input.data, resolvePrices(p.practice.proposalPrices)).filter((i) => i.options.length);
  const chosen = choicesSchema.safeParse(p.patientChoices ?? p.choices);
  const choices = chosen.success ? chosen.data : {};
  // Beträge aus Sicht des Patienten: Kasse (nur GKV) und der Betrag, den die Praxis berechnet (PKV: Gesamtbetrag).
  // Eine Erstattung durch Tarif oder Zusatzversicherung ist nicht Teil der Bestätigung (F2).
  const { kasse, eigen } = patientAnteile(items, choices, input.data.patient);
  const privat = input.data.patient.insurance === "PKV";
  // Gesetzliche Zuzahlung am Jahreswechsel: nur, wenn der Betrag der gewählten Leistung vom Tag abhängt
  const zz = zuzahlungLage(items, choices, input.data.patient);
  const zuzahlung =
    zz && zz.summe[2027] - zz.summe[2026] >= 0.5
      ? { gilt: zuzahlungBei(zz.fall.art, zz.fall.jahr), spaeter: zz.fall.jahr === 2026 ? { bei: zuzahlungBei(zz.anders.art, zz.anders.jahr), eigen: zz.summe[2027] } : null }
      : null;
  // Aufpreis gegenüber der Kassen- bzw. Basisleistung in Klammern hinter der Wahl (ohne Schlusspunkt in der Klammer).
  const ctx = { zahn: istZahnVorschlag(input.data.fach), alle: items };
  const text = agreementText({
    practiceName: p.practice.name,
    date: p.createdAt.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" }),
    choices: items.flatMap((i) => {
      const o = chosenOption(i, choices);
      if (!o) return [];
      const a = aufpreisGegenBasis(i, o, input.data.patient, ctx);
      return [`${i.where}: ${o.name}${a ? ` (${aufpreisText(a).replace(/\.$/, "")})` : ""}`];
    }),
    kasse,
    eigen,
    privat,
    zusatz: !privat && erstattungSatz(input.data.patient) != null,
    zuzahlung,
    plusZuzahlung: summeOhneZuzahlung(items, choices, input.data.patient),
    fach: input.data.fach,
  });
  return { text, kasse, eigen, choices, privat };
}
