import { Hinweiszeile } from "@/components/Hinweiszeile";

// Band auf jeder Praxisseite, solange die Praxis im Pilot mit erfundenen Daten arbeitet (Practice.nurTestdaten, F3).
// Umschalten nur durch das Sorrida-Team (scripts/praxis-schalter.ts). In Demo-Praxen steht stattdessen das Demo-Band.
// Eine ruhige Zeile auf Papier (components/Hinweiszeile.tsx), die beim Blättern oben stehen bleibt.
export const TESTDATEN_BAND_TEXT = "Pilot mit erfundenen Daten. Bitte keine echten Patientendaten eingeben.";

export function TestdatenBand() {
  return (
    <Hinweiszeile sticky role="note" testid="testdaten-band">
      <span className="font-medium">{TESTDATEN_BAND_TEXT}</span>
    </Hinweiszeile>
  );
}
