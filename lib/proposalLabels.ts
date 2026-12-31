import { formatEuro } from "@/lib/proposals";

// Badge-Farben je Vorschlagsstatus, analog zu den Berichts-Badges.
export const PROPOSAL_STATUS_BADGE: Record<string, string> = {
  ENTWURF: "bg-amber-100 text-amber-700",
  BESPROCHEN: "bg-brand-50 text-brand-700",
  ANGENOMMEN: "bg-green-100 text-green-700",
  ABGELEHNT: "bg-slate-100 text-slate-600",
};

/**
 * Beträge einer Zeile in der Vorschlagsliste (/proposals): „Plan 2.450 € · Eigenanteil 1.950 €“.
 * Gibt es bei einem Punkt eine Selbstzahlerleistung, zählt der gespeicherte Plan die Kassenleistung nicht mit (summarize,
 * lib/proposals.ts). Der Eigenanteil enthält sie: bei gesetzlich Versicherten die Zuzahlung, bei privat Versicherten den
 * ganzen Preis. Liegt der Plan deshalb unter dem Eigenanteil, steht nur der Eigenanteil da. Ebenso bei einem Plan von
 * 0 €: Meist ist dann für die Kassenleistung kein Preis hinterlegt, und „Plan 0 €“ sähe wie ein echter Preis aus.
 */
export function betraegeText(p: { planTotalCent: number; eigenanteilCent: number }): string {
  const eigen = `Eigenanteil ${formatEuro(p.eigenanteilCent / 100)}`;
  if (p.planTotalCent === 0 || p.planTotalCent < p.eigenanteilCent) return eigen;
  return `Plan ${formatEuro(p.planTotalCent / 100)} · ${eigen}`;
}
