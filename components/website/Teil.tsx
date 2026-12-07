// Ein Teil einer Website-Seite („Das Blatt“): Haarlinie oben, viel Luft, Titel mit Teilnummer statt Überzeile.
// Darunter das Raster aus Textspalte und Randspalte (.d-satz). Kinder: am besten ein div.d-text mit dem Text und
// danach <Rand> mit den Notizen; so beginnt die Randspalte auf der Höhe des ersten Absatzes.
export function Teil({
  id,
  nr,
  titel,
  children,
  className = "",
  testid,
}: {
  id?: string;
  /** Teilnummer; ohne Nummer auf Unterseiten mit nur einem Teil. */
  nr?: number;
  titel: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  testid?: string;
}) {
  return (
    <section id={id} className={`d-teil scroll-mt-6 ${className}`.trim()} data-testid={testid}>
      <div className="d-satz">
        <h2 className="d-t2 d-text mb-4">
          {nr != null && <span className="d-nr">{nr}</span>}
          {titel}
        </h2>
        {children}
      </div>
    </section>
  );
}
