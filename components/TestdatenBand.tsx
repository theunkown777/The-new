// Band auf jeder Praxisseite, solange die Praxis im Pilot mit erfundenen Daten arbeitet (Practice.nurTestdaten, F3).
// Umschalten nur durch das Sorrida-Team (scripts/praxis-schalter.ts). In Demo-Praxen steht stattdessen das Demo-Band.
export const TESTDATEN_BAND_TEXT = "Pilot mit erfundenen Daten. Bitte keine echten Patientendaten eingeben.";

export function TestdatenBand() {
  return (
    <div className="sticky top-0 z-30 border-b border-brand-200 bg-brand-50 text-brand-900" role="note" data-testid="testdaten-band">
      <p className="px-4 py-2 text-sm font-medium sm:px-6 lg:px-10">{TESTDATEN_BAND_TEXT}</p>
    </div>
  );
}
