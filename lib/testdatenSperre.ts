// Testdaten-Sperre (F3) für Menü, Rundgang, Hilfe, Suche und Patientenliste. Reine Datei ohne prisma.
// menueRechte in lib/rollen.ts bleibt rein (nur Rolle und Freigabe); die Sperre hängt an der Praxis und kommt hier dazu.

/** Pilot mit erfundenen Daten (F3): „Liste einlesen“ ist dann gesperrt, außer in einer Demo-Praxis. */
export const importGesperrt = (praxis: { nurTestdaten?: boolean | null; isDemo?: boolean | null } | null | undefined): boolean =>
  !!praxis?.nurTestdaten && !praxis.isDemo;

/**
 * Rechte für Menü, Rundgang, Hilfe und Suche: menueRechte plus Testdaten-Sperre. menueRechte selbst bleibt rein
 * (nur Rolle und Freigabe); die Sperre hängt an der Praxis und kommt hier dazu.
 */
export const mitTestdatenSperre = <T extends { import: boolean }>(rechte: T, praxis: { nurTestdaten?: boolean | null; isDemo?: boolean | null } | null | undefined): T => ({
  ...rechte,
  import: rechte.import && !importGesperrt(praxis),
});
