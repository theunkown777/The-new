// Fragen und Antworten, offen gesetzt: Frage als dt, Antwort als dd, Haarlinie zwischen den Paaren. Nichts klappt auf.
// Ab 1024 px zwei Spalten (spalten={1} für die Randspalte oder schmale Stellen).
// `zusatz`: steht als letztes Feld im Raster, ohne Linie, z. B. Begriffserklärungen in einer sonst leeren Zelle.
// Der Titel ist nur für Vorleser sichtbar; so bleibt die Liste gültig (dt und dd).
export function OffeneFragen({
  fragen,
  spalten = 2,
  zusatz,
}: {
  fragen: [React.ReactNode, React.ReactNode][];
  spalten?: 1 | 2;
  zusatz?: { titel: string; inhalt: React.ReactNode };
}) {
  return (
    <dl className={`grid border-t border-linie ${spalten === 2 ? "gap-x-12 lg:grid-cols-2" : ""}`}>
      {fragen.map(([frage, antwort], i) => (
        <div key={i} className="border-b border-linie py-6">
          <dt className="d-g font-semibold">{frage}</dt>
          <dd className="d-k mt-2 text-tinte-2">{antwort}</dd>
        </div>
      ))}
      {zusatz && (
        <div className="py-6">
          <dt className="sr-only">{zusatz.titel}</dt>
          <dd className="space-y-4">{zusatz.inhalt}</dd>
        </div>
      )}
    </dl>
  );
}
