-- Pilot mit erfundenen Daten (F3), Zusatzmodule je Praxis (F4), Abrechnungsweg (F5),
-- Vereinbarung auf Papier und Weg der digitalen Bestätigung (F1), Haken "In der Praxissoftware abgerechnet" (F5),
-- abgehakte Hinweise der Abrechnungsprüfung (F5).
-- Nur hinzufügend. Bestehende Zeilen bekommen Standardwerte oder NULL. Alle Praxen starten mit Testdaten-Schutz im Pilot-Kern.
-- Umschalten von nurTestdaten und zusatzmodule nur durch das Sorrida-Team (scripts/praxis-schalter.ts), mit Eintrag im Protokoll.

ALTER TABLE "Practice" ADD COLUMN "nurTestdaten" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Practice" ADD COLUMN "echteDatenAb" TIMESTAMP(3);
ALTER TABLE "Practice" ADD COLUMN "zusatzmodule" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Practice" ADD COLUMN "abrechnungUeberPvs" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "TreatmentProposal" ADD COLUMN "agreedWeg" TEXT;
ALTER TABLE "TreatmentProposal" ADD COLUMN "vereinbarungPapierAt" TIMESTAMP(3);
ALTER TABLE "TreatmentProposal" ADD COLUMN "vereinbarungPapierVon" TEXT;
ALTER TABLE "TreatmentProposal" ADD COLUMN "pvsAbgerechnetAt" TIMESTAMP(3);
ALTER TABLE "TreatmentProposal" ADD COLUMN "pvsAbgerechnetVon" TEXT;

CREATE TABLE "PruefungErledigt" (
    "id" TEXT NOT NULL,
    "practiceId" TEXT NOT NULL,
    "schluessel" TEXT NOT NULL,
    "art" TEXT NOT NULL,
    "erledigtAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "erledigtVon" TEXT NOT NULL,
    "erledigtVonId" TEXT,

    CONSTRAINT "PruefungErledigt_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PruefungErledigt_practiceId_schluessel_key" ON "PruefungErledigt"("practiceId", "schluessel");
CREATE INDEX "PruefungErledigt_practiceId_erledigtAt_idx" ON "PruefungErledigt"("practiceId", "erledigtAt");
ALTER TABLE "PruefungErledigt" ADD CONSTRAINT "PruefungErledigt_practiceId_fkey" FOREIGN KEY ("practiceId") REFERENCES "Practice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
