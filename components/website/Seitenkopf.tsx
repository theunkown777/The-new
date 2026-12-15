import Link from "next/link";

// Kopf einer Website-Seite („Das Blatt“): genau eine h1, ein Vorspann, höchstens ein Satz, höchstens ein Hauptknopf
// und Textlinks. Mit `inhalt` steht „Auf dieser Seite“ in der Randspalte (ab drei Teilen); ohne `inhalt` keine Randspalte.
// Unter 1024 px steht das Inhaltsverzeichnis in zwei Spalten, damit der Inhalt am Handy früher beginnt.

type Verweis = { href: string; text: string; testid?: string };

export function Seitenkopf({
  titel,
  vorspann,
  satz,
  knopf,
  link,
  inhalt,
  inhaltTestid,
  aktionen,
}: {
  titel: React.ReactNode;
  vorspann: React.ReactNode;
  satz?: React.ReactNode;
  /** Der Hauptknopf der Seite (höchstens einer je Bildschirm). */
  knopf?: Verweis;
  /** Ein Textlink (oder wenige) neben dem Knopf. */
  link?: Verweis | Verweis[];
  /** „Auf dieser Seite“: [Ziel, Text] je Teil, nummeriert wie die Teile. */
  inhalt?: [string, string][];
  inhaltTestid?: string;
  /** Eigene Aktionen statt `knopf`/`link`, wenn die Seite Knopf und Links selbst setzt (z. B. Fachseite). */
  aktionen?: React.ReactNode;
}) {
  const links = link ? (Array.isArray(link) ? link : [link]) : [];
  return (
    <div className="d-satz d-kopf pb-16 pt-12 lg:pt-16">
      <div className="d-text">
        <h1 className="d-t1">{titel}</h1>
        <p className="d-t3 mt-6">{vorspann}</p>
        {satz && <p className="d-g mt-4">{satz}</p>}
        {aktionen && <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-2">{aktionen}</div>}
        {(knopf || links.length > 0) && (
          <div className="mt-6 flex flex-wrap items-center gap-x-8 gap-y-4">
            {knopf && (
              <Link href={knopf.href} className="j-knopf j-knopf-voll" data-testid={knopf.testid}>
                {knopf.text}
              </Link>
            )}
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="j-link d-k inline-flex min-h-[44px] items-center font-semibold text-brand-700" data-testid={l.testid}>
                {l.text}
              </Link>
            ))}
          </div>
        )}
      </div>
      {inhalt && inhalt.length > 0 && (
        <nav className="d-rand" aria-label="Auf dieser Seite" data-testid={inhaltTestid}>
          <p className="d-k font-semibold">Auf dieser Seite</p>
          <ol className="mt-2 grid grid-cols-2 gap-x-4 border-t border-linie sm:gap-x-6 lg:block">
            {inhalt.map(([href, text], i) => (
              <li key={href} className="border-b border-linie">
                <a href={href} className="flex min-h-[44px] items-baseline py-2 d-k">
                  <span className="d-nr max-lg:!mr-3">{i + 1}</span>
                  <span className="j-link">{text}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </div>
  );
}
