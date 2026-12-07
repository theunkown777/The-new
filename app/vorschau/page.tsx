import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { VorschauDemo } from "@/components/VorschauDemo";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { vorschauFach } from "@/lib/vorschauDemo";
import { gastzugangOffen } from "@/lib/vorschau";

export const metadata: Metadata = {
  title: "Sorrida ansehen – Vorschau ohne Anmeldung",
  description:
    "So arbeitet Sorrida: Befund oder Anlass wählen, Patient vergleicht zu Hause, die Praxis sieht die Rückmeldung. Am Ende Kosteninformation und Vereinbarung als Muster. Interaktiv, ohne Anmeldung.",
};

// Mit „?fach=augen“ startet die Vorschau im Fach der Fachseite. Unbekannte oder ausgeblendete Fächer starten wie ohne Angabe.
// Der Link zur Demo-Praxis erscheint nur, solange der Gastzugang offen ist (Spezifikation 8.1).
export default async function Vorschau({ searchParams }: { searchParams: Promise<{ fach?: string | string[] }> }) {
  const { fach } = await searchParams;
  return (
    <PublicShell>
      <Seitenkopf
        titel="Vorschau: So arbeitet Sorrida"
        vorspann="Ohne Anmeldung. Es wird nichts gespeichert. Alle Namen und Daten sind erfunden."
        satz="Wählen Sie ein Fach. Die Praxis wählt den Anlass. Daneben sehen Sie, was der Patient liest."
      />
      <VorschauDemo startFach={vorschauFach(fach)} gastzugang={gastzugangOffen()} />
    </PublicShell>
  );
}
