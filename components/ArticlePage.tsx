import Link from "next/link";
import { ratgeber, ratgeberGruppe, weitereRatgeber, type RatgeberSlug } from "@/lib/ratgeber";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { BETREIBER } from "@/lib/betreiber";
import { PILOT_ZIEL } from "@/lib/pricing";

// Rahmen für Ratgeber-Artikel im Satz „Das Blatt“: öffentlich, lesbar, mit strukturierten Daten für Suchmaschinen.
// Titel in T1, Gruppe und Stand klein darunter, Text in der Textspalte (.d-lesen). Am Ende „Für Praxen“ mit einem
// Textlink als nächstem Schritt (Pilotplatz), dann weitere Artikel und die Fußnote. Reihenfolge und Fußnote nach Gruppe.
export function ArticlePage({ slug, children }: { slug: RatgeberSlug; children: React.ReactNode }) {
  const a = ratgeber(slug);
  const g = ratgeberGruppe(a.gruppe);
  const zahn = a.gruppe === "zahn";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: a.title,
    description: a.description,
    dateModified: a.updated,
    inLanguage: "de-DE",
    articleSection: g.titel,
    // Verantwortlich ist eine Person, keine Organisation (Impressum, lib/betreiber.ts).
    author: { "@type": "Person", name: BETREIBER.name },
    publisher: { "@type": "Person", name: BETREIBER.name },
  };
  return (
    <JournalRahmen>
      <main className="d-rahmen pb-16">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <article>
          <div className="d-satz pb-12 pt-12 lg:pt-16">
            <div className="d-text">
              <Link prefetch={false} href="/ratgeber" className="j-link d-k inline-flex min-h-[44px] items-center text-tinte-2">
                ← Alle Ratgeber
              </Link>
              <h1 className="d-t1 mt-6">{a.title}</h1>
              <p className="d-f mt-2">
                Ratgeber · {g.titel} · Stand {new Date(a.updated).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}
              </p>
              <p className="d-t3 mt-6">{a.description}</p>
            </div>
          </div>
          <div className="d-satz border-t border-linie pt-12">
            <div className="d-text d-lesen">{children}</div>
          </div>
        </article>

        <section className="d-teil mt-16" aria-labelledby="fuer-praxen">
          <div className="d-satz">
            <div className="d-text">
              <h2 id="fuer-praxen" className="d-t2">
                {zahn ? "Sorrida rechnet das für jeden Patienten aus" : "Sorrida stellt das für jeden Patienten zusammen"}
              </h2>
              <p className="d-g mt-4">{g.kasten}</p>
              <p className="d-k mt-4">
                Nächster Schritt:{" "}
                <Link prefetch={false} href={PILOT_ZIEL} className="j-link font-semibold text-brand-700">
                  Pilotplatz anfragen
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="d-satz" aria-labelledby="weitere">
          <div className="d-text">
            <h2 id="weitere" className="d-k border-t border-tinte pt-4 font-semibold">
              Weitere Ratgeber
            </h2>
            <ul className="mt-2">
              {weitereRatgeber(slug).slice(0, 6).map((x) => (
                <li key={x.slug} className="border-b border-linie">
                  <Link prefetch={false} href={`/ratgeber/${x.slug}`} className="d-g block py-3 text-tinte hover:text-brand-700">
                    {x.title}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="d-f mt-12">
              Allgemeine Information nach bestem Wissen zum genannten Stand, ohne Gewähr für Vollständigkeit und Aktualität; keine Rechts-, Steuer-
              oder Abrechnungsberatung im Einzelfall. Maßgeblich sind {g.massgeblich}. Verantwortlich: {BETREIBER.name}, siehe{" "}
              <Link prefetch={false} href="/impressum" className="j-link">
                Impressum
              </Link>
              .
            </p>
          </div>
        </section>
      </main>
    </JournalRahmen>
  );
}
