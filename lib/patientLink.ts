import { z } from "zod";

// Patienten-Link: Die Praxis teilt einen Behandlungsvorschlag per Link oder
// QR-Code. Der Patient sieht seine Optionen auf dem eigenen Gerät und meldet
// zurück, was er besprechen möchte. Der Link enthält keine Patientendaten,
// nur ein zufälliges Token; gespeichert wird dessen Hash.

export const PATIENT_LINK_TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Ein Wortpaar für die Rückmeldung des Patienten, überall gleich (Vorschlag, Übersicht, Listen, Eingang, Verlauf):
 * „möchte besprechen“ und „bittet um Rückruf“. Im Satz klein („Anna Meier möchte besprechen“), als Titel groß.
 */
export const RUECKMELDUNG_WORT = { INTERESSE: "möchte besprechen", RUECKRUF: "bittet um Rückruf" } as const;
export const RUECKMELDUNG_TITEL = { INTERESSE: "Möchte besprechen", RUECKRUF: "Bittet um Rückruf" } as const;

/** Wort zur Rückmeldung: RUECKRUF → „bittet um Rückruf“, alles andere (INTERESSE) → „möchte besprechen“. */
export const rueckmeldungWort = (r: string | null | undefined): string => (r === "RUECKRUF" ? RUECKMELDUNG_WORT.RUECKRUF : RUECKMELDUNG_WORT.INTERESSE);
export const rueckmeldungTitel = (r: string | null | undefined): string => (r === "RUECKRUF" ? RUECKMELDUNG_TITEL.RUECKRUF : RUECKMELDUNG_TITEL.INTERESSE);

export const PATIENT_RESPONSE_LABELS: Record<string, string> = { ...RUECKMELDUNG_WORT };

export const patientResponseSchema = z.object({
  response: z.enum(["INTERESSE", "RUECKRUF"]),
  choices: z.record(z.string().max(40), z.string().max(40)).default({}),
  note: z.string().trim().max(500).optional(),
  wantsInstallments: z.boolean().default(false),
});

/** Auswahl des Patienten lesbar machen, z. B. "Zahn 36: Implantat mit Krone". */
export function describePatientChoices(
  items: { key: string; where: string; options: { id: string; name: string }[] }[],
  choices: unknown,
): string[] {
  if (!choices || typeof choices !== "object") return [];
  const c = choices as Record<string, unknown>;
  return items.flatMap((i) => {
    const o = i.options.find((opt) => opt.id === c[i.key]);
    return o ? [`${i.where}: ${o.name}`] : [];
  });
}

export type PatientLinkState = {
  active: boolean;
  expiresAt: string | null;
  viewedAt: string | null;
  response: string | null;
  respondedAt: string | null;
  note: string | null;
  wantsInstallments: boolean;
  choiceLabels: string[];
};

export function patientLinkState(
  p: {
    shareTokenHash: string | null;
    shareExpiresAt: Date | null;
    patientViewedAt: Date | null;
    patientResponse: string | null;
    patientRespondedAt: Date | null;
    patientNote: string | null;
    patientChoices: unknown;
    patientWantsInstallments?: boolean;
  },
  items: Parameters<typeof describePatientChoices>[0],
  now = new Date(),
): PatientLinkState {
  return {
    active: !!p.shareTokenHash && !!p.shareExpiresAt && p.shareExpiresAt > now,
    expiresAt: p.shareExpiresAt?.toISOString() ?? null,
    viewedAt: p.patientViewedAt?.toISOString() ?? null,
    response: p.patientResponse,
    respondedAt: p.patientRespondedAt?.toISOString() ?? null,
    note: p.patientNote,
    wantsInstallments: !!p.patientWantsInstallments,
    choiceLabels: describePatientChoices(items, p.patientChoices),
  };
}
