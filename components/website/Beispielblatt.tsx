import { NutzenQuelleLink } from "@/components/NutzenQuelleLink";
import { Hochzahl, Rand, Randnotiz } from "@/components/website/Randnotiz";
import { beispielBlatt, blattNotizen, type NotizBezug } from "@/lib/beispielblatt";

// Das Beispielblatt („Das Blatt“): eine Kosteninformation, gesetzt wie ein Blatt aus der Praxis, auf dem Tisch (Papier-2).
// Kassenleistung in der ersten Zeile, daneben nummerierte Randnotizen. Daten: lib/beispielblatt.ts (nichts erfunden).
// Steht der Baustein in einem .d-satz, reicht der Tisch über beide Spalten; im Tisch wieder Blatt links, Notizen rechts.
export function Beispielblatt({ fach, max = 2, notizen = true }: { fach: string; max?: number; notizen?: boolean }) {
  const b = beispielBlatt(fach, max);
  const liste = notizen ? blattNotizen(b) : [];
  const hoch = (wo: NotizBezug) => {
    const n = liste.find((x) => x.wo === wo);
    return n ? <Hochzahl nr={n.nr} /> : null;
  };
  const ersteKasse = b.zeilen.findIndex((z) => z.kasse);
  const ersteWenn = b.zeilen.findIndex((z) => !!z.kasseWenn);
  const ersterNutzen = b.zeilen.findIndex((z) => !!z.nutzen);

  return (
    <div className="d-tisch d-breit mt-6" data-testid="seite-patient">
      {/* Ohne Notizen keine Randspalte: Das Blatt steht dann allein, so breit wie die Textspalte. */}
      <div className={liste.length > 0 ? "d-satz" : "max-w-[40rem]"}>
        <div className="d-text">
          <article className="d-blatt" aria-label={`Beispiel: Kosteninformation der ${b.praxis}`}>
            <p className="d-f">{b.praxis} · Beispiel</p>
            {/* Die Hochzahl steht nach der Überschrift, nicht in ihr: So heißt die Überschrift für Vorleser nur „Kosteninformation“. */}
            <div className="mt-2">
              <h3 className="d-t2 inline">Kosteninformation</h3>
              {hoch("kopf")}
            </div>
            <p className="d-k mt-1 text-tinte-2">
              {b.patientin} · {b.anlass}
            </p>
            <table className="d-tabelle mt-6">
              <caption className="sr-only">Leistungen und was die Patientin selbst zahlt</caption>
              <thead>
                <tr>
                  <th scope="col">Leistung</th>
                  <th scope="col">Art</th>
                  <th scope="col" className="betrag">Für Sie</th>
                </tr>
              </thead>
              <tbody>
                {b.zeilen.map((z, i) => (
                  <tr key={z.id}>
                    {/* Ohne Spaltenkopf am Handy: Der Name der Leistung erklärt sich selbst. */}
                    <td className={z.kasse ? "d-kasse" : undefined}>
                      <span className="font-semibold">{z.name}</span>
                      {i === ersteKasse && hoch("kasse")}
                      {z.hinweis && <span className="d-f mt-1 block">{z.hinweis}</span>}
                      {z.kasseWenn && (
                        <span className="d-f mt-1 block">
                          {z.kasseWenn}
                          {i === ersteWenn && hoch("kassewenn")}
                        </span>
                      )}
                      {z.nutzen && (
                        <span className="d-f mt-1 block">
                          Zum Nutzen: {z.nutzen}
                          <NutzenQuelleLink quelle={z.nutzenQuelle} />
                          {i === ersterNutzen && hoch("nutzen")}
                        </span>
                      )}
                    </td>
                    <td data-kopf="Art" className={z.kasse ? "text-salbei-600" : undefined}>
                      {z.art}
                    </td>
                    <td data-kopf="Für Sie" className="betrag">
                      {z.betrag}
                    </td>
                  </tr>
                ))}
                {b.eigenanteil && (
                  <tr className="d-summe">
                    <td className="font-semibold" colSpan={2}>
                      Ihr Eigenanteil mit „{b.eigenanteil.mit}“{b.eigenanteil.zuzahlung ? " und der Zuzahlung" : ""}
                      {hoch("eigen")}
                    </td>
                    <td className="betrag font-semibold">{b.eigenanteil.betrag}</td>
                  </tr>
                )}
              </tbody>
            </table>
            <p className="d-k mt-6">
              {b.unterschrift}
              {hoch("unterschrift")}
            </p>
            <div className="mt-6 h-10 w-64 max-w-full border-b border-tinte" aria-hidden="true" />
            <p className="d-f mt-1">Unterschrift</p>
          </article>
          <p className="d-f mt-4">{b.fussnote}</p>
        </div>
        {liste.length > 0 && (
          <Rand>
            {liste.map((n) => (
              <Randnotiz key={n.wo} nr={n.nr} leitwort={n.leitwort}>
                {n.text}
              </Randnotiz>
            ))}
          </Rand>
        )}
      </div>
    </div>
  );
}
