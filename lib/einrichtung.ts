import { prisma } from "@/lib/prisma";
import { isDental } from "@/lib/specialties";
import { modulAn } from "@/lib/module";

// Erste Schritte einer neuen Praxis (Liste „Ihre ersten Schritte“ auf der Übersicht, components/Einrichtung.tsx).
// Hier steht nur, was erledigt ist und in welcher Reihenfolge es kommt; die Texte stehen in der Komponente.
// Die Übersicht nutzt denselben Stand, um sich zu vereinfachen, solange ein Kernschritt offen ist
// (app/(app)/dashboard/page.tsx), und um den Rundgang-Hinweis zurückzuhalten (immer nur eine Führung).

/** Drei Kernschritte, nummeriert 1 bis 3, in dieser Reihenfolge. */
export const KERN_SCHRITTE = ["patient", "abschluss", "preise"] as const;
/** Unter „Später“, ohne Zählung. Die Bankverbindung nur mit dem Modul Rechnungen. */
export const SPAETER_SCHRITTE = ["team", "pvs", "ausgang", "bank"] as const;

export type KernSchritt = (typeof KERN_SCHRITTE)[number];
export type SpaeterSchritt = (typeof SPAETER_SCHRITTE)[number];
export type EinrichtungSchritt = KernSchritt | SpaeterSchritt;

export interface EinrichtungOrdnung {
  kern: { id: KernSchritt; nr: number; fertig: boolean }[];
  spaeter: { id: SpaeterSchritt; fertig: boolean }[];
  /** „x von 3 erledigt“: nur die Kernschritte zählen. */
  kernErledigt: number;
  /** Der erste offene Kernschritt: nur er ist ein Knopf. null, wenn alle Kernschritte erledigt sind. */
  ersterOffen: KernSchritt | null;
  /** Mindestens ein Kernschritt ist offen. */
  kernOffen: boolean;
  /** Irgendein Schritt ist offen: Solange steht die Liste auf der Übersicht. */
  offen: boolean;
}

/** Reine Regel: ordnet die Schritte in Kern und „Später“ und findet den ersten offenen Kernschritt. */
export function einrichtungOrdnen(fertig: Partial<Record<EinrichtungSchritt, boolean>>, mitBank: boolean): EinrichtungOrdnung {
  const kern = KERN_SCHRITTE.map((id, i) => ({ id, nr: i + 1, fertig: !!fertig[id] }));
  const spaeter = SPAETER_SCHRITTE.filter((id) => id !== "bank" || mitBank).map((id) => ({ id, fertig: !!fertig[id] }));
  const ersterOffen = kern.find((s) => !s.fertig)?.id ?? null;
  return {
    kern,
    spaeter,
    kernErledigt: kern.filter((s) => s.fertig).length,
    ersterOffen,
    kernOffen: ersterOffen !== null,
    offen: ersterOffen !== null || spaeter.some((s) => !s.fertig),
  };
}

export interface EinrichtungStand extends EinrichtungOrdnung {
  specialty: string | null;
  /** Pilot mit erfundenen Daten (F3): Der erste Patient ist ein erfundener Testpatient. */
  nurTestdaten: boolean;
}

/**
 * Stand der ersten Schritte für die Übersicht. Nur für die Praxisleitung (Rolle admin), nie in Demo- und Gastpraxen:
 * sonst null. Liest nur Zählungen und Felder der Praxis, ändert nichts.
 */
export async function einrichtungStand(practiceId: string, isAdmin: boolean): Promise<EinrichtungStand | null> {
  if (!isAdmin) return null;
  const practice = await prisma.practice.findUnique({
    where: { id: practiceId },
    select: { isDemo: true, specialty: true, iban: true, proposalPrices: true, medPrices: true, customOffers: true, ausgangswert: true, zusatzmodule: true, nurTestdaten: true },
  });
  if (!practice || practice.isDemo) return null;
  const dental = isDental(practice.specialty);
  const [nutzer, einladungen, connector, patienten, berichte, vorschlaege] = await Promise.all([
    prisma.user.count({ where: { practiceId } }),
    prisma.staffInvite.count({ where: { practiceId } }),
    prisma.connectorKey.count({ where: { practiceId, revokedAt: null } }),
    prisma.patient.count({ where: { practiceId } }),
    prisma.report.count({ where: { practiceId } }),
    prisma.treatmentProposal.count({ where: { practiceId } }),
  ]);
  const ordnung = einrichtungOrdnen(
    {
      patient: patienten > 0,
      abschluss: berichte + vorschlaege > 0,
      preise: dental ? practice.proposalPrices != null : practice.medPrices != null || practice.customOffers != null,
      team: nutzer > 1 || einladungen > 0,
      pvs: connector > 0,
      ausgang: practice.ausgangswert != null,
      bank: !!practice.iban,
    },
    // Bankverbindung nur mit dem Modul Rechnungen (lib/module.ts); im Pilot ist es aus.
    modulAn(practice, "rechnungen"),
  );
  return { ...ordnung, specialty: practice.specialty, nurTestdaten: practice.nurTestdaten };
}
