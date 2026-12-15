import Link from "next/link";
import { SO_BEGINNEN_SIE, ZWEI_FAKTOR_SATZ } from "@/lib/einstieg";
import { pilotZiel } from "@/lib/pricing";
import { OhneUmbruch } from "@/components/website/OhneUmbruch";

// „So beginnen Sie“: vier Schritte von der Anfrage bis zum ersten Tag mit echten Patientendaten, der Satz zur Anmeldung mit Code vom
// Handy und (mit `knopf`) der Hauptknopf zur Pilot-Anfrage. Steht in einem Teil (components/website/Teil.tsx), alles in der
// Textspalte. Keine Begriffsnotiz „Zwei-Faktor-Anmeldung“ daneben: Der Satz sagt schon dasselbe in einfachen Worten, und der
// Hauptknopf bleibt am Handy das letzte Element.
// `zugang={false}`: ohne den Satz zur Anmeldung, wenn er auf der Seite schon steht (Startseite, Teil „Daten, Recht,
// Praxissoftware“, Punkt „Vertrag und Zugang“).
export function SoBeginnenSie({ fach, knopf = true, zugang = true }: { fach?: string; knopf?: boolean; zugang?: boolean }) {
  const vorschau = fach ? `/vorschau?fach=${encodeURIComponent(fach)}` : "/vorschau";
  return (
    <div className="d-text">
      <ol className="d-g space-y-4">
        {SO_BEGINNEN_SIE.map((schritt, i) => (
          <li key={schritt} className="flex items-baseline">
            <span className="d-nr shrink-0">{i + 1}</span>
            <span>
              <OhneUmbruch text={schritt} />
            </span>
          </li>
        ))}
      </ol>
      {zugang && <p className="d-f mt-6">{ZWEI_FAKTOR_SATZ}</p>}
      {knopf && (
        <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
          <Link href={pilotZiel(fach)} className="j-knopf j-knopf-voll">
            Pilotplatz anfragen
          </Link>
          <Link href={vorschau} className="j-link d-k inline-flex min-h-[44px] items-center">
            Erst die Vorschau ansehen
          </Link>
        </div>
      )}
    </div>
  );
}
