import { handgriffe, type HandgriffGruppe } from "@/lib/handgriffe";

// Tabelle „Schritt | Mit Sorrida | Ohne Sorrida“ (Texte in lib/handgriffe.ts). Unter 768 px steht der Schritt über
// der Zeile, darunter „Mit Sorrida“ und „Ohne Sorrida“ je in voller Breite, mit ihrem Kopf als Beschriftung (data-kopf). Keine festen ids: Der Baustein kann
// auf mehreren Seiten stehen.
export function Handgriffe({ gruppe }: { gruppe?: HandgriffGruppe }) {
  const zeilen = handgriffe(gruppe);
  return (
    <table className="d-tabelle d-schritte">
      <caption className="sr-only">Was Ihr Team mit Sorrida abgibt, Schritt für Schritt</caption>
      <thead>
        <tr>
          <th scope="col">Schritt</th>
          <th scope="col">Mit Sorrida</th>
          <th scope="col">Ohne Sorrida</th>
        </tr>
      </thead>
      <tbody>
        {zeilen.map((z, i) => (
          <tr key={z.schritt}>
            <td className="whitespace-nowrap">
              <span className="d-nr">{i + 1}</span>
              <span className="font-semibold">{z.schritt}</span>
            </td>
            <td data-kopf="Mit Sorrida">{z.mit}</td>
            <td data-kopf="Ohne Sorrida" className="text-tinte-2">
              {z.ohne}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
