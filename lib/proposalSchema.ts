import { z } from "zod";
import {
  ABGEWAEHLT,
  FINDINGS,
  LEER_MEDIZIN,
  LEER_ZAHN,
  GLOBAL_FINDINGS,
  PRICE_DEFS,
  PROPOSAL_STATUSES,
  buildLetter,
  buildProposal,
  isValidTooth,
  istFreiwillig,
  mitZuzahlungJahr,
  summarize,
  type FindingCode,
  type GlobalCode,
  type Prices,
  type ProposalInput,
} from "@/lib/proposals";
import { istZahnVorschlag } from "@/lib/specialties";
import { SPECIALTY_IDS, isDental } from "@/lib/specialties";
import { leistungUebersetzungenSchema } from "@/lib/eigeneLeistung";
import { ANZAHL_MAX, ANZAHL_MIN } from "@/lib/verordnungsmenge";

export const customOfferSchema = z.object({
  id: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  anlass: z.string().trim().min(2).max(80),
  name: z.string().trim().min(2).max(120),
  price: z.number().min(0).max(100000),
  kasse: z.boolean().optional(),
  kasseWenn: z.string().trim().max(300).optional(),
  nutzen: z.string().trim().max(300).optional(),
  benefits: z.array(z.string().trim().max(120)).max(6).optional(),
  /** Übersetzungen von Name und Hinweis (lib/eigeneLeistung.ts): Patienten sehen nur geprüfte. */
  uebersetzungen: leistungUebersetzungenSchema.optional(),
});

const findingCodes = Object.keys(FINDINGS) as [FindingCode, ...FindingCode[]];
const globalShape = Object.fromEntries(
  (Object.keys(GLOBAL_FINDINGS) as GlobalCode[]).map((k) => [k, z.boolean().optional()])
) as Record<GlobalCode, z.ZodOptional<z.ZodBoolean>>;

export const proposalInputSchema = z.object({
  teeth: z.record(
    z.string().refine((t) => /^\d{2}$/.test(t) && isValidTooth(Number(t)), "Ungültige Zahnnummer"),
    z.enum(findingCodes)
  ),
  globals: z.object(globalShape),
  patient: z.object({
    age: z.number().int().min(0).max(120).nullable(),
    insurance: z.enum(["GKV", "PKV"]),
    bonusYears: z.union([z.literal(0), z.literal(5), z.literal(10)]),
    haertefall: z.boolean(),
    erstattungProzent: z.number().min(0).max(100),
    zuschussJahr: z.union([z.literal(2026), z.literal(2027)]).optional(),
    /** Gesetzliche Zuzahlung: erste Behandlung (Hilfsmittel: Abgabe, Arzneimittel: Einlösung) bis 31.12.2026 oder ab 1.1.2027. */
    zuzahlungJahr: z.union([z.literal(2026), z.literal(2027)]).optional(),
  }),
  fach: z.enum(SPECIALTY_IDS as unknown as [string, ...string[]]).optional(),
  anlaesse: z.array(z.string().max(60)).max(50).optional(),
  /** Zahl der Behandlungen auf der Verordnung je Anlass (lib/verordnungsmenge.ts). */
  anzahl: z.record(z.string().max(60), z.number().int().min(ANZAHL_MIN).max(ANZAHL_MAX)).optional(),
  med: z
    .object({
      prices: z.record(z.string().max(60), z.number().min(0).max(100000)).optional(),
      custom: z.array(customOfferSchema).max(100).optional(),
    })
    .optional(),
});

/**
 * Fester Fall für die gesetzliche Zuzahlung (lib/zuzahlung.ts): der gewählte bleibt, sonst gilt der Tag. Beim Anlegen ist das
 * heute, beim Lesen und Ändern der Tag, an dem der Vorschlag erstellt wurde.
 */
export const mitZuzahlungsfall = <T extends ProposalInput>(input: T, tag: Date): T => ({ ...input, patient: mitZuzahlungJahr(input.patient, tag) });

/**
 * Gespeicherten Vorschlag lesen, wie proposalInputSchema.safeParse. Fehlt der Fall für die Zuzahlung (Vorschläge von vor dem
 * 29.12.2026), gilt der Tag, an dem der Vorschlag erstellt wurde: Ein Vorschlag aus dem Dezember zeigt so auch im Januar die
 * Beträge für eine erste Behandlung bis 31.12.2026, zusammen mit der Regel (zuzahlungLage), und nicht still 15 statt 10 €.
 */
export function vorschlagLesen(p: { input: unknown; createdAt: Date }) {
  const r = proposalInputSchema.safeParse(p.input);
  return r.success ? { ...r, data: mitZuzahlungsfall(r.data, p.createdAt) } : r;
}

/**
 * Fach eines neuen Vorschlags kommt vom Server, nicht vom Browser: das Fach der Praxis. Zahnvorschläge speichern wie
 * seit jeher kein fach (lib/specialties.ts istZahnVorschlag), alle anderen ihr Fach. So wird ein Vorschlag ohne fach
 * (etwa aus einem veralteten Tab) in einer Orthopädie nicht still zum Zahnvorschlag.
 */
export function mitPraxisFach<T extends ProposalInput>(input: T, praxisFach: string | null | undefined): T {
  const rest: T = { ...input };
  delete rest.fach;
  if (isDental(praxisFach)) return rest;
  return { ...rest, fach: praxisFach && (SPECIALTY_IDS as readonly string[]).includes(praxisFach) ? praxisFach : "andere" };
}

/** Beim Bearbeiten bleibt das gespeicherte Fach (auch „ohne fach“ = Zahnvorschlag); der Browser ändert es nicht. */
export function mitGespeichertemFach<T extends ProposalInput>(input: T, gespeichert: unknown): T {
  const rest: T = { ...input };
  delete rest.fach;
  const fach = (gespeichert as { fach?: unknown } | null)?.fach;
  return typeof fach === "string" && (SPECIALTY_IDS as readonly string[]).includes(fach) ? { ...rest, fach } : rest;
}

export const choicesSchema = z.record(z.string().max(40), z.string().max(40));
export const proposalStatusSchema = z.enum(PROPOSAL_STATUSES);

export const priceOverridesSchema = z.object(
  Object.fromEntries(PRICE_DEFS.map((d) => [d.key, z.number().min(0).max(100000)])) as Record<
    (typeof PRICE_DEFS)[number]["key"],
    z.ZodNumber
  >
);

/** Optionen, Summen und Patiententext serverseitig aus input + Praxispreisen berechnen. */
/**
 * Ein Vorschlag ohne Position hat für Patienten keinen Inhalt („0 Positionen“, „0 €“).
 * Gibt dann die Meldung zurück, sonst null. Gilt für Speichern und Patientenlink.
 */
export function leererVorschlag(input: ProposalInput, prices: Prices): string | null {
  if (buildProposal(input, prices).length > 0) return null;
  return istZahnVorschlag(input.fach) ? LEER_ZAHN : LEER_MEDIZIN;
}

export function computeProposal(args: {
  input: ProposalInput;
  choices: Record<string, string>;
  prices: Prices;
  patientName: string;
  practiceName: string;
  date: Date;
}) {
  // Fall der gesetzlichen Zuzahlung und der Vertragspreise: der gewählte, sonst der Tag des Schreibens; so passen Summe und
  // Text zusammen
  const patient = mitZuzahlungJahr(args.input.patient, args.date);
  const items = buildProposal({ ...args.input, patient }, args.prices);
  // Nur Wahlen für tatsächlich vorhandene Befunde/Optionen übernehmen.
  const choices: Record<string, string> = {};
  for (const item of items) {
    const c = args.choices[item.key];
    if (c && item.options.some((o) => o.id === c)) choices[item.key] = c;
    // „Nicht gewünscht“ bei freiwilligen Leistungen bleibt erhalten, sonst zählte die Leistung wieder mit.
    else if (c === ABGEWAEHLT && istFreiwillig(item)) choices[item.key] = c;
  }
  const s = summarize(items, choices, patient);
  return {
    choices,
    baseTotalCent: Math.round(s.baseTotal * 100),
    planTotalCent: Math.round(s.planTotal * 100),
    eigenanteilCent: Math.round(s.eigen * 100),
    letterText: buildLetter({
      items,
      choices,
      patient,
      patientName: args.patientName,
      practiceName: args.practiceName,
      fach: args.input.fach,
      date: args.date,
    }),
  };
}
