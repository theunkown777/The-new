// Patientenansicht (components/PatientProposalView.tsx): Ein Kasten je Behandlung. Zusätze stehen unter ihrer Behandlung,
// so wie im Menü der Praxis (components/ProposalEditor.tsx), im Brief (lib/proposals.ts, buildLetter) und auf den
// Fachseiten. Hier wird nur geordnet: Jede Möglichkeit kommt genau einmal vor, keine fällt weg, keine Zahl ändert sich.

import { istBasis, type ProposalItem } from "@/lib/proposals";

export interface PatientBehandlung {
  haupt: ProposalItem;
  /** Zusätze zu dieser Behandlung, Kassenleistungen zuerst, sonst in der Reihenfolge des Vorschlags. */
  zusaetze: ProposalItem[];
}

/** Ein Zusatz ohne seine Hauptposition (z. B. in einem alten Vorschlag) bleibt eine eigene Behandlung. */
export function patientBehandlungen(items: ProposalItem[]): PatientBehandlung[] {
  const behandlungen = new Map<string, PatientBehandlung>();
  for (const i of items) if (!i.zusatz) behandlungen.set(i.key, { haupt: i, zusaetze: [] });
  const ohneHaupt = (i: ProposalItem) => !i.hauptKey || !behandlungen.has(i.hauptKey);
  const kasse = (i: ProposalItem) => i.options.some(istBasis);
  const zusaetze = items.filter((i) => i.zusatz && !ohneHaupt(i));
  for (const z of [...zusaetze.filter(kasse), ...zusaetze.filter((i) => !kasse(i))]) behandlungen.get(z.hauptKey!)!.zusaetze.push(z);
  return items.filter((i) => !i.zusatz || ohneHaupt(i)).map((i) => (i.zusatz ? { haupt: i, zusaetze: [] } : behandlungen.get(i.key)!));
}

/**
 * Reihenfolge fürs Vorlesen (lib/vorlesen.ts), wie in der Ansicht: Der Titel der Behandlung kommt einmal, vor ihren
 * Zusätzen einmal die Überschrift `extras` in der Sprache der Ansicht.
 */
export const vorleseFolge = (behandlungen: PatientBehandlung[], extras: string): ProposalItem[] =>
  behandlungen.flatMap(({ haupt, zusaetze }) => [haupt, ...zusaetze.map((z, i) => ({ ...z, title: i === 0 ? extras : "" }))]);
