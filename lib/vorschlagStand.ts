// Stand eines Vorschlags auf einen Blick (Detailseite, Akte, Patientenliste). Rein, ohne Datenbank.
// Nur Felder, die es schon gibt: Patienten-Link, Rückmeldung, digitale Bestätigung, Papier-Vermerk und
// „In der Praxissoftware abgerechnet“. Zusatzmodule (Rechnungen in Sorrida, Termine) zählen hier nicht mit.

import { vereinbarungNoetig } from "@/lib/vereinbarung";
import { ABGEWAEHLT, chosenOption, type ProposalItem } from "@/lib/proposals";

/** Ziele auf der Detailseite eines Vorschlags (app/(app)/proposals/[id]/page.tsx). */
export const STAND_ANKER = { link: "#patient-link", vereinbarung: "#vereinbarung", abgerechnet: "#abgerechnet" } as const;

export type StandSchrittId = "link" | "geoeffnet" | "rueckmeldung" | "digital" | "papier" | "abgerechnet";

export interface StandSchritt {
  id: StandSchrittId;
  /** Kurzer Name, z. B. „Link gegeben“ */
  titel: string;
  erledigt: boolean;
  /** Schritt ist für diesen Vorschlag nicht nötig (z. B. Papier, wenn nur die Kassenleistung gewählt ist). */
  entfaellt: boolean;
  /** Sprungziel auf der Detailseite; null, wenn es den Bereich dort noch nicht gibt. */
  ziel: string | null;
}

export interface VorschlagStandEingabe {
  status: string;
  baseTotalCent: number;
  planTotalCent: number;
  eigenanteilCent: number;
  shareCreatedAt?: Date | null;
  shareTokenHash?: string | null;
  shareExpiresAt?: Date | null;
  patientViewedAt?: Date | null;
  patientResponse?: string | null;
  agreedAt?: Date | null;
  vereinbarungPapierAt?: Date | null;
  pvsAbgerechnetAt?: Date | null;
}

export interface VorschlagStand {
  schritte: StandSchritt[];
  /** Gibt es für die Praxis noch etwas zu tun? Offen sind Entwürfe und Besprochene; Angenommene, solange Papier oder Abrechnung fehlen. */
  offen: boolean;
  /** Der erste Schritt, den die Praxis selbst tun kann (Link geben, Papier vermerken, abgerechnet vermerken), sonst null. */
  naechster: StandSchritt | null;
}

const OFFEN = ["ENTWURF", "BESPROCHEN"];

/** Sechs Schritte: Link gegeben, geöffnet, Rückmeldung, digital bestätigt, Papier vermerkt, abgerechnet. */
export function vorschlagStand(p: VorschlagStandEingabe, now = new Date()): VorschlagStand {
  const abgelehnt = p.status === "ABGELEHNT";
  const angenommen = p.status === "ANGENOMMEN";
  const linkAktiv = !!p.shareTokenHash && !!p.shareExpiresAt && p.shareExpiresAt > now;
  const digital = !!p.agreedAt;
  const rueckmeldung = !!p.patientResponse || digital;
  const geoeffnet = !!p.patientViewedAt || !!p.patientResponse;
  const gegeben = !!p.shareCreatedAt || linkAktiv || geoeffnet;
  const papierNoetig = vereinbarungNoetig(p);
  const papier = !!p.vereinbarungPapierAt;
  // Den Haken „abgerechnet“ gibt es nur bei angenommenen Vorschlägen mit Eigenanteil (Detailseite, #abgerechnet).
  const abrechnungNoetig = !abgelehnt && p.eigenanteilCent > 0;
  const abgerechnet = !!p.pvsAbgerechnetAt;

  const schritte: StandSchritt[] = [
    { id: "link", titel: "Link gegeben", erledigt: gegeben, entfaellt: false, ziel: STAND_ANKER.link },
    { id: "geoeffnet", titel: "Geöffnet", erledigt: geoeffnet, entfaellt: false, ziel: STAND_ANKER.link },
    { id: "rueckmeldung", titel: "Rückmeldung", erledigt: rueckmeldung, entfaellt: false, ziel: STAND_ANKER.link },
    { id: "digital", titel: "Digital bestätigt", erledigt: digital, entfaellt: false, ziel: abgelehnt ? null : STAND_ANKER.vereinbarung },
    { id: "papier", titel: "Papier vermerkt", erledigt: papier, entfaellt: !papier && !papierNoetig, ziel: abgelehnt ? null : STAND_ANKER.vereinbarung },
    { id: "abgerechnet", titel: "Abgerechnet", erledigt: abgerechnet, entfaellt: !abgerechnet && !abrechnungNoetig, ziel: angenommen && p.eigenanteilCent > 0 ? STAND_ANKER.abgerechnet : null },
  ];

  const offen = OFFEN.includes(p.status) || (angenommen && ((papierNoetig && !papier) || (abrechnungNoetig && !abgerechnet)));
  // Was die Praxis selbst erledigen kann: Link geben (solange offen), Papier vermerken, Abrechnung vermerken (nach Annahme).
  const selbst: StandSchrittId[] = abgelehnt ? [] : angenommen ? ["papier", "abgerechnet"] : ["link", "papier"];
  const naechster = offen ? schritte.find((s) => selbst.includes(s.id) && !s.erledigt && !s.entfaellt && s.ziel) ?? null : null;
  return { schritte, offen, naechster };
}

/** Ziel nach dem ersten Speichern: Detailseite, beim Schnellvorschlag mit QR-Code, wo es ihn gibt gleich beim Link-Kasten. */
export function gespeichertZiel({ prefix, id, schnell = false, mitLink = false }: { prefix: string; id: string; schnell?: boolean; mitLink?: boolean }): string {
  // Der Hash steht hinter der Abfrage, sonst käme ?qr=1 nie beim Server an.
  return `${prefix}${id}${schnell ? "?qr=1" : ""}${mitLink ? STAND_ANKER.link : ""}`;
}

/** Hat die Zielseite den Link-Kasten (components/PatientLinkPanel.tsx)? /proposals/ und /embed/proposal/ ja, Berichte nein. */
export const zielHatLinkKasten = (prefix: string): boolean => prefix === "/proposals/" || prefix === "/embed/proposal/";

/**
 * Wahl des Patienten, wie sie vorliegt: digital bestätigt vor nur gewählt. Nur Einträge, die es im Vorschlag noch gibt.
 * null, wenn er nichts gewählt hat. (Editor und Detailseite rechnen gleich.)
 */
export function patientWahlGueltig(items: ProposalItem[], agreed: Record<string, string> | null | undefined, gewaehlt: Record<string, string> | null | undefined): Record<string, string> | null {
  const w = agreed ?? gewaehlt;
  if (!w) return null;
  const gueltig = Object.fromEntries(
    Object.entries(w).filter(([k, v]) => items.some((it) => it.key === k && (v === ABGEWAEHLT || it.options.some((o) => o.id === v)))),
  );
  return Object.keys(gueltig).length ? gueltig : null;
}

/** Weicht die Planung der Praxis von der Wahl des Patienten ab? */
export function wahlWeichtAb(items: ProposalItem[], choices: Record<string, string>, patientWahl: Record<string, string> | null): boolean {
  return !!patientWahl && Object.entries(patientWahl).some(([k, v]) => {
    const it = items.find((x) => x.key === k);
    return ((it ? chosenOption(it, choices)?.id : undefined) ?? ABGEWAEHLT) !== v;
  });
}

/** „Angenommen“ und „Abgelehnt“ halten den Vorschlag fest (Aufklärungsnachweis): Befund und Wahl bleiben dann, wie sie sind. */
export const istEndgueltig = (status: string): boolean => status === "ANGENOMMEN" || status === "ABGELEHNT";

/** Satz der Rückfrage vor einem endgültigen Status. */
export const ENDGUELTIG_HINWEIS = "Danach lassen sich Befund und Wahl nicht mehr ändern.";

/** Rückfrage vor „Angenommen“ oder „Abgelehnt“, z. B. „Als „Angenommen“ markieren? Danach …“ */
export const endgueltigFrage = (label: string): string => `Als „${label}“ markieren? ${ENDGUELTIG_HINWEIS}`;
