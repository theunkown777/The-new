import type { Metadata } from "next";
import Link from "next/link";
import { Pfeil } from "@/components/website/Pfeil";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { Seitenkopf } from "@/components/website/Seitenkopf";
import { neuigkeitDatum, neuigkeitenNachTagen } from "@/lib/neuigkeiten";

export const metadata: Metadata = {
  title: "Neu in Sorrida",
  description: "Was zuletzt in Sorrida dazugekommen ist: kurz beschrieben, mit Datum und für wen es gedacht ist.",
  alternates: { canonical: "/neu" },
};

// Öffentliche Seite im Satz „Das Blatt“: Einträge in der Textspalte, das Datum in der Randspalte (am Handy darüber).
// Die Einträge stehen in lib/neuigkeiten.ts. Bewusst ohne Rundbrief und ohne Formular.
export default function NeuSeite() {
  const tage = neuigkeitenNachTagen();
  return (
    <JournalRahmen>
      <main className="d-rahmen pb-16" data-testid="neu">
        <Seitenkopf titel="Neu in Sorrida" vorspann="Was zuletzt dazugekommen ist, kurz beschrieben. Mit Datum und für wen es gedacht ist." />
        <div className="d-teil space-y-16">
          {tage.map((tag) => (
            <section key={tag.datum} className="d-satz" aria-labelledby={`tag-${tag.datum}`} data-testid={`neu-tag-${tag.datum}`}>
              <h2 id={`tag-${tag.datum}`} className="d-rand d-k mt-0 border-t border-tinte pt-6 font-semibold">
                <time dateTime={tag.datum}>{neuigkeitDatum(tag.datum)}</time>
              </h2>
              <ol className="d-text lg:row-start-1 lg:border-t lg:border-tinte">
                {tag.eintraege.map((n) => (
                  <li key={n.titel} className="border-b border-linie py-6" data-testid="neu-eintrag">
                    <h3 className="d-g font-semibold">{n.titel}</h3>
                    <p className="d-k mt-2 text-tinte-2">{n.text}</p>
                    <p className="d-f mt-2">
                      Für: {n.fuerWen}
                      {n.link && (
                        <>
                          {" · "}
                          <Link prefetch={false} href={n.link.href} className="j-link text-brand-700">
                            {n.link.name}
                          </Link>
                        </>
                      )}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
        <p className="d-k max-w-[40rem]">
          Wie Sorrida heute aussieht, zeigt die{" "}
          <Link prefetch={false} href="/vorschau" className="j-link font-semibold text-brand-700">
            Vorschau<Pfeil />
          </Link>
        </p>
      </main>
    </JournalRahmen>
  );
}
