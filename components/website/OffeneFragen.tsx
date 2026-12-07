// Fragen und Antworten, offen gesetzt: Frage als dt, Antwort als dd, Haarlinie zwischen den Paaren. Nichts klappt auf.
// Ab 1024 px zwei Spalten (spalten={1} für die Randspalte oder schmale Stellen).
export function OffeneFragen({ fragen, spalten = 2 }: { fragen: [React.ReactNode, React.ReactNode][]; spalten?: 1 | 2 }) {
  return (
    <dl className={`grid border-t border-linie ${spalten === 2 ? "gap-x-12 lg:grid-cols-2" : ""}`}>
      {fragen.map(([frage, antwort], i) => (
        <div key={i} className="border-b border-linie py-6">
          <dt className="d-g font-semibold">{frage}</dt>
          <dd className="d-k mt-2 text-tinte-2">{antwort}</dd>
        </div>
      ))}
    </dl>
  );
}
