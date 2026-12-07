import { KassenSockel } from "@/components/KassenSockel";
import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { igelMonitor } from "@/lib/nutzenQuelle";

/** Beispiel für „Kasse zuerst“: Die Kasse zahlt 85 €, der eigene Anteil beträgt 155 €. */
const BEISPIEL = { kasse: 85, eigen: 155 };

/** Beispiel für „Nutzen nur mit Quelle“: wörtlich wie beim PSA-Test im Katalog (lib/specialties.ts), mit Quelle. */
const BEISPIEL_NUTZEN = {
  text: "Der IGeL-Monitor des Medizinischen Dienstes bewertet die IGeL „PSA-Test zur Früherkennung von Prostatakrebs“ mit „tendenziell negativ“.",
  quelle: igelMonitor("PSA-Test zur Früherkennung von Prostatakrebs", "psa-test-zur-frueherkennung-von-prostatakrebs", "17.11.2026", "tendenziell negativ"),
};

const SAETZE: { titel: string; text: string; testid?: string; zusatz?: "sockel" | "nutzen" | "rechnung" }[] = [
  { titel: "Kasse zuerst", text: "Jeder Betrag baut auf dem Kassenanteil auf: erst was die Kasse zahlt, dann der eigene Anteil. Nie umgekehrt.", zusatz: "sockel" },
  { titel: "Nutzen nur mit Quelle", text: "Bei den Angeboten im Katalog, zu denen eine Bewertung des IGeL-Monitors des Medizinischen Dienstes hinterlegt ist, steht sie wörtlich mit Quelle beim Angebot. Eine eigene Wertung gibt Sorrida nicht ab.", zusatz: "nutzen" },
  { titel: "Ein Weg statt Listen", text: "Gespräch, Kosteninformation, Entscheidung, Vereinbarung. Praxis und Patient sehen denselben Weg und den nächsten Schritt." },
  { titel: "Das Geld bleibt in der Praxis", text: "Bei Zahlung per GiroCode geht der volle Betrag direkt aufs Praxiskonto. Sorrida behält nichts ein und finanziert nichts vor. Für Kartenzahlung berechnet der Zahlungsdienst der Praxis seine eigenen Gebühren.", testid: "grundsatz-konto", zusatz: "rechnung" },
  { titel: "Fester Monatspreis", text: "Ein fester Monatspreis, keine Abrechnung nach Menge. Was im Paket steht, ist drin.", testid: "grundsatz-zaehler" },
];

// Sorridas Haltung in fünf Sätzen, als Liste mit Haarlinien (Spezifikation 7.6). Steht auf /vertrauen#grundsaetze;
// die Überschrift setzt die Seite. Nur „Kasse zuerst“ zeigt ein kleines Bild (KassenSockel), „Nutzen nur mit Quelle“
// ein wörtliches Beispiel mit Quelle.
export function Grundsaetze() {
  return (
    <dl className="border-t border-tinte" data-testid="grundsaetze">
      {SAETZE.map((s, i) => (
        <div key={s.titel} className="border-b border-linie py-6" data-testid={s.testid}>
          <dt className="d-g flex items-baseline font-semibold text-tinte">
            <span className="d-nr shrink-0">{i + 1}</span>
            {s.titel}
          </dt>
          <dd className="d-g mt-2">
            {s.text}
            {s.zusatz === "sockel" && <KassenSockel kasse={BEISPIEL.kasse} eigen={BEISPIEL.eigen} className="mt-4 max-w-[20rem]" schrift="d-f" eckig />}
            {s.zusatz === "nutzen" && (
              <span className="d-f mt-2 block">
                Beispiel: {BEISPIEL_NUTZEN.text}
                <NutzenQuelleLink quelle={BEISPIEL_NUTZEN.quelle} />
              </span>
            )}
            {s.zusatz === "rechnung" && <span className="d-f mt-2 block">Rechnungen sind ein Zusatzmodul. Im Pilot sind sie aus.</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
