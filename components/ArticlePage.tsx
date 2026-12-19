import Link from "next/link";
import { ratgeber, ratgeberGruppe, weitereRatgeber, type RatgeberSlug } from "@/lib/ratgeber";
import { JournalRahmen } from "@/components/start/JournalKopf";
import { BETREIBER } from "@/lib/betreiber";
import { PILOT_ZIEL } from "@/lib/pricing";

// Rahmen für Ratgeber-Artikel: öffentlich, lesbar, mit strukturierten Daten
// für Suchmaschinen und einem Hinweis auf die Demo am Ende. Abschluss-Kasten,
// Fußnote und die Reihenfolge der weiteren Artikel richten sich nach der Gruppe.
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
    <main className="mx-auto max-w-2xl px-5 py-12 sm:px-8 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Link prefetch={false} href="/ratgeber" className="j-link inline-flex min-h-[36px] items-center text-[15px] text-tinte-2">
        ← Alle Ratgeber
      </Link>
      <article className="mt-10">
        <p className="j-marke">
          Ratgeber · {g.titel} · Stand {new Date(a.updated).toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}
        </p>
        <h1 className="j-schau mb-6 mt-4 text-[clamp(2.4rem,6vw,3.8rem)]">{a.title}</h1>
        <p className="j-text mb-10 text-lg">{a.description}</p>
        <div className="space-y-5 leading-relaxed text-tinte [&_a]:text-brand-700 [&_a]:underline [&_h2]:mt-12 [&_h2]:border-t [&_h2]:border-linie [&_h2]:pt-6 [&_h2]:font-display [&_h2]:text-[1.9rem] [&_h2]:font-medium [&_h2]:leading-tight [&_h2]:text-tinte [&_li]:ml-5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_table]:w-full [&_table]:text-[15px] [&_table]:tabular-nums [&_td]:border-b [&_td]:border-linie [&_td]:py-2.5 [&_th]:border-b [&_th]:border-tinte [&_th]:py-2.5 [&_th]:text-left [&_th]:font-semibold [&_ul]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </article>
      <aside className="mt-16 bg-papier-2 px-6 py-8 sm:px-8">
        <h2 className="j-titel text-[1.8rem] text-tinte">
          {zahn ? "Sorrida rechnet das " : "Sorrida stellt das "}
          <em className="text-brand-700">für jeden Patienten</em>
          {zahn ? " aus" : " zusammen"}
        </h2>
        <p className="j-text mt-3">{g.kasten}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link prefetch={false} href="/demo" className="j-knopf j-knopf-voll">
            Demo-Praxis öffnen
          </Link>
          <Link prefetch={false} href={PILOT_ZIEL} className="j-knopf j-knopf-linie">
            Pilotplatz anfragen
          </Link>
        </div>
      </aside>
      <section className="mt-14">
        <h2 className="j-marke border-b border-tinte pb-3">Weitere Ratgeber</h2>
        <ul>
          {weitereRatgeber(slug).slice(0, 6).map((x) => (
            <li key={x.slug} className="border-b border-linie">
              <Link prefetch={false} href={`/ratgeber/${x.slug}`} className="group flex items-baseline justify-between gap-4 py-3">
                <span className="j-titel text-xl text-tinte group-hover:text-brand-700">{x.title}</span>
                <span className="j-pfeil text-tinte-2" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <p className="mt-10 text-xs text-tinte-2">
        Allgemeine Information nach bestem Wissen zum genannten Stand, ohne Gewähr für Vollständigkeit und Aktualität; keine Rechts-, Steuer-
        oder Abrechnungsberatung im Einzelfall. Maßgeblich sind {g.massgeblich}. Verantwortlich: {BETREIBER.name}, siehe{" "}
        <Link prefetch={false} href="/impressum" className="underline">Impressum</Link>.
      </p>
    </main>
    </JournalRahmen>
  );
}
