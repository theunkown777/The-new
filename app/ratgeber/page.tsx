import type { Metadata } from "next";
import Link from "next/link";
import { Pfeil } from "@/components/website/Pfeil";
import { ratgeberNachGruppen } from "@/lib/ratgeber";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { Teil } from "@/components/website/Teil";

export const metadata: Metadata = {
  title: "Ratgeber für Praxisteams: Kassenleistung, Zuzahlung, Selbstzahler – Sorrida",
  description:
    "Kurz erklärt für Arzt-, Zahnarzt-, Psychotherapie- und Therapiepraxen: Kosten vor der Behandlung nennen, Zuzahlungen 2027, IGeL-Vereinbarung, GOÄ-Rechnung, Heilmittel-Zuzahlung, Festzuschuss.",
};

// Register der Ratgeber im Satz „Das Blatt“: je Gruppe ein Teil mit Nummer, die Artikel als Zeilen mit Haarlinie.
export default function RatgeberIndex() {
  const gruppen = ratgeberNachGruppen();
  return (
    <JournalRahmen>
      <main className="d-rahmen pb-16">
        <Seitenkopf
          titel="Ratgeber für Praxisteams"
          vorspann="Kurze, sachliche Erklärungen zu den Kostenfragen, über die Patienten am Empfang am häufigsten stolpern. Für Empfang, Abrechnung und Behandelnde, in jeder Fachrichtung."
          inhalt={gruppen.map(({ gruppe }) => [`#${gruppe.id}`, gruppe.titel])}
        />
        {gruppen.map(({ gruppe, artikel }, n) => (
          <Teil key={gruppe.id} id={gruppe.id} nr={n + 1} titel={gruppe.titel} testid={`ratgeber-gruppe-${gruppe.id}`}>
            <div className="d-text">
              <p className="d-g text-tinte-2">{gruppe.text}</p>
              <ul className="mt-6 border-t border-tinte">
                {artikel.map((a) => (
                  <li key={a.slug} className="border-b border-linie">
                    <Link prefetch={false} href={`/ratgeber/${a.slug}`} className="group block py-4">
                      <span className="d-g block font-semibold text-tinte group-hover:text-brand-700">{a.title}</span>
                      <span className="d-k mt-1 block text-tinte-2">{a.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </Teil>
        ))}
        <section className="d-teil" aria-label="Nächster Schritt">
          <p className="d-k max-w-[40rem]">
            Für Praxen: Wie Sorrida diese Kosten für jeden Patienten zusammenstellt, zeigt die{" "}
            <Link prefetch={false} href="/vorschau" className="j-link font-semibold text-brand-700">
              Vorschau<Pfeil />
            </Link>
          </p>
        </section>
      </main>
    </JournalRahmen>
  );
}
