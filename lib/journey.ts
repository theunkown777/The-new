// Der Behandlungsweg: Sorridas Leitidee. Jeder Patient läuft dieselben
// fünf Stationen ab, vom Gespräch bis zur bezahlten Rechnung. Praxis und
// Patient sehen denselben Weg, jeweils mit ihrem nächsten Schritt.
// „Vereinbart“ ist erst erreicht, wenn die Praxis die schriftliche Vereinbarung auf Papier vermerkt hat oder keine
// nötig ist (lib/vereinbarung.ts). Die digitale Bestätigung des Patienten allein reicht dafür nicht.

import { vereinbarungNoetig } from "@/lib/vereinbarung";
import { RUECKMELDUNG_TITEL } from "@/lib/patientLink";

export const STATIONEN = ["Gespräch", "Vorschlag", "Entscheidung", "Vereinbart", "Bezahlt"] as const;
export type Station = (typeof STATIONEN)[number];

export interface JourneyInput {
  proposal?: {
    status: string;
    shareCreatedAt?: Date | null;
    patientViewedAt?: Date | null;
    patientResponse?: string | null;
    patientRespondedAt?: Date | null;
    eigenanteilCent?: number;
    createdAt?: Date;
    agreedAt?: Date | null;
    /** Für vereinbarungNoetig; fehlen die Beträge, gilt keine Vereinbarung als nötig. */
    baseTotalCent?: number;
    planTotalCent?: number;
    /** Vermerk der Praxis: schriftliche Vereinbarung auf Papier unterschrieben */
    vereinbarungPapierAt?: Date | null;
  } | null;
  invoices?: { status: string; dueDate: Date }[];
  anamnesisSubmitted?: boolean;
  /** Modul „Rechnungen und Zahlungen“ an (Standard true). Aus: Der Weg endet für die Praxis bei „Vereinbart“. */
  rechnungenAn?: boolean;
}

export type Tone = "aktiv" | "warten" | "erledigt" | "achtung" | "ruhig";

export interface Journey {
  /** Erreichte Stationen, 0 = noch nichts. */
  erreicht: number;
  /** Station, an der es gerade hängt (Index), null wenn alles erledigt oder kein Vorgang. */
  aktuell: number | null;
  /** Nächster Schritt für die Praxis. */
  praxis: { text: string; tone: Tone };
  /** Nächster Schritt aus Sicht des Patienten. */
  patient: string;
  /** Wohin „Als Nächstes“ im Portal führt: dorthin, wovon `patient` spricht. null: Die Person muss gerade nichts tun. */
  ziel: "vorschlag" | "rechnungen" | null;
  abgelehnt: boolean;
}

/** Weitere nächste Schritte im Portal, wenn der Weg selbst nichts von der Person verlangt (app/portal/[token]/page.tsx). */
export const PORTAL_SCHRITT = {
  rechnung: "Bitte bezahlen Sie Ihre offene Rechnung.",
  unterschrift: "Bitte bestätigen Sie Ihre Wahl.",
  fragebogen: "Bitte füllen Sie den Fragebogen aus.",
} as const;

const DAY = 24 * 60 * 60 * 1000;

export function journey(input: JourneyInput, now = new Date()): Journey {
  const p = input.proposal;
  const inv = input.invoices ?? [];
  if (!p) {
    return {
      erreicht: 0,
      aktuell: 0,
      praxis: input.anamnesisSubmitted
        ? { text: "Anamnese liegt vor: Gespräch führen und Vorschlag erstellen", tone: "aktiv" }
        : { text: "Nach dem Gespräch: Vorschlag erstellen", tone: "ruhig" },
      patient: "Ihr Gespräch in der Praxis steht an.",
      ziel: null, abgelehnt: false,
    };
  }
  const noetig = vereinbarungNoetig({ status: p.status, baseTotalCent: p.baseTotalCent ?? 0, planTotalCent: p.planTotalCent ?? 0 });
  const papierFehlt = noetig && !p.vereinbarungPapierAt;
  const papierText = "Angenommen: Vereinbarung auf Papier unterschreiben lassen und vermerken";
  if (p.status === "ABGELEHNT") {
    return { erreicht: 3, aktuell: null, praxis: { text: "Abgelehnt: bei Bedarf später erneut anbieten", tone: "ruhig" }, patient: "Sie haben sich gegen die Behandlung entschieden.", ziel: null, abgelehnt: true };
  }
  if (p.status === "ANGENOMMEN") {
    const open = inv.filter((i) => i.status === "OFFEN" || i.status === "GEMELDET");
    const paid = inv.some((i) => i.status === "BEZAHLT");
    if ((p.eigenanteilCent ?? 0) === 0 || (paid && open.length === 0)) {
      return { erreicht: 5, aktuell: null, praxis: { text: "Abgeschlossen", tone: "erledigt" }, patient: "Alles erledigt. Vielen Dank!", ziel: null, abgelehnt: false };
    }
    if (input.rechnungenAn === false) {
      // Ohne das Modul Rechnungen endet der Weg der Praxis bei „Vereinbart“.
      return papierFehlt
        ? { erreicht: 3, aktuell: 3, praxis: { text: papierText, tone: "aktiv" }, patient: "Danke für Ihre Rückmeldung. Sie ist bei der Praxis angekommen.", ziel: null, abgelehnt: false }
        : { erreicht: 4, aktuell: null, praxis: { text: "Vereinbart", tone: "erledigt" }, patient: "Danke für Ihre Rückmeldung. Sie ist bei der Praxis angekommen.", ziel: null, abgelehnt: false };
    }
    if (!inv.length) {
      if (papierFehlt) return { erreicht: 3, aktuell: 3, praxis: { text: papierText, tone: "aktiv" }, patient: "Für Ihren Eigenanteil gibt es noch keine Rechnung.", ziel: null, abgelehnt: false };
      return { erreicht: 4, aktuell: 4, praxis: { text: "Vereinbart: Rechnung für den Eigenanteil erstellen", tone: "aktiv" }, patient: "Für Ihren Eigenanteil gibt es noch keine Rechnung.", ziel: null, abgelehnt: false };
    }
    // Mit Rechnung: Texte zur Zahlung; „Vereinbart“ erst mit dem Papier-Vermerk (oder wenn keiner nötig ist).
    const erreicht = papierFehlt ? 3 : 4;
    const aktuell = papierFehlt ? 3 : 4;
    if (open.some((i) => i.status === "GEMELDET")) return { erreicht, aktuell, praxis: { text: "Zahlung gemeldet: Eingang prüfen", tone: "aktiv" }, patient: "Danke. Ihre Zahlung ist bei der Praxis gemeldet.", ziel: null, abgelehnt: false };
    const overdue = open.some((i) => i.dueDate.getTime() < now.getTime() - DAY);
    return overdue
      ? { erreicht, aktuell, praxis: { text: "Rechnung überfällig: erinnern", tone: "achtung" }, patient: "Bitte begleichen Sie Ihren Eigenanteil.", ziel: "rechnungen", abgelehnt: false }
      : { erreicht, aktuell, praxis: { text: "Rechnung offen: Zahlung abwarten", tone: "warten" }, patient: "Ihren Eigenanteil überweisen.", ziel: "rechnungen", abgelehnt: false };
  }
  // ENTWURF / BESPROCHEN
  if (p.vereinbarungPapierAt) {
    return { erreicht: 4, aktuell: 4, praxis: { text: "Vereinbarung auf Papier vermerkt: als angenommen eintragen und Termin planen", tone: "aktiv" }, patient: "Danke für Ihr Einverständnis. Es ist bei der Praxis angekommen.", ziel: null, abgelehnt: false };
  }
  if (p.agreedAt) {
    return { erreicht: 3, aktuell: 3, praxis: { text: "Kosteninformation digital bestätigt: Vereinbarung auf Papier unterschreiben lassen", tone: "aktiv" }, patient: "Danke für Ihr Einverständnis. Es ist bei der Praxis angekommen.", ziel: null, abgelehnt: false };
  }
  if (p.patientResponse) {
    const wartet = p.patientRespondedAt && now.getTime() - p.patientRespondedAt.getTime() > 2 * DAY;
    return {
      erreicht: 3,
      aktuell: 3,
      praxis: {
        text: p.patientResponse === "RUECKRUF" ? `${RUECKMELDUNG_TITEL.RUECKRUF}: heute anrufen` : `${RUECKMELDUNG_TITEL.INTERESSE}: Termin vereinbaren`,
        tone: wartet ? "achtung" : "aktiv",
      },
      patient: "Danke für Ihre Rückmeldung. Sie ist bei der Praxis angekommen.",
      ziel: null, abgelehnt: false,
    };
  }
  if (p.shareCreatedAt) {
    if (!p.patientViewedAt && now.getTime() - p.shareCreatedAt.getTime() > 3 * DAY) {
      return { erreicht: 2, aktuell: 2, praxis: { text: "Link seit Tagen ungeöffnet: beim nächsten Termin ansprechen", tone: "achtung" }, patient: "Ihren Vorschlag ansehen und wählen.", ziel: "vorschlag", abgelehnt: false };
    }
    return { erreicht: 2, aktuell: 2, praxis: { text: p.patientViewedAt ? "Vorschlag angesehen: Rückmeldung abwarten" : "Link gesendet: Öffnen abwarten", tone: "warten" }, patient: "Ihren Vorschlag ansehen und wählen.", ziel: "vorschlag", abgelehnt: false };
  }
  return { erreicht: 1, aktuell: 1, praxis: { text: "Vorschlag erstellt: Patienten-Link senden", tone: "aktiv" }, patient: "Ihre Praxis bereitet Ihren Vorschlag vor.", ziel: null, abgelehnt: false };
}

export const TONE_STYLE: Record<Tone, string> = {
  aktiv: "text-brand-700",
  warten: "text-slate-600",
  erledigt: "text-salbei-700",
  achtung: "text-red-700",
  ruhig: "text-slate-500",
};
