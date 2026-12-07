// Kosteninformation und schriftliche Vereinbarung eines Vorschlags (F1). Rein, ohne Datenbank: Journey,
// Karte im Vorschlag, Abrechnungsprüfung und Demo nutzen genau diese Regeln.
//
// Zwei getrennte Dinge:
// - die digitale Bestätigung der Kosteninformation durch den Patienten (agreedAt, Portal oder Empfangs-Tablet).
//   Sie ist keine Unterschrift.
// - die schriftliche Vereinbarung auf Papier, die die Praxis von Hand vermerkt (vereinbarungPapierAt).
//   Sorrida prüft das Papier nicht.

/**
 * Ob für diesen Vorschlag meist eine schriftliche Vereinbarung nötig ist: Gewählt ist mehr als die Kassen- oder
 * Basisleistung (Ärzte: base 0, plan = Selbstzahleranteil). Abgelehnte Vorschläge brauchen keine.
 */
export function vereinbarungNoetig(p: { status: string; baseTotalCent: number; planTotalCent: number }): boolean {
  return p.status !== "ABGELEHNT" && p.planTotalCent > p.baseTotalCent;
}

export interface VereinbarungStand {
  /** Digitale Bestätigung der Kosteninformation; null = noch nicht */
  digital: { am: Date; name: string | null; weg: "PORTAL" | "TABLET" | null; geprueftAm: Date | null } | null;
  /** Vermerk der Praxis: schriftliche Vereinbarung liegt auf Papier unterschrieben vor; null = offen */
  papier: { am: Date; von: string | null } | null;
  noetig: boolean;
}

export function vereinbarungStand(p: {
  status: string;
  baseTotalCent: number;
  planTotalCent: number;
  agreedAt?: Date | null;
  agreedName?: string | null;
  agreedWeg?: string | null;
  agreedGeprueftAt?: Date | null;
  vereinbarungPapierAt?: Date | null;
  vereinbarungPapierVon?: string | null;
}): VereinbarungStand {
  const weg = p.agreedWeg === "PORTAL" || p.agreedWeg === "TABLET" ? p.agreedWeg : null;
  return {
    digital: p.agreedAt ? { am: p.agreedAt, name: p.agreedName ?? null, weg, geprueftAm: p.agreedGeprueftAt ?? null } : null,
    papier: p.vereinbarungPapierAt ? { am: p.vereinbarungPapierAt, von: p.vereinbarungPapierVon ?? null } : null,
    noetig: vereinbarungNoetig(p),
  };
}

/** Zeitpunkt eines Vermerks wie „07.12.2026, 10:15“ (Europe/Berlin). */
export const vermerkZeit = (d: Date | string): string =>
  new Date(d).toLocaleString("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
