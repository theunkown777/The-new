import type { Metadata } from "next";
import { PublicShell } from "@/components/PublicShell";
import { VorschauDemo } from "@/components/VorschauDemo";
import { vorschauFach } from "@/lib/vorschauDemo";
import { gastzugangOffen } from "@/lib/vorschau";

export const metadata: Metadata = {
  title: "Sorrida ansehen – Vorschau ohne Anmeldung",
  description:
    "So arbeitet Sorrida: Befund oder Anlass wählen, Patient vergleicht auf dem Handy, die Praxis sieht die Rückmeldung. Am Ende Kosteninformation und Vereinbarung als Muster. Interaktiv, ohne Anmeldung.",
};

// Mit „?fach=augen“ startet die Vorschau im Fach der Fachseite. Unbekannte oder ausgeblendete Fächer starten wie ohne Angabe.
export default async function Vorschau({ searchParams }: { searchParams: Promise<{ fach?: string | string[] }> }) {
  const { fach } = await searchParams;
  return (
    <PublicShell full>
      <p className="text-sm font-semibold text-brand-700">Vorschau · ohne Anmeldung, es wird nichts gespeichert</p>
      <h1 className="font-display mt-2 text-3xl leading-tight text-slate-900">So arbeitet Sorrida in einer Beispielpraxis</h1>
      <p className="mb-8 mt-3 max-w-2xl text-lg text-slate-600">
        Wählen Sie oben ein Fach, tippen Sie im Handy eine Option an und schicken Sie die Rückmeldung ab. Unten sehen Sie die Kosteninformation und
        die Vereinbarung zum Unterschreiben als Muster. Gerechnet wird mit dem echten Regelwerk und Beispielpreisen. Alle Namen und Daten sind erfunden.
      </p>
      <VorschauDemo startFach={vorschauFach(fach)} gastzugang={gastzugangOffen()} />
    </PublicShell>
  );
}
